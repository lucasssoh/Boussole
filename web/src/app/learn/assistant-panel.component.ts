import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AssistantService } from '../core/assistant.service';
import { formatTokens, usageShare } from '../core/assistant';
import { LanguageService } from '../core/language.service';
import { SettingsDrawerState } from '../core/settings-drawer-state';
import { IconComponent } from '../shared/icon.component';
import { AssistantPracticeComponent } from './assistant-practice.component';
import { BlockListComponent } from './blocks/block-list.component';
import { LearnFacade } from './learn.facade';

/**
 * The Aside: a conversation with a language model about the step on screen, in the side panel.
 * The answers come as blocks, drawn with the components of the steps; a practice question is
 * checked here and earns nothing. The conversation stays while the learner moves between steps
 * and goes when they leave the session.
 */
@Component({
  selector: 'app-assistant-panel',
  imports: [AssistantPracticeComponent, BlockListComponent, IconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'aside' },
  template: `
    @if (aside.settings() === null) {
      @if (aside.problem()) {
        <div class="aside-empty"><p>{{ 'assistant.unreachable' | transloco }}</p></div>
      }
    } @else if (!aside.configured()) {
      <div class="aside-empty">
        <app-icon name="chat" [size]="32" />
        <p>{{ 'assistant.notConfigured' | transloco }}</p>
        <button type="button" class="primary" (click)="drawer.showAside()">{{ 'assistant.setUp' | transloco }}</button>
      </div>
    } @else {
      <div class="aside-log" #log>
        @for (turn of aside.turns(); track $index) {
          @if (turn.role === 'learner' && turn.hidden) {
            <!-- A practice answer sent on its own: the learner wrote nothing. -->
          } @else if (turn.role === 'learner') {
            <p class="aside-ask">{{ turn.text }}</p>
          } @else {
            <div class="aside-answer">
              <app-block-list [blocks]="turn.blocks" />
              @if (turn.practice; as practice) {
                <app-assistant-practice [practice]="practice" (picked)="aside.pick($index, $event)" (checked)="check($index)" [keepAtIt]="aside.keepAtIt()" (explain)="explain($index)" (verify)="verify($index)" (moveOn)="moveOn($index)" />
              }
            </div>
          }
        }
        @if (aside.busy()) {
          <p class="aside-wait" role="status"><span class="aside-dots" aria-hidden="true"></span> {{ (waitingSteps() ? 'assistant.writingSteps' : 'assistant.writing') | transloco }}</p>
        }
        @if (aside.problem(); as problem) {
          <div class="aside-problem" role="alert">
            @if (problem.kind === 'provider') {
              <p>{{ 'assistant.providerFailed' | transloco: { provider: providerName(), message: problem.message } }}</p>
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
      </div>
      <form class="aside-form" (submit)="$event.preventDefault(); send()">
        <div class="aside-field">
          <textarea
            #field
            rows="2"
            [placeholder]="'assistant.placeholder' | transloco"
            [attr.aria-label]="'assistant.placeholder' | transloco"
            [disabled]="aside.limitReached()"
            [value]="draft()"
            (input)="draft.set(field.value)"
            (keydown.enter)="onEnter($event)"
          ></textarea>
          <button type="submit" class="primary aside-send" [disabled]="!canSend()" [attr.aria-label]="'assistant.send' | transloco" [title]="'assistant.send' | transloco">
            <app-icon name="arrow-up" />
          </button>
        </div>
        <button type="button" class="quiet aside-steps" [class.on]="stepByStep()" [attr.aria-pressed]="stepByStep()" [disabled]="aside.limitReached()"
                (click)="stepByStep.set(!stepByStep())">{{ 'assistant.stepByStep' | transloco }}</button>
      </form>
    }
    @if (aside.configured()) {
      <div class="aside-meter">
        <label class="aside-loop"><input type="checkbox" [checked]="aside.keepAtIt()" (change)="aside.keepAtIt.set(!aside.keepAtIt())" /> {{ 'assistant.keepAtIt' | transloco }}</label>
        <span class="aside-model">{{ model() }} <span class="aside-provider">{{ providerName() }}</span></span>
        @if (aside.dailyLimit() > 0) {
          <span class="aside-usage">{{ 'assistant.usage' | transloco: { used: tokens(aside.usedToday()), limit: tokens(aside.dailyLimit()) } }}</span>
          <span class="aside-gauge" role="progressbar" [attr.aria-valuemin]="0" [attr.aria-valuemax]="aside.dailyLimit()" [attr.aria-valuenow]="aside.usedToday()"
                [attr.aria-label]="'assistant.gauge' | transloco"><span [style.width.%]="share() * 100"></span></span>
        }
      </div>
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
  protected readonly drawer = inject(SettingsDrawerState);
  private readonly learn = inject(LearnFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  protected readonly draft = signal('');
  protected readonly stepByStep = signal(false);
  protected readonly waitingSteps = signal(false);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly canSend = computed(() => this.draft().trim() !== '' && !this.aside.busy() && !this.aside.limitReached());
  protected readonly model = computed(() => {
    const settings = this.aside.settings();
    return (this.stepByStep() ? settings?.strongModel : null) ?? settings?.model ?? '';
  });
  protected readonly providerName = computed(() => {
    const provider = this.aside.settings()?.provider ?? '';
    const key = `assistant.presets.${provider}.name`;
    this.language.current();
    const name = this.transloco.translate(key);
    return name === key ? provider : name;
  });
  protected readonly share = computed(() => usageShare(this.aside.usedToday(), this.aside.dailyLimit()));

  constructor() {
    if (this.aside.settings() === null) {
      void this.aside.load();
    }
    afterNextRender(() => this.field()?.nativeElement.focus());
    effect(() => {
      // The newest answer shows from its first line; a question or the wait, at the bottom.
      const turns = this.aside.turns();
      this.aside.busy();
      untracked(() => setTimeout(() => this.reveal(turns.at(-1)?.role === 'assistant'), 0));
    });
  }

  protected tokens(count: number): string {
    return formatTokens(count, this.language.current());
  }

  /** Enter sends; Shift+Enter, and Enter while a word is being composed, go on to the next line. */
  protected onEnter(event: Event): void {
    const key = event as KeyboardEvent;
    if (key.shiftKey || key.isComposing) {
      return;
    }
    key.preventDefault();
    this.send();
  }

  protected send(): void {
    const session = this.learn.session();
    if (!session || !this.canSend()) {
      return;
    }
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

  private reveal(answer: boolean): void {
    const log = this.log()?.nativeElement;
    if (!log) {
      return;
    }
    const last = answer ? [...log.querySelectorAll<HTMLElement>('.aside-answer')].at(-1) : null;
    if (last) {
      log.scrollTo({ top: last.offsetTop - log.offsetTop - 8 });
    } else {
      log.scrollTo({ top: log.scrollHeight });
    }
  }
}
