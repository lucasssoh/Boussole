import { ChangeDetectionStrategy, Component, ElementRef, TemplateRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { BlockView, WalkthroughBlockView } from '../../core/api';
import { PresentationService } from '../../core/presentation.service';
import { markChanges } from './stage-changes';
import { cardWidth, walkthroughArrows, zigzagRows, zigzagStarts } from '../step-canvas';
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
 * before. When the step is drawn as a canvas, every stage shows at once, side by side, an arrow
 * from each to the next.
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
          <div class="walkthrough-plane" #plane [style.width.px]="planeSize().width" [style.height.px]="planeSize().height">
            <svg class="step-arrows" aria-hidden="true" [attr.width]="planeSize().width" [attr.height]="planeSize().height" [attr.viewBox]="'0 0 ' + planeSize().width + ' ' + planeSize().height">
              <defs>
                <marker id="canvas-arrow-standalone" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" />
                </marker>
              </defs>
              @for (arrow of arrows(); track arrow.key) {
                <path [attr.d]="arrow.d" />
              }
            </svg>
            @for (line of stageRows(); track $index) {
              <ol class="walkthrough-line" [class.reverse]="line.reverse" [style.margin-left.rem]="lineStarts()[$index]" [attr.start]="line.items[0] + 1">
                @for (at of line.items; track at) {
                  @let shown = walkthrough().stages[at];
                  <li class="walkthrough-step">
                    <div class="walkthrough-stage" [attr.data-at]="at" [style.min-width.rem]="stageWidths()[at]">
                      <h5 class="walkthrough-title"><span class="walkthrough-number">{{ at + 1 }}</span> <app-rich-text [text]="stageTitle(shown.title, at + 1)" /></h5>
                      <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: shownStages()[at] }" />
                    </div>
                  </li>
                }
              </ol>
            }
          </div>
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
  /** Every stage at once, side by side, joined by arrows, when the step is drawn as a canvas. */
  protected readonly grid = computed(() => this.presentation.session() === 'canvas'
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
    // On the board of a step, the room is the board's window, so the rows wrap before they leave it.
    const board = row.closest<HTMLElement>('.step-board');
    const frame = board ?? row.parentElement ?? row;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const read = () => this.room.set(Math.max(30, (frame.clientWidth - 72) / rem));
    read();
    const observer = new ResizeObserver(read);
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
  private readonly plane = viewChild<ElementRef<HTMLElement>>('plane');
  protected readonly planeSize = signal({ width: 1, height: 1 });
  protected readonly arrows = signal<{ key: string; d: string }[]>([]);
  private readonly measurePlane = effect((onCleanup) => {
    const plane = this.plane()?.nativeElement;
    if (!plane || !this.grid()) {
      this.arrows.set([]);
      return;
    }
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        this.planeSize.set({ width: plane.scrollWidth, height: plane.scrollHeight });
        // The board may be zoomed: DOM rectangles are scaled, the SVG coordinates are not.
        const zoom = plane.offsetWidth > 0 ? plane.getBoundingClientRect().width / plane.offsetWidth : 1;
        this.arrows.set(walkthroughArrows(plane, zoom));
      });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(plane);
    for (const card of Array.from(plane.querySelectorAll<HTMLElement>('.walkthrough-stage'))) {
      observer.observe(card);
    }
    plane.ownerDocument.fonts?.ready.then(read).catch(() => undefined);
    onCleanup(() => { cancelAnimationFrame(frame); observer.disconnect(); });
  });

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
