import { ChangeDetectionStrategy, Component, computed, forwardRef, inject, input } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { RichTextComponent } from '../../shared/rich-text.component';
import { BoussoleApi } from '../../core/boussole-api';
import { StatsService } from '../../core/stats.service';
import { McqBlockView } from '../../core/api';
import { BlockListComponent } from '../blocks/block-list.component';
import { LearnFacade } from '../learn.facade';
import { SessionRun } from '../session-run';
import { QuestionCorrectionComponent } from './question-correction.component';
import { QuestionFooterComponent } from './question-footer.component';
import { QuestionHeaderComponent } from './question-header.component';
import { QuestionState } from './question-state';
import { holdChoice } from '../arrow-keys';

/** A multiple-choice question: radio buttons, or check boxes when several answers are right. */
@Component({
  selector: 'app-mcq-block',
  imports: [RichTextComponent, TranslocoPipe, QuestionFooterComponent, QuestionCorrectionComponent, QuestionHeaderComponent, forwardRef(() => BlockListComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let question = mcq();
    @let corrected = state().correctionShown();
    <article class="question" [class.solved]="state().progress().solved" [class.corrected]="corrected">
      <app-question-header [id]="question.id" [minutes]="question.minutes" [reused]="question.reused" [progress]="state().progress()" />
      <div class="question-body">
        <div class="question-main">
          <app-block-list [blocks]="question.statement" />
          @if (question.multiple) {
            <p class="note">{{ 'question.several' | transloco }}</p>
          }
          <!-- Each choice stands alone, so that Tab reaches each one; the component keeps a single pick. -->
          <ul class="choices" [attr.role]="question.multiple ? 'group' : 'radiogroup'" (keydown)="holdChoice($event)">
            @for (index of question.order; track index) {
              @let choice = question.choices[index];
              @let expected = corrected ? expectedChoice(index) : undefined;
              @let isPicked = picked().has(index);
              <li [class.correct]="expected?.correct" [class.wrong]="corrected && isPicked && !expected?.correct" [class.picked]="isPicked">
                <label>
                  <input
                    data-key="part"
                    [type]="question.multiple ? 'checkbox' : 'radio'"
                    [checked]="isPicked"
                    [disabled]="state().answered()"
                    (change)="toggle(index)"
                  />
                  <app-rich-text class="choice-text" [text]="choice" />
                </label>
                @if (expected?.feedback && (isPicked || expected?.correct)) {
                  <p class="feedback"><app-rich-text [text]="expected!.feedback!" /></p>
                }
              </li>
            }
          </ul>
          <app-question-footer [state]="state()" [ready]="picked().size > 0" [confirm]="confirmation()" (check)="check()" />
        </div>
        @if (corrected) {
          <app-question-correction [state]="state()" />
        }
      </div>
    </article>
  `,
})
export class McqBlockComponent {
  readonly mcq = input.required<McqBlockView>();

  private readonly api = inject(BoussoleApi);
  private readonly learn = inject(LearnFacade);
  private readonly run = inject(SessionRun, { optional: true });
  private readonly stats = inject(StatsService);
  private readonly transloco = inject(TranslocoService);

  protected readonly state = computed(() => {
    const question = this.mcq();
    const create = () =>
      new QuestionState(this.api, this.learn.session()?.subject ?? '', this.learn.session()?.id ?? null, question.id, question.progress, question.hints, this.run, false, [], this.stats,
        this.learn.session()?.lang ?? null, question.hook, question.reused);
    return this.run?.question(question.id, create) ?? create();
  });
  protected readonly holdChoice = holdChoice;
  protected readonly picked = computed(() => this.state().picked());
  /** Several answers may be right: before a final answer, the learner checks they ticked them all. */
  protected readonly confirmation = computed(() =>
    this.mcq().multiple
      ? this.transloco.translate(this.picked().size === 1 ? 'question.confirmOne' : 'question.confirmSeveral', { count: this.picked().size })
      : null,
  );

  /** Once the solution is open, every choice says whether it is right, with its feedback. */
  protected expectedChoice(index: number): { correct: boolean; feedback: string | null } | undefined {
    const expected = this.state().solution()?.expected;
    return expected?.kind === 'choices' ? expected.choices[index] : undefined;
  }

  protected toggle(index: number): void {
    const next = new Set(this.mcq().multiple ? this.picked() : []);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    this.state().picked.set(next);
  }

  protected check(): void {
    void this.state().attempt({ kind: 'choices', picked: [...this.picked()] });
  }
}
