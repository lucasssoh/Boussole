import { ChangeDetectionStrategy, Component, ElementRef, TemplateRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { BlockView, WalkthroughBlockView } from '../../core/api';
import { PresentationService } from '../../core/presentation.service';
import { markChanges } from './stage-changes';
import { cardWidth, zigzagRows, zigzagStarts } from '../step-canvas';
import { IconComponent } from '../../shared/icon.component';
import { RichTextComponent } from '../../shared/rich-text.component';

/**
 * An explanation shown one stage at a time: Before and After above, the current stage below with
 * its title, and a rail of points beside it, one per stage. Every stage stays one click away, so
 * the learner can go back to the state before a move and compare. The blocks of a stage are drawn by the template
 * the block list hands over, which keeps this component out of an import cycle with it. A stage
 * shows its graphs and planes first, above the sentences that explain them: the learner looks at
 * the drawing, then reads the move. Its tables come last, below the sentences: the learner reads
 * the move, then checks it in the cells, where Boussole lights what changed since the stage
 * before. In the settings, the learner may rather see every stage
 * at once, side by side on a canvas, an arrow from each to the next, to follow the process with the eyes.
 */
@Component({
  selector: 'app-walkthrough-block',
  imports: [NgTemplateOutlet, TranslocoPipe, IconComponent, RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="frame walkthrough">
      <h4 class="frame-title">{{ 'block.walkthrough' | transloco }}@if (walkthrough().title) { — <app-rich-text [text]="walkthrough().title" />}</h4>
      @if (grid()) {
        <div class="walkthrough-canvas-nav">
          <button type="button" data-key="before" (click)="slide(-1)"><app-icon name="arrow-left" [size]="16" /> {{ 'block.walkthroughBefore' | transloco }}</button>
          <span class="walkthrough-count">{{ 'block.walkthroughCanvasHint' | transloco }}</span>
          <button type="button" data-key="after" (click)="slide(1)">{{ 'block.walkthroughAfter' | transloco }} <app-icon name="arrow-right" [size]="16" /></button>
        </div>
        <div class="walkthrough-canvas" #row (pointerdown)="pan($event)">
          @for (line of stageRows(); track $index) {
            <!-- Rows that zigzag: one read from left to right, the next from right to left. -->
            <ol class="walkthrough-line" [class.reverse]="line.reverse" [style.margin-left.rem]="lineStarts()[$index]" [attr.start]="line.items[0] + 1">
              @for (at of line.items; track at; let first = $first) {
                @let shown = walkthrough().stages[at];
                <!-- A stage and the move that leads to it stay together; at the turn of a row, the move comes from above. -->
                <li class="walkthrough-step" [class.turn]="first && at > 0" [class.turn-right]="first && at > 0 && line.reverse">
                  @if (at > 0) {
                    <div class="walkthrough-move" aria-hidden="true">
                      <span class="walkthrough-move-label"><app-rich-text [text]="stageTitle(shown.title, at + 1)" /></span>
                      @if (first) {
                        <svg class="walkthrough-turn-arrow" viewBox="0 0 16 100" preserveAspectRatio="none"><path d="M8 0 V94" /><path d="M2 88 L8 98 L14 88" /></svg>
                      } @else {
                        <svg class="walkthrough-move-arrow" viewBox="0 0 100 16" preserveAspectRatio="none"><path d="M0 8 H90" /><path d="M86 2 L98 8 L86 14" /></svg>
                      }
                    </div>
                  }
                  <div class="walkthrough-stage" [attr.data-at]="at" [style.width.rem]="stageWidths()[at]">
                    <h5 class="walkthrough-title"><span class="walkthrough-number">{{ at + 1 }}</span> <app-rich-text [text]="stageTitle(shown.title, at + 1)" /></h5>
                    <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: shownStages()[at] }" />
                  </div>
                </li>
              }
            </ol>
          }
        </div>
      } @else {
      <div class="walkthrough-nav">
        <button type="button" data-key="before" [disabled]="current() === 0" (click)="move(-1)">
          <app-icon name="arrow-left" [size]="16" /> {{ 'block.walkthroughBefore' | transloco }}
        </button>
        <span class="walkthrough-count">{{ 'block.walkthroughCount' | transloco: { n: current() + 1, total: walkthrough().stages.length } }}</span>
        <button type="button" data-key="after" [disabled]="current() === walkthrough().stages.length - 1" (click)="move(1)">
          {{ 'block.walkthroughAfter' | transloco }} <app-icon name="arrow-right" [size]="16" />
        </button>
      </div>
      <div class="walkthrough-body">
        <ol class="walkthrough-rail">
          @for (stage of walkthrough().stages; track $index) {
            <li>
              <button type="button" class="walkthrough-dot" data-key="none" [class.current]="$index === current()" [class.seen]="$index < current()"
                      [attr.aria-current]="$index === current() ? 'step' : null"
                      [attr.aria-label]="'block.walkthroughCount' | transloco: { n: $index + 1, total: walkthrough().stages.length }"
                      (click)="current.set($index)"></button>
            </li>
          }
        </ol>
        @if (stage(); as shown) {
          <div class="walkthrough-stage" aria-live="polite">
            <h5 class="walkthrough-title"><span class="walkthrough-number">{{ current() + 1 }}</span> <app-rich-text [text]="stageTitle(shown.title, current() + 1)" /></h5>
            <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: shownStages()[current()] }" />
          </div>
        }
      </div>
      }
    </section>
  `,
})
export class WalkthroughBlockComponent {
  readonly walkthrough = input.required<WalkthroughBlockView>();
  /** Draws the blocks of a stage. */
  readonly blocks = input.required<TemplateRef<{ $implicit: BlockView[] }>>();
  protected readonly current = signal(0);
  private readonly presentation = inject(PresentationService);
  /** Every stage at once, side by side, joined by arrows, when the learner chose so in the settings, or a step drawn as a canvas. */
  protected readonly grid = computed(() => (this.presentation.walkthrough() === 'canvas' || this.presentation.session() === 'canvas')
    && this.walkthrough().stages.length > 1);
  /** The blocks of each stage in reading order, the cells of its tables that changed since the stage before lit. */
  protected readonly shownStages = computed(() => {
    const stages = this.walkthrough().stages.map((stage) => stageOrder(stage.blocks));
    return stages.map((blocks, index) => (index === 0 ? blocks : markChanges(stages[index - 1], blocks)));
  });
  /** On the canvas, each stage as wide as what it says asks: a long one wider, a short one narrower. */
  protected readonly stageWidths = computed(() => this.walkthrough().stages.map((stage) => cardWidth(stage.blocks)));
  /** The room of the canvas, in rem, measured as the step changes width. */
  private readonly room = signal(140);
  /** The stages in rows that zigzag, each with the room its move takes before it (10rem and the gaps). */
  protected readonly stageRows = computed(() => zigzagRows(this.stageWidths().map((width, at) => (at === 0 ? width : width + 11.6)), this.room(), 0.8));
  /** Where each row starts, so that each turn falls under the end of the row above. */
  protected readonly lineStarts = computed(() => {
    const widths = this.stageWidths();
    const rows = this.stageRows();
    return zigzagStarts(rows, rows.map((row) => row.items.reduce((sum, at, index) => sum + widths[at] + (index > 0 ? 10 + 0.8 * 2 : 0), 0)));
  });
  private readonly measure = effect((onCleanup) => {
    const row = this.row()?.nativeElement;
    if (!row) {
      return;
    }
    // On the board of a step, the plane is as wide as its rows: the room is the plane's, 146rem.
    if (row.closest('.step-board')) {
      this.room.set(146);
      return;
    }
    const frame = row.parentElement ?? row;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const observer = new ResizeObserver(() => this.room.set(Math.max(30, (frame.clientWidth - 72) / rem)));
    observer.observe(frame);
    onCleanup(() => observer.disconnect());
  });
  protected readonly stage = computed(() => this.walkthrough().stages[Math.min(this.current(), this.walkthrough().stages.length - 1)]);

  protected stageOrder(blocks: BlockView[]): BlockView[] {
    return stageOrder(blocks);
  }

  protected stageTitle(title: string, number: number): string {
    return stageTitle(title, number);
  }

  private readonly row = viewChild<ElementRef<HTMLElement>>('row');

  /** Before and After on the canvas: the stage after (or before) the one nearest the middle of the window comes into view. */
  private shownStage = 0;

  protected slide(by: number): void {
    const row = this.row()?.nativeElement;
    if (!row) {
      return;
    }
    const stages = Array.from(row.querySelectorAll<HTMLElement>('.walkthrough-step > .walkthrough-stage'))
      .sort((one, other) => Number(one.dataset['at'] ?? 0) - Number(other.dataset['at'] ?? 0));
    this.shownStage = Math.max(0, Math.min(stages.length - 1, this.shownStage + by));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    stages[this.shownStage]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'instant' : 'smooth' });
  }

  /**
   * A hand on the canvas moves the row sideways, as in a drawing program, from anywhere but a
   * field, a button or a link. A click that does not move stays a click; text is not selected on the way.
   */
  protected pan(event: PointerEvent): void {
    const row = event.currentTarget as HTMLElement;
    if (event.button !== 0 || (event.target as HTMLElement).closest('input, textarea, select, button, a, [contenteditable]')) {
      return;
    }
    const start = event.clientX;
    let x = start;
    let moving = false;
    const follow = (next: PointerEvent) => {
      if (!moving && Math.abs(next.clientX - start) < 6) {
        return;
      }
      if (!moving) {
        moving = true;
        document.documentElement.classList.add('panning');
        getSelection()?.removeAllRanges();
      }
      next.preventDefault();
      row.scrollLeft -= next.clientX - x;
      x = next.clientX;
    };
    const stop = () => {
      removeEventListener('pointermove', follow);
      removeEventListener('pointerup', stop);
      removeEventListener('pointercancel', stop);
      document.documentElement.classList.remove('panning');
    };
    addEventListener('pointermove', follow, { passive: false });
    addEventListener('pointerup', stop);
    addEventListener('pointercancel', stop);
  }

  protected move(by: number): void {
    this.current.update((index) => Math.max(0, Math.min(this.walkthrough().stages.length - 1, index + by)));
  }
}

const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';

/**
 * The title of a stage without the number its author put first (« ② », « 2. », « Pas 2 : »,
 * « Step 2 — »): Boussole shows the number beside it already. Only the stage's own number goes, so
 * a title that starts with another figure (« 3 sommets », « Ligne 1 ») stays whole.
 */
export function stageTitle(title: string, number: number): string {
  const circled = CIRCLED[number - 1];
  let rest: string | null = null;
  if (circled && title.startsWith(circled)) {
    rest = title.slice(circled.length);
  } else {
    const match = new RegExp(`^(?:(?:pas|étape|etape|step|stage)\\s+)?${number}(?:[.)](?=\\s)|\\s*[:;—–-])`, 'iu').exec(title);
    const named = /^(?:pas|étape|etape|step|stage)\s/iu.test(title);
    if (match && (named || /[.)]/u.test(match[0]))) {
      rest = title.slice(match[0].length);
    }
  }
  if (rest === null) {
    return title;
  }
  const trimmed = rest.replace(/^[\s:—–-]+/u, '');
  return trimmed === '' ? title : trimmed.charAt(0).toLocaleUpperCase() + trimmed.slice(1);
}

/**
 * The blocks of a stage in the order the learner reads them: its graphs and planes, then its
 * sentences, then its tables, each in the order written. A table is taken out of the text around
 * it (its rows, outside a code block or a display formula); the rest of the text stays in place.
 */
export function stageOrder(blocks: BlockView[]): BlockView[] {
  const figure = (block: BlockView) => block.type === 'graph' || block.type === 'plane';
  const rest: BlockView[] = [];
  const tables: BlockView[] = [];
  for (const block of blocks.filter((block) => !figure(block))) {
    if (block.type !== 'prose') {
      rest.push(block);
      continue;
    }
    const split = splitTables(block.markdown);
    if (split.text.trim() !== '') {
      rest.push(split.tables.length === 0 ? block : { type: 'prose', markdown: split.text });
    }
    tables.push(...split.tables.map((markdown): BlockView => ({ type: 'prose', markdown })));
  }
  return [...blocks.filter(figure), ...rest, ...tables];
}

/** The tables of a text, each as its own text, and what is left once they are taken out. */
export function splitTables(markdown: string): { text: string; tables: string[] } {
  const text: string[] = [];
  const tables: string[] = [];
  let table: string[] = [];
  let fence: string | null = null;
  let display = false;
  const closeTable = () => {
    if (table.length > 0) {
      tables.push(table.join('\n'));
      table = [];
    }
  };
  for (const line of markdown.split('\n')) {
    const trimmed = line.trim();
    if (fence === null && !display && trimmed.startsWith('|')) {
      table.push(line);
      continue;
    }
    closeTable();
    text.push(line);
    const opening = /^(`{3,}|~{3,})/.exec(trimmed);
    if (fence !== null) {
      if (trimmed.startsWith(fence)) {
        fence = null;
      }
    } else if (opening) {
      fence = opening[1];
    } else if ((trimmed.match(/\$\$/g) ?? []).length % 2 === 1) {
      display = !display;
    }
  }
  closeTable();
  return { text: text.join('\n').replace(/\n{3,}/g, '\n\n').trim(), tables };
}
