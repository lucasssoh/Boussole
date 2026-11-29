import { ChangeDetectionStrategy, Component, TemplateRef, computed, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { BlockView, WalkthroughBlockView } from '../../core/api';
import { IconComponent } from '../../shared/icon.component';
import { RichTextComponent } from '../../shared/rich-text.component';

/**
 * An explanation shown one stage at a time: the numbered moves above, the current stage below,
 * Before and After to go through them. Every stage stays one click away, so the learner can go
 * back to the state before a move and compare. The blocks of a stage are drawn by the template
 * the block list hands over, which keeps this component out of an import cycle with it.
 */
@Component({
  selector: 'app-walkthrough-block',
  imports: [NgTemplateOutlet, TranslocoPipe, IconComponent, RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="frame walkthrough">
      <h4 class="frame-title">{{ 'block.walkthrough' | transloco }}@if (walkthrough().title) { — <app-rich-text [text]="walkthrough().title" />}</h4>
      <ol class="walkthrough-moves">
        @for (stage of walkthrough().stages; track $index) {
          <li>
            <button type="button" class="walkthrough-move" [class.current]="$index === current()" [class.seen]="$index < current()"
                    [attr.aria-current]="$index === current() ? 'step' : null" (click)="current.set($index)">
              <span class="walkthrough-number">{{ $index + 1 }}</span>
              <app-rich-text [text]="stage.title" />
            </button>
          </li>
        }
      </ol>
      @if (stage(); as shown) {
        <div class="walkthrough-stage" aria-live="polite">
          <h5 class="walkthrough-title"><span class="walkthrough-number">{{ current() + 1 }}</span> <app-rich-text [text]="shown.title" /></h5>
          <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: shown.blocks }" />
        </div>
      }
      <div class="walkthrough-nav">
        <button type="button" [disabled]="current() === 0" (click)="move(-1)">
          <app-icon name="arrow-left" [size]="16" /> {{ 'block.walkthroughBefore' | transloco }}
        </button>
        <span class="walkthrough-count">{{ 'block.walkthroughCount' | transloco: { n: current() + 1, total: walkthrough().stages.length } }}</span>
        <button type="button" [disabled]="current() === walkthrough().stages.length - 1" (click)="move(1)">
          {{ 'block.walkthroughAfter' | transloco }} <app-icon name="arrow-right" [size]="16" />
        </button>
      </div>
    </section>
  `,
})
export class WalkthroughBlockComponent {
  readonly walkthrough = input.required<WalkthroughBlockView>();
  /** Draws the blocks of a stage. */
  readonly blocks = input.required<TemplateRef<{ $implicit: BlockView[] }>>();
  protected readonly current = signal(0);
  protected readonly stage = computed(() => this.walkthrough().stages[Math.min(this.current(), this.walkthrough().stages.length - 1)]);

  protected move(by: number): void {
    this.current.update((index) => Math.max(0, Math.min(this.walkthrough().stages.length - 1, index + by)));
  }
}
