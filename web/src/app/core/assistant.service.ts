import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AssistantSettings, AssistantSettingsUpdate } from './api';
import { BoussoleApi } from './boussole-api';
import { PracticeAttempt } from './api';
import { storedText, storedValue, storeValue } from './local-preferences';
import { LanguageService } from './language.service';
import { Practice, Turn, attemptOf, recentHistory, stepAfterCheck } from './assistant';
import { AssistantPhase } from './assistant-stream';

/** Where the question with the model is: since when it was sent, the phase the server said, the tokens written so far. */
export interface AssistantWait {
  since: number;
  phase: AssistantPhase | null;
  tokens: number | null;
}

/** Why the last question got no answer. */
export type AssistantProblem = { kind: 'not-configured' } | { kind: 'provider'; message: string } | { kind: 'unreachable' };

/**
 * The Aside: how it is set up, what it spent today, and the conversation of the session open.
 * The conversation lives in memory only: it is kept while the learner moves between the steps of
 * a session and forgotten when they leave it. Practice questions are checked here, never sent.
 */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly api = inject(BoussoleApi);
  private readonly interfaceLanguage = inject(LanguageService);

  readonly settings = signal<AssistantSettings | null>(null);
  readonly turns = signal<Turn[]>([]);
  /** A question is with the model. */
  readonly busy = signal(false);
  /** While busy: what the server says it is doing. */
  readonly wait = signal<AssistantWait | null>(null);
  /** The settings of the Aside are shown in its panel, in place of the conversation. */
  readonly settingsShown = signal(false);
  readonly problem = signal<AssistantProblem | null>(null);
  /** The server said the day's limit is reached. */
  private readonly limited = signal(false);

  readonly configured = computed(() => {
    const problem = this.problem();
    return this.settings()?.configured === true && problem?.kind !== 'not-configured';
  });
  readonly usedToday = computed(() => this.settings()?.usedToday ?? 0);
  readonly dailyLimit = computed(() => this.settings()?.dailyLimit ?? 0);
  readonly limitReached = computed(() => this.limited() || (this.dailyLimit() > 0 && this.usedToday() >= this.dailyLimit()));
  /** The question waiting for its answer after a failure, to ask again. */
  readonly pending = computed(() => this.turns().at(-1)?.role === 'learner');

  /** Keep at it until the learner gets a practice question: a wrong answer is explained again at once. Kept in this browser. */
  readonly keepAtIt = signal(storedValue('asideKeepAtIt', ['on', 'off'], 'on') === 'on');

  private conversation = '';
  private lastAsk: { question: string; steps: boolean; attempt: PracticeAttempt | null } | null = null;
  /** Stops the answer on its way when the conversation goes. */
  private stream: AbortController | null = null;

  constructor() {
    effect(() => storeValue('asideKeepAtIt', this.keepAtIt() ? 'on' : 'off'));
  }

  /** Asks the server how the Aside is set up. */
  async load(): Promise<void> {
    try {
      this.apply(await this.api.assistant());
    } catch {
      this.problem.set({ kind: 'unreachable' });
    }
  }

  async save(update: AssistantSettingsUpdate): Promise<void> {
    this.apply(await this.api.saveAssistant(update));
  }

  /** A session opens: its conversation starts empty, unless it is the one already here. */
  begin(subject: string, session: string): void {
    const key = `${subject}/${session}`;
    if (key !== this.conversation) {
      this.conversation = key;
      this.reset();
    }
  }

  /** The learner leaves the session. */
  forget(): void {
    this.conversation = '';
    this.reset();
  }

  /**
   * Asks about a step. {@code screen}: the 0-based index of the step on screen, counted as the
   * session page counts them (the first step, the goal, is 0; the last, the wrap-up, is the
   * plan's length minus 1).
   */
  async ask(subject: string, session: string, screen: number, question: string, stepByStep: boolean): Promise<void> {
    const text = question.trim();
    if (text === '' || this.busy() || this.limitReached()) {
      return;
    }
    this.begin(subject, session);
    this.lastAsk = { question: text, steps: stepByStep, attempt: null };
    this.turns.update((turns) => [...turns, { role: 'learner', text }]);
    await this.send(subject, session, screen);
  }

  /** The last question again, after a failure. */
  async retry(subject: string, session: string, screen: number): Promise<void> {
    if (this.pending() && this.lastAsk && !this.busy()) {
      await this.send(subject, session, screen);
    }
  }

  pick(turn: number, picked: number[]): void {
    this.changePractice(turn, (practice) => (practice.checked ? practice : { ...practice, picked }));
  }

  /**
   * Checks a practice question here, once: it is locked after. A wrong answer sends, at once and
   * without a message of the learner's, what was picked, so that the Aside explains the confusion
   * and asks a new question; a right one waits for the learner (check or move on).
   */
  async check(turn: number, subject: string, session: string, screen: number): Promise<void> {
    const found = this.turns()[turn];
    if (found?.role !== 'assistant' || !found.practice || found.practice.checked || found.practice.picked.length === 0) {
      return;
    }
    const checked: Practice = { ...found.practice, checked: true };
    this.changePractice(turn, () => checked);
    const step = stepAfterCheck(checked, this.keepAtIt());
    if (step.kind === 'again') {
      await this.practise(subject, session, screen, step.attempt);
    }
  }

  /** "Explain again", with the loop off: what a wrong answer sets going on its own with the loop on. */
  async explainAgain(turn: number, subject: string, session: string, screen: number): Promise<void> {
    const found = this.turns()[turn];
    if (found?.role !== 'assistant' || !found.practice?.checked || found.practice.closed) {
      return;
    }
    this.changePractice(turn, (practice) => ({ ...practice, closed: true }));
    await this.practise(subject, session, screen, attemptOf(found.practice, false));
  }

  /** "Check me": one more question on the same point. */
  async verify(turn: number, subject: string, session: string, screen: number): Promise<void> {
    const found = this.turns()[turn];
    if (found?.role !== 'assistant' || !found.practice?.checked || found.practice.closed) {
      return;
    }
    this.changePractice(turn, (practice) => ({ ...practice, closed: true }));
    await this.practise(subject, session, screen, attemptOf(found.practice, true));
  }

  /** "Move on": the loop ends, nothing is sent. */
  moveOn(turn: number): void {
    this.changePractice(turn, (practice) => ({ ...practice, closed: true }));
  }

  /** The language the track is followed in, by the same rule as {@code LearnFacade.trackLanguage}. */
  private trackLanguage(subject: string): string {
    return storedText(`track-language.${subject}`) || this.interfaceLanguage.current();
  }

  private async practise(subject: string, session: string, screen: number, attempt: PracticeAttempt): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.begin(subject, session);
    this.lastAsk = { question: '', steps: false, attempt };
    this.turns.update((turns) => [...turns, { role: 'learner', text: '', hidden: true }]);
    await this.send(subject, session, screen);
  }

  private async send(subject: string, session: string, screen: number): Promise<void> {
    const { question, steps: stepByStep, attempt } = this.lastAsk!;
    const key = this.conversation;
    const turns = this.turns();
    const stream = new AbortController();
    this.stream = stream;
    this.busy.set(true);
    this.wait.set({ since: Date.now(), phase: null, tokens: null });
    this.problem.set(null);
    try {
      const answer = await this.api.askAssistantStreamed(subject, session, {
        screen,
        question,
        stepByStep,
        history: recentHistory(turns.slice(0, -1)),
        practiceAttempt: attempt,
      }, this.trackLanguage(subject), (step) => {
        if (this.stream === stream) {
          this.wait.update((wait) => wait && ('phase' in step ? { ...wait, phase: step.phase } : { ...wait, tokens: step.tokens }));
        }
      }, stream.signal);
      if (key !== this.conversation || stream.signal.aborted) {
        return;
      }
      const practice: Practice | null = answer.practice ? { question: answer.practice, picked: [], checked: false, closed: false } : null;
      this.turns.update((all) => [...all, { role: 'assistant', text: answer.rawText, blocks: answer.blocks, practice }]);
      const settings = this.settings();
      if (settings) {
        this.settings.set({ ...settings, usedToday: answer.usage.usedToday, dailyLimit: answer.usage.dailyLimit });
      }
      this.limited.set(answer.limitReached);
    } catch (error) {
      if (key === this.conversation && !stream.signal.aborted) {
        this.problem.set(problemOf(error));
      }
    } finally {
      if (this.stream === stream) {
        this.stream = null;
        this.busy.set(false);
        this.wait.set(null);
      }
    }
  }

  private changePractice(turn: number, change: (practice: Practice) => Practice): void {
    this.turns.update((turns) => turns.map((found, index) =>
      index === turn && found.role === 'assistant' && found.practice ? { ...found, practice: change(found.practice) } : found));
  }

  private apply(settings: AssistantSettings): void {
    this.settings.set(settings);
    this.limited.set(false);
    if (this.problem()?.kind !== 'provider') {
      this.problem.set(null);
    }
  }

  private reset(): void {
    this.stream?.abort();
    this.stream = null;
    this.turns.set([]);
    this.busy.set(false);
    this.wait.set(null);
    this.problem.set(null);
  }
}

/** What went wrong, from the server's answer. */
export function problemOf(error: unknown): AssistantProblem {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 409 && error.error?.error === 'not_configured') {
      return { kind: 'not-configured' };
    }
    if (error.status === 502 && typeof error.error?.message === 'string') {
      return { kind: 'provider', message: error.error.message };
    }
  }
  return { kind: 'unreachable' };
}
