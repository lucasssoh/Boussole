import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AssistantSettings, AssistantSettingsUpdate } from './api';
import { BoussoleApi } from './boussole-api';
import { LearnerAnswer, PracticeAttempt } from './api';
import { storedText, storedValue, storeValue } from './local-preferences';
import { LanguageService } from './language.service';
import { Practice, Turn, attemptOf, pendingAsk, readableTurn, recentHistory, stepAfterCheck } from './assistant';
import { AssistantPhase } from './assistant-stream';
import { Conversation, archive, isEmpty, isLive, newConversation, openConversations, readStored, setLive, writeStored } from './assistant-history';

/** Where the question with the model is: since when it was sent, the phase the server said, the tokens written so far. */
export interface AssistantWait {
  since: number;
  phase: AssistantPhase | null;
  tokens: number | null;
}

/** Why the last question got no answer. */
export type AssistantProblem =
  | { kind: 'not-configured' }
  | { kind: 'provider'; message: string }
  | { kind: 'unreachable' }
  /** A conversation found with a question and no answer: the page was reloaded while the Aside wrote. */
  | { kind: 'interrupted' };

/**
 * The Aside: how it is set up, what it spent today, and the conversation of the session open.
 * The conversation is kept in this browser, session by session: a reload finds it as it was;
 * leaving the session and coming back starts a new one, and the earlier ones can be resumed.
 * Practice questions are checked here, never sent.
 */
@Injectable({ providedIn: 'root' })
export class AssistantService {
  private readonly api = inject(BoussoleApi);
  private readonly interfaceLanguage = inject(LanguageService);

  readonly settings = signal<AssistantSettings | null>(null);
  readonly turns = signal<Turn[]>([]);
  /** The earlier conversations of the session open, most recent first. */
  readonly past = signal<Conversation[]>([]);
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
  private current: Conversation = newConversation();
  /** The learner's answers to the questions of the session, read when a question goes: set by the panel of the session open. */
  private answers: () => LearnerAnswer[] = () => [];
  /** Stops the answer on its way when the conversation goes. */
  private stream: AbortController | null = null;

  constructor() {
    effect(() => storeValue('asideKeepAtIt', this.keepAtIt() ? 'on' : 'off'));
    // Written after each change of the turns, never on a keystroke: the draft is not here.
    effect(() => {
      const turns = this.turns();
      untracked(() => this.persist(turns));
    });
  }

  /** Where the learner's answers are read from, with each question; {@code null} when the session page goes. */
  useAnswers(source: (() => LearnerAnswer[]) | null): void {
    this.answers = source ?? (() => []);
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

  /**
   * A session opens. After a reload (the tab still holds its marker) the conversation is found as
   * it was; on a return it moves to the past ones and a new one starts.
   */
  begin(subject: string, session: string): void {
    const key = `${subject}/${session}`;
    if (key === this.conversation) {
      return;
    }
    this.forget();
    const opened = openConversations(readStored(subject, session), isLive(subject, session));
    this.conversation = key;
    this.current = opened.current;
    this.reset();
    this.past.set(opened.past);
    this.restore(opened.current.turns);
    setLive(subject, session, true);
    // The earlier ones are saved at once; the conversation, by the effect, as it changes.
    writeStored(subject, session, { current: isEmpty(opened.current) ? null : opened.current, past: opened.past });
  }

  /** The learner leaves the session: its conversation goes to the past ones. */
  forget(): void {
    const [subject, session] = this.parts();
    if (subject) {
      writeStored(subject, session, { current: null, past: archive(readStored(subject, session).past, { ...this.current, turns: this.turns() }) });
      setLive(subject, session, false);
    }
    this.conversation = '';
    this.reset();
  }

  /**
   * "/clear": the conversation goes to the past ones and a new one starts. Nothing happens while
   * the model answers: waiting is safer than aborting, which would leave a question without its answer.
   */
  clear(): void {
    if (this.busy() || this.conversation === '') {
      return;
    }
    this.startAnother(null);
  }

  /** "/resume": an earlier conversation becomes the current one, and the current one goes to the past ones. Waits while the model answers, like {@link clear}. */
  resume(id: string): void {
    const picked = this.past().find((found) => found.id === id);
    if (!picked || this.busy() || this.conversation === '') {
      return;
    }
    this.startAnother(picked);
  }

  private startAnother(next: Conversation | null): void {
    const [subject, session] = this.parts();
    const past = archive(this.past().filter((found) => found.id !== next?.id), { ...this.current, turns: this.turns() });
    this.current = next ?? newConversation();
    this.reset();
    this.past.set(past);
    this.restore(this.current.turns);
    writeStored(subject, session, { current: isEmpty(this.current) ? null : this.current, past });
  }

  /** The turns of a conversation found again; one that ends on a question without its answer offers to ask it again. */
  private restore(turns: Turn[]): void {
    this.turns.set(turns.map(readableTurn));
    if (pendingAsk(turns)) {
      this.problem.set({ kind: 'interrupted' });
    }
  }

  private parts(): [string, string] {
    const at = this.conversation.indexOf('/');
    return at < 0 ? ['', ''] : [this.conversation.slice(0, at), this.conversation.slice(at + 1)];
  }

  private persist(turns: Turn[]): void {
    const [subject, session] = this.parts();
    if (!subject) {
      return;
    }
    this.current = { ...this.current, turns };
    writeStored(subject, session, { current: turns.length === 0 ? null : this.current, past: this.past() });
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
    this.turns.update((turns) => [...turns, stepByStep ? { role: 'learner', text, steps: true } : { role: 'learner', text }]);
    await this.send(subject, session, screen);
  }

  /** The last question again, after a failure. */
  async retry(subject: string, session: string, screen: number): Promise<void> {
    if (this.pending() && !this.busy()) {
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
    this.turns.update((turns) => [...turns, { role: 'learner', text: '', hidden: true, attempt }]);
    await this.send(subject, session, screen);
  }

  private async send(subject: string, session: string, screen: number): Promise<void> {
    const key = this.conversation;
    const turns = this.turns();
    const pending = pendingAsk(turns);
    if (!pending) {
      return;
    }
    const { question, steps: stepByStep, attempt } = pending;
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
        answers: this.answers(),
      }, this.trackLanguage(subject), (step) => {
        if (this.stream === stream) {
          this.wait.update((wait) => wait && ('phase' in step ? { ...wait, phase: step.phase } : { ...wait, tokens: step.tokens }));
        }
      }, stream.signal);
      if (key !== this.conversation || stream.signal.aborted) {
        return;
      }
      const practice: Practice | null = answer.practice ? { question: answer.practice, picked: [], checked: false, closed: false } : null;
      this.turns.update((all) => [...all, readableTurn({ role: 'assistant', text: answer.rawText, blocks: answer.blocks, practice })]);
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
    const kind = this.problem()?.kind;
    if (kind !== 'provider' && kind !== 'interrupted') {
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
