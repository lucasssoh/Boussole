import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Practice, checkPractice, isMultiple, pickChoice } from '../core/assistant';
import { RichTextComponent } from '../shared/rich-text.component';
import { ProseBlockComponent } from './blocks/prose-block.component';
import { holdChoice } from './arrow-keys';

/**
 * A practice question the Aside asks: no points, no stars, nothing sent. The right choices came
 * with it, so it is checked here; once checked, each choice says whether it was right, and the
 * explanation shows.
 */
@Component({
  selector: 'app-assistant-practice',
  imports: [ProseBlockComponent, RichTextComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'aside-practice', '[class.checked]': 'practice().checked' },
  template: `
    @let question = practice().question;
    <p class="aside-practice-kind">{{ 'assistant.practiceKind' | transloco }}</p>
    <app-prose-block [markdown]="question.statement" />
    @if (multiple()) {
      <p class="note">{{ 'question.several' | transloco }}</p>
    }
    <ul class="choices" [attr.role]="multiple() ? 'group' : 'radiogroup'" (keydown)="holdChoice($event)">
      @for (choice of question.choices; track $index) {
        @let verdict = verdicts()?.[$index];
        <li [class.picked]="practice().picked.includes($index)" [class.correct]="verdict === 'right' || verdict === 'missed'" [class.wrong]="verdict === 'wrong'">
          <label>
            <input
              [type]="multiple() ? 'checkbox' : 'radio'"
              [checked]="practice().picked.includes($index)"
              [disabled]="practice().checked"
              (change)="pick($index)"
            />
            <app-rich-text class="choice-text" [text]="choice" />
          </label>
        </li>
      }
    </ul>
    @if (practice().checked) {
      <p class="verdict" [class.correct]="result()?.right" [class.saved]="!result()?.right" role="status">
        {{ (result()?.right ? 'assistant.practiceRight' : 'assistant.practiceWrong') | transloco }}
      </p>
      @if (question.explanation) {
        <app-prose-block class="aside-practice-explanation" [markdown]="question.explanation" />
      }
      @if (!result()?.right && !keepAtIt() && !practice().closed) {
        <div class="aside-clear-actions"><button type="button" (click)="explain.emit()">{{ 'assistant.explainAgain' | transloco }}</button></div>
      }
      @if (result()?.right && keepAtIt() && !practice().closed) {
        <div class="aside-clear">
          <p>{{ 'assistant.allClear' | transloco }}</p>
          <div class="aside-clear-actions">
            <button type="button" class="primary" (click)="verify.emit()">{{ 'assistant.checkMe' | transloco }}</button>
            <button type="button" (click)="moveOn.emit()">{{ 'assistant.moveOn' | transloco }}</button>
          </div>
        </div>
      }
    } @else if (confirming()) {
      <div class="aside-confirm">
        <p>{{ (practice().picked.length === 1 ? 'question.confirmOne' : 'question.confirmSeveral') | transloco: { count: practice().picked.length } }}</p>
        <div class="aside-clear-actions">
          <button type="button" class="primary" (click)="confirming.set(false); checked.emit()">{{ 'question.confirmYes' | transloco }}</button>
          <button type="button" (click)="confirming.set(false)">{{ 'question.confirmNo' | transloco }}</button>
        </div>
      </div>
    } @else {
      <button type="button" class="primary" [disabled]="practice().picked.length === 0" (click)="ask()">{{ 'question.check' | transloco }}</button>
    }
  `,
})
export class AssistantPracticeComponent {
  readonly practice = input.required<Practice>();
  readonly picked = output<number[]>();
  readonly checked = output<void>();
  /** Keeping at it: a right answer offers to be checked or to move on. */
  readonly keepAtIt = input(true);
  readonly verify = output<void>();
  readonly explain = output<void>();
  readonly moveOn = output<void>();
  /** Several answers may be right: a final check comes before the answer is checked. */
  protected readonly confirming = signal(false);

  protected readonly holdChoice = holdChoice;
  protected readonly multiple = computed(() => isMultiple(this.practice().question));
  protected readonly result = computed(() => (this.practice().checked ? checkPractice(this.practice().question, this.practice().picked) : null));
  protected readonly verdicts = computed(() => this.result()?.choices ?? null);

  protected ask(): void {
    if (this.multiple()) {
      this.confirming.set(true);
    } else {
      this.checked.emit();
    }
  }

  protected pick(index: number): void {
    const practice = this.practice();
    this.picked.emit(pickChoice(practice.question, practice.picked, index));
  }
}
