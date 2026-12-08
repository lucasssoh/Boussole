import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AssistantService } from '../core/assistant.service';
import { waitCounts } from '../core/assistant-stream';
import { COMMANDS, CommandName, firstQuestion, parseCommand, suggestCommands } from '../core/assistant-history';
import { LanguageService } from '../core/language.service';
import { AssistantSettingsComponent } from '../core/assistant-settings.component';
import { IconComponent } from '../shared/icon.component';
import { AssistantPracticeComponent } from './assistant-practice.component';
import { BlockListComponent } from './blocks/block-list.component';
import { LearnFacade } from './learn.facade';
import { learnerAnswers, questionsOf } from './question/readable-answer';
import { SessionRun } from './session-run';
import { shortModelName } from './model-name';

/**
 * The Aside: a conversation with a language model about the step on screen, in the side panel.
 * The answers come as blocks, drawn with the components of the steps; a practice question is
 * checked here and earns nothing. The conversation stays while the learner moves between steps
 * and goes when they leave the session.
 */
@Component({
  selector: 'app-assistant-panel',
  imports: [AssistantPracticeComponent, AssistantSettingsComponent, BlockListComponent, IconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'aside' },
  template: `
    @if (aside.settings() === null) {
      @if (aside.problem()) {
        <div class="aside-empty"><p>{{ 'assistant.unreachable' | transloco }}</p></div>
      }
    } @else if (!aside.configured() || aside.settingsShown()) {
      <div class="aside-settings-page"><app-assistant-settings /></div>
    } @else {
      @if (view() === 'resume') {
        <div class="aside-log aside-resume" (keydown.escape)="closeView()">
          @if (aside.past().length === 0) {
            <p class="aside-note">{{ 'assistant.nothingToResume' | transloco }}</p>
          } @else {
            <ul class="aside-past">
              @for (past of aside.past(); track past.id) {
                <li>
                  <button type="button" class="aside-past-item" (click)="resumePast(past.id)">
                    <span class="aside-past-date">{{ dateOf(past.startedAt) }}</span>
                    <span class="aside-past-question">{{ firstQuestion(past) }}</span>
                  </button>
                </li>
              }
            </ul>
          }
          <button type="button" class="quiet aside-resume-back" (click)="closeView()">{{ 'assistant.resumeBack' | transloco }}</button>
        </div>
      } @else {
      <div class="aside-log" #log>
        @for (turn of aside.turns(); track $index) {
          @if (turn.role === 'learner' && turn.hidden) {
            <!-- A practice answer sent on its own: the learner wrote nothing. -->
          } @else if (turn.role === 'learner') {
            <p class="aside-ask">{{ turn.text }}</p>
          } @else {
            <div class="aside-answer" [class.fresh]="$last">
              <app-block-list [blocks]="turn.blocks" />
              @if (turn.practice; as practice) {
                <app-assistant-practice [style.--i]="turn.blocks.length" [practice]="practice" (picked)="aside.pick($index, $event)" (checked)="check($index)" [keepAtIt]="aside.keepAtIt()" (explain)="explain($index)" (verify)="verify($index)" (moveOn)="moveOn($index)" />
              }
            </div>
          }
        }
        @if (aside.busy()) {
          <!-- Only the verb is a live region: a phase is told, not every second. -->
          <p class="aside-wait">
            <span class="aside-spinner" aria-hidden="true"></span>
            <span class="aside-verb" role="status">{{ phaseKey() | transloco }}</span>
            <span class="aside-wait-counts">{{ countsText() }}</span>
          </p>
        }
        @if (aside.problem(); as problem) {
          <div class="aside-problem" [class.calm]="problem.kind === 'interrupted'" role="alert">
            @if (problem.kind === 'provider') {
              <p>{{ 'assistant.providerFailed' | transloco: { provider: providerName(), message: problem.message } }}</p>
            } @else if (problem.kind === 'interrupted') {
              <p>{{ 'assistant.interrupted' | transloco }}</p>
            } @else {
              <p>{{ 'assistant.unreachable' | transloco }}</p>
            }
            @if (aside.pending()) {
              <button type="button" (click)="retry()">{{ 'assistant.retry' | transloco }}</button>
            }
          </div>
        }
        @if (aside.limitReached()) {
          <p class="aside-limit" role="status">{{ 'assistant.limitReached' | transloco }}</p>
        }
        @if (view() === 'help' || view() === 'unknown') {
          <div class="aside-note" role="status">
            @if (view() === 'unknown') {
              <p>{{ 'assistant.notACommand' | transloco: { typed: unknown() } }}</p>
            }
            <ul class="aside-commands">
              @for (command of commands; track command) {
                <li><code>/{{ command }}</code> {{ 'assistant.commands.' + command | transloco }}</li>
              }
            </ul>
          </div>
        }
        <!-- Room under the last question, so that it rises to the top and the answer starts below it. -->
        <div class="aside-room" #room aria-hidden="true"></div>
      </div>
      }
      <form class="aside-form" (submit)="$event.preventDefault(); send()">
        @if (suggestions().length > 0) {
          <ul class="aside-suggestions" role="listbox" [attr.aria-label]="'assistant.commandsLabel' | transloco">
            @for (command of suggestions(); track command; let at = $index) {
              <li role="option" [attr.aria-selected]="at === suggested()" [class.active]="at === suggested()" [class.unavailable]="unavailable(command)">
                <button type="button" tabindex="-1" (mousedown)="$event.preventDefault()" (click)="complete(command)">
                  <code>/{{ command }}</code> <span>{{ 'assistant.commands.' + command | transloco }}</span>
                </button>
              </li>
            }
          </ul>
        }
        <div class="aside-field">
          <textarea
            #field
            rows="1"
            [placeholder]="'assistant.placeholder' | transloco"
            [attr.aria-label]="'assistant.placeholder' | transloco"
            [disabled]="aside.limitReached()"
            [value]="draft()"
            (input)="onInput(field.value)"
            (keydown.enter)="onEnter($event)"
            (keydown.tab)="onTab($event)"
            (keydown.arrowdown)="move($event, 1)"
            (keydown.arrowup)="move($event, -1)"
            (keydown.escape)="onEscape()"
          ></textarea>
          <div class="aside-tools">
            <button type="button" class="aside-steps" [class.on]="stepByStep()" [attr.aria-pressed]="stepByStep()" [disabled]="aside.limitReached()"
                    (click)="stepByStep.set(!stepByStep())">{{ 'assistant.stepByStep' | transloco }}</button>
            <button type="submit" class="aside-send" [disabled]="!canSend()" [attr.aria-label]="'assistant.send' | transloco" [title]="'assistant.send' | transloco">
              <app-icon name="arrow-up" />
            </button>
          </div>
        </div>
        <!-- Who answers, in a short name: the full one shows on hover. -->
        <p class="aside-model" [title]="model() + ', ' + providerName()">{{ shortModel() }} · {{ providerName() }}</p>
      </form>
    }
  `,
})
export class AssistantPanelComponent {
  /**
   * The step on screen: its 0-based index as the session page counts the steps (session-screens.ts):
   * the goal is 0, then each step of the session in order, and the wrap-up is the last.
   */
  readonly screen = input(0);

  protected readonly aside = inject(AssistantService);
  private readonly learn = inject(LearnFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  protected readonly draft = signal('');
  protected readonly stepByStep = signal(false);
  protected readonly waitingSteps = signal(false);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');
  private readonly room = viewChild<ElementRef<HTMLElement>>('room');
  /** How many turns the log showed at the last scroll: picking a choice changes the turns, not their count. */
  private shownTurns = -1;

  /** What the panel shows in place of, or after, the conversation: the earlier ones to resume, or the list of commands. */
  protected readonly view = signal<'conversation' | 'resume' | 'help' | 'unknown'>('conversation');
  protected readonly unknown = signal('');
  protected readonly commands = COMMANDS;
  protected readonly firstQuestion = firstQuestion;
  protected readonly suggested = signal(0);
  private readonly suggestionsClosed = signal(false);
  protected readonly suggestions = computed(() => (this.suggestionsClosed() ? [] : suggestCommands(this.draft())));

  protected readonly canSend = computed(() => {
    const text = this.draft().trim();
    // A command is never sent to the model: it only needs the field not to be empty, and /clear and /resume wait for the answer.
    return text !== '' && !this.aside.limitReached() && (parseCommand(text) ? !this.unavailable(parseCommand(text)) : !this.aside.busy());
  });
  protected readonly model = computed(() => {
    const settings = this.aside.settings();
    return (this.stepByStep() ? settings?.strongModel : null) ?? settings?.model ?? '';
  });
  protected readonly shortModel = computed(() => shortModelName(this.model()));
  protected readonly providerName = computed(() => {
    const provider = this.aside.settings()?.provider ?? '';
    const key = `assistant.presets.${provider}.name`;
    this.language.current();
    const name = this.transloco.translate(key);
    return name === key ? provider : name;
  });

  /** The clock of the waiting line, ticking each second while a question is with the model. */
  private readonly now = signal(Date.now());
  protected readonly phaseKey = computed(() => {
    switch (this.aside.wait()?.phase ?? 'reading') {
      case 'reading':
        return 'assistant.reading';
      case 'writing':
        return this.waitingSteps() ? 'assistant.writingSteps' : 'assistant.writing';
      case 'checking':
        return 'assistant.checking';
      case 'fixing':
        return 'assistant.fixing';
    }
  });
  protected readonly countsText = computed(() => {
    const wait = this.aside.wait();
    if (!wait) {
      return '';
    }
    const counts = waitCounts(this.now() - wait.since, wait.tokens, this.language.current());
    return counts.tokens === null
      ? this.transloco.translate('assistant.waitSeconds', { seconds: counts.seconds })
      : this.transloco.translate('assistant.waitTokens', { seconds: counts.seconds, tokens: counts.tokens });
  });

  constructor() {
    if (this.aside.settings() === null) {
      void this.aside.load();
    }
    // With each question, what the learner gave to the questions drawn in this sitting: those of the step on screen, and the others.
    const run = inject(SessionRun, { optional: true });
    if (run) {
      this.aside.useAnswers(() => {
        const session = this.learn.session();
        return session ? learnerAnswers(questionsOf(session.parts.flatMap((part) => part.blocks)), run.responses()) : [];
      });
      inject(DestroyRef).onDestroy(() => this.aside.useAnswers(null));
    }
    afterNextRender(() => this.field()?.nativeElement.focus());
    let ticking: ReturnType<typeof setInterval> | undefined;
    effect(() => {
      clearInterval(ticking);
      if (this.aside.busy()) {
        this.now.set(Date.now());
        ticking = setInterval(() => this.now.set(Date.now()), 1000);
      }
    });
    inject(DestroyRef).onDestroy(() => clearInterval(ticking));
    effect(() => {
      // A new turn, or the wait that starts or ends: the last question rises to the top, its answer below it.
      const count = this.aside.turns().length;
      const busy = this.aside.busy();
      untracked(() => {
        const first = this.shownTurns < 0;
        if (count !== this.shownTurns || busy) {
          this.shownTurns = count;
          setTimeout(() => this.reveal(!first), 0);
        }
      });
    });
  }


  protected onInput(value: string): void {
    this.draft.set(value);
    this.suggestionsClosed.set(false);
    this.suggested.set(0);
  }

  /** A command that waits for the answer to end: /clear and /resume while the model answers. */
  protected unavailable(command: CommandName | ReturnType<typeof parseCommand>): boolean {
    const name = typeof command === 'string' ? command : command?.kind === 'command' ? command.name : null;
    return this.aside.busy() && (name === 'clear' || name === 'resume');
  }

  protected move(event: Event, step: number): void {
    const count = this.suggestions().length;
    if (count > 0) {
      event.preventDefault();
      this.suggested.update((at) => (at + step + count) % count);
    }
  }

  protected onTab(event: Event): void {
    const found = this.suggestions()[this.suggested()];
    if (found) {
      event.preventDefault();
      this.complete(found);
    }
  }

  /** Escape closes the suggestions first, then the list of earlier conversations or the commands. */
  protected onEscape(): void {
    if (this.suggestions().length > 0) {
      this.suggestionsClosed.set(true);
    } else {
      this.closeView();
    }
  }

  protected closeView(): void {
    this.view.set('conversation');
    this.field()?.nativeElement.focus();
  }

  protected complete(command: CommandName): void {
    this.draft.set(`/${command}`);
    this.suggestionsClosed.set(true);
    this.field()?.nativeElement.focus();
  }

  protected dateOf(iso: string): string {
    return new Date(iso).toLocaleString(this.language.current(), { dateStyle: 'medium', timeStyle: 'short' });
  }

  protected resumePast(id: string): void {
    this.aside.resume(id);
    this.closeView();
  }

  /** Enter sends, or runs the command; with suggestions open and the command not yet complete, it completes it. Shift+Enter, and Enter while a word is being composed, go on to the next line. */
  protected onEnter(event: Event): void {
    const key = event as KeyboardEvent;
    if (key.shiftKey || key.isComposing) {
      return;
    }
    key.preventDefault();
    const found = this.suggestions()[this.suggested()];
    if (found && this.draft().trim() !== `/${found}`) {
      this.complete(found);
      return;
    }
    this.send();
  }

  private run(command: NonNullable<ReturnType<typeof parseCommand>>): void {
    this.draft.set('');
    this.suggestionsClosed.set(false);
    if (command.kind === 'unknown') {
      this.unknown.set(`/${command.typed}`);
      this.view.set('unknown');
    } else if (command.name === 'help') {
      this.view.set('help');
    } else if (command.name === 'resume') {
      this.view.set('resume');
    } else {
      this.aside.clear();
      this.view.set('conversation');
    }
  }

  protected send(): void {
    const session = this.learn.session();
    if (!session || !this.canSend()) {
      return;
    }
    const command = parseCommand(this.draft());
    if (command) {
      this.run(command);
      return;
    }
    this.view.set('conversation');
    const question = this.draft();
    const steps = this.stepByStep();
    this.draft.set('');
    this.stepByStep.set(false);
    this.waitingSteps.set(steps);
    void this.aside.ask(session.subject, session.id, this.screen(), question, steps);
  }

  protected check(turn: number): void {
    const session = this.learn.session();
    if (session) {
      this.waitingSteps.set(false);
      void this.aside.check(turn, session.subject, session.id, this.screen());
    }
  }

  protected explain(turn: number): void {
    const session = this.learn.session();
    if (session) {
      this.waitingSteps.set(false);
      void this.aside.explainAgain(turn, session.subject, session.id, this.screen());
    }
  }

  protected verify(turn: number): void {
    const session = this.learn.session();
    if (session) {
      this.waitingSteps.set(false);
      void this.aside.verify(turn, session.subject, session.id, this.screen());
    }
  }

  /** The loop ends here: the field is the learner's again. */
  protected moveOn(turn: number): void {
    this.aside.moveOn(turn);
    this.field()?.nativeElement.focus();
  }

  protected retry(): void {
    const session = this.learn.session();
    if (session) {
      void this.aside.retry(session.subject, session.id, this.screen());
    }
  }

  /**
   * Brings the last question to the top of the log, as chat interfaces do: the answer then starts
   * just below it, its first lines in view however long it gets. Under it, room enough to reach the
   * top even before the answer has come. A practice answer sent on its own shows no question: its
   * answer goes to the top instead.
   */
  private reveal(smooth: boolean): void {
    const log = this.log()?.nativeElement;
    const room = this.room()?.nativeElement;
    if (!log || !room) {
      return;
    }
    const turns = [...log.querySelectorAll<HTMLElement>('.aside-ask, .aside-answer')];
    const last = turns.at(-1);
    const anchor = last?.classList.contains('aside-answer') && turns.at(-2)?.classList.contains('aside-ask') ? turns.at(-2) : last;
    if (!anchor) {
      room.style.height = '0';
      return;
    }
    const gap = 8;
    const below = room.offsetTop - anchor.offsetTop;
    room.style.height = `${Math.max(0, log.clientHeight - below - gap * 2)}px`;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    log.scrollTo({ top: anchor.offsetTop - log.offsetTop - gap, behavior: smooth && !still ? 'smooth' : 'auto' });
  }

}
