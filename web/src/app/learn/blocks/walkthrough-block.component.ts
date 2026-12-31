import { ChangeDetectionStrategy, Component, ElementRef, TemplateRef, afterRenderEffect, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { BlockView, WalkthroughBlockView } from '../../core/api';
import { PresentationService } from '../../core/presentation.service';
import { ReadingDirective, stepAt } from '../reading';
import { fixedTable, stateAt, tableFits } from './fixed-table';
import { markChanges } from './stage-changes';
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
 * before. Side by side, in the settings, the stages scroll sideways in a band, an arrow from each
 * to the next. On the reading page, every stage shows, one under the other; when they all fill the
 * same table and there is room, the table stays beside them and changes with the stage being read.
 */
@Component({
  selector: 'app-walkthrough-block',
  imports: [NgTemplateOutlet, TranslocoPipe, IconComponent, RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="frame walkthrough">
      <h4 class="frame-title">{{ 'block.walkthrough' | transloco }}@if (walkthrough().title) { — <app-rich-text [text]="walkthrough().title" />}</h4>
      <ng-template #stageCard let-at>
        <div class="walkthrough-stage" [attr.data-at]="at">
          <h5 class="walkthrough-title"><span class="walkthrough-number">{{ at + 1 }}</span> <app-rich-text [text]="stageTitle(walkthrough().stages[at].title, at + 1)" /></h5>
          <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: shownStages()[at] }" />
        </div>
      </ng-template>
      @if (fixedTable(); as fixed) {
        <div [class.walkthrough-fixed]="fits()" #fixedStages>
          <ol class="walkthrough-stack">
            @for (stage of walkthrough().stages; track $index) {
              <li [class.current]="$index === reading()">
                <div class="walkthrough-stage" [attr.data-at]="$index">
                  <h5 class="walkthrough-title"><span class="walkthrough-number">{{ $index + 1 }}</span> <app-rich-text [text]="stageTitle(stage.title, $index + 1)" /></h5>
                  <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: fixed.texts[$index] }" />
                  @if (!fits() && fixed.tables[$index]; as table) {
                    <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: table }" />
                  }
                </div>
              </li>
            }
          </ol>
          @if (fits()) {
          <!-- Every state is drawn once, in the same place, the one of the stage being read in view: nothing is drawn while the page scrolls. -->
          <div class="walkthrough-figure" #figure [style.max-width.px]="room()">
            @for (state of fixed.states; track $index) {
              <div class="walkthrough-state" [class.shown]="$index === shownState()">
                <p class="walkthrough-state-name"><span class="walkthrough-number">{{ state.stage + 1 }}</span> <app-rich-text [text]="stageTitle(walkthrough().stages[state.stage].title, state.stage + 1)" /></p>
                <ng-container *ngTemplateOutlet="blocks(); context: { $implicit: [state.block] }" />
              </div>
            }
          </div>
          }
        </div>
      } @else if (stacked) {
        <ol class="walkthrough-stack">
          @for (stage of walkthrough().stages; track $index) {
            <li><ng-container *ngTemplateOutlet="stageCard; context: { $implicit: $index }" /></li>
          }
        </ol>
      } @else if (band()) {
        <div class="walkthrough-nav walkthrough-band-nav">
          <button type="button" data-key="before" [disabled]="first() === 0" (click)="go(first() - 1)">
            <app-icon name="arrow-left" [size]="16" /> {{ 'block.walkthroughBefore' | transloco }}
          </button>
          <span class="walkthrough-count" aria-live="polite">@if (inView().length > 1) { {{ 'block.walkthroughCountTwo' | transloco: { n: first() + 1, m: inView()[inView().length - 1] + 1, total: walkthrough().stages.length } }} } @else { {{ 'block.walkthroughCount' | transloco: { n: first() + 1, total: walkthrough().stages.length } }} }</span>
          <button type="button" data-key="after" [disabled]="lastInView()" (click)="go(first() + 1)">
            {{ 'block.walkthroughAfter' | transloco }} <app-icon name="arrow-right" [size]="16" />
          </button>
          <button type="button" class="walkthrough-keep" [attr.aria-pressed]="kept() !== null" (click)="keep()">
            {{ (kept() === null ? 'block.walkthroughKeep' : 'block.walkthroughLetGo') | transloco: { n: (kept() ?? first()) + 1 } }}
          </button>
        </div>
        <ol class="walkthrough-plan" [attr.aria-label]="'block.walkthroughPlan' | transloco">
          @for (stage of walkthrough().stages; track $index) {
            <li>
              <button type="button" data-key="none" [class.seen]="inView().includes($index)" [class.kept]="$index === kept()"
                      [attr.aria-current]="inView().includes($index) ? 'step' : null" [title]="stageTitle(stage.title, $index + 1)" (click)="go($index)">
                <span class="walkthrough-number">{{ $index + 1 }}</span> <app-rich-text [text]="stageTitle(stage.title, $index + 1)" />
              </button>
            </li>
          }
        </ol>
        <div class="walkthrough-band-body" [class.keeping]="kept() !== null">
          @if (kept() !== null) {
            <div class="walkthrough-kept">
              <span class="walkthrough-kept-tag">{{ 'block.walkthroughKept' | transloco }}</span>
              <ng-container *ngTemplateOutlet="stageCard; context: { $implicit: kept() }" />
            </div>
          }
          <ol class="walkthrough-band" #band tabindex="0" [attr.aria-label]="'block.walkthroughBand' | transloco" (keydown)="bandKey($event)">
            @for (stage of walkthrough().stages; track $index) {
              <li class="walkthrough-cell" [attr.data-at]="$index">
                @if ($index > 0) {
                  <svg class="walkthrough-band-arrow" viewBox="0 0 30 16" aria-hidden="true"><path d="M2 8h25M20 2l7 6-7 6" /></svg>
                }
                <ng-container *ngTemplateOutlet="stageCard; context: { $implicit: $index }" />
              </li>
            }
          </ol>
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
  /** On the reading page, all the stages at once. */
  protected readonly stacked = inject(ReadingDirective, { optional: true }) !== null;
  /**
   * Side by side, in the settings: the stages in a band that scrolls sideways, two in view where
   * there is room, Before and After moving it by one stage. A stage can be kept on the left, to
   * compare it with those that follow.
   */
  protected readonly band = computed(() => this.presentation.session() === 'canvas'
    && this.walkthrough().stages.length > 1);
  /** The blocks of each stage in reading order, the cells of its tables that changed since the stage before lit. */
  protected readonly shownStages = computed(() => {
    const stages = this.walkthrough().stages.map((stage) => stageOrder(stage.blocks));
    return stages.map((blocks, index) => (index === 0 ? blocks : markChanges(stages[index - 1], blocks)));
  });
  /** The table the stages fill, to keep beside them; none when each stage has its own figure. */
  protected readonly fixedTable = computed(() => (this.stacked ? fixedTable(this.shownStages()) : null));
  /** Whether the table has room beside the text: tried first, given up when it does not fit. */
  protected readonly fits = signal(true);
  /** The room left beside the text: the table takes its natural width, never more than that. */
  protected readonly room = signal<number | null>(null);
  /** The stage being read, the last one to pass the middle of the window. */
  protected readonly reading = signal(0);
  protected readonly shownState = computed(() => stateAt(this.fixedTable()?.states ?? [], this.reading()));
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly fixedRef = viewChild<ElementRef<HTMLElement>>('fixedStages');
  private readonly figureRef = viewChild<ElementRef<HTMLElement>>('figure');
  /** What the table asks for, kept to try again when the page widens. */
  private asked = { narrowest: 0, natural: 0, height: 0 };

  private readonly placeFigure = afterRenderEffect((onCleanup) => {
    const session = this.host.closest<HTMLElement>('.session');
    if (!this.fixedTable() || !session || typeof ResizeObserver === 'undefined') {
      return;
    }
    const figure = this.figureRef()?.nativeElement;
    const place = () => {
      const list = this.fixedRef()?.nativeElement.querySelector<HTMLElement>(':scope > .walkthrough-stack');
      if (figure && list) {
        this.asked = askedBy(figure);
        this.textRight = list.getBoundingClientRect().right - this.host.getBoundingClientRect().left;
      }
      const right = session.getBoundingClientRect().right - parseFloat(getComputedStyle(session).paddingRight);
      const room = right - this.host.getBoundingClientRect().left - this.textRight - FIGURE_GAP;
      this.fits.set(this.asked.height <= innerHeight * 0.7 && tableFits(this.asked.narrowest, this.asked.natural, room));
      this.room.set(Math.floor(room));
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(session);
    // The table widens once the letters of its formulas are there.
    if (figure) {
      observer.observe(figure);
    }
    onCleanup(() => observer.disconnect());
  });
  /** Where the text ends, from the left of the step by step, when the table is beside it. */
  private textRight = 0;

  private readonly followStages = effect((onCleanup) => {
    const fixed = this.fixedRef()?.nativeElement;
    if (!fixed) {
      return;
    }
    let frame = 0;
    const follow = () => {
      const stages = Array.from(fixed.querySelectorAll<HTMLElement>('.walkthrough-stage'), (stage) =>
        ({ at: Number(stage.dataset['at']), top: stage.getBoundingClientRect().top }));
      this.reading.set(stepAt(stages, innerHeight * 0.45) ?? 0);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(follow);
    };
    follow();
    addEventListener('scroll', onScroll, { passive: true });
    onCleanup(() => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', onScroll);
    });
  });

  /** The stages of the band in view, in order: the browser says which, as the band scrolls. */
  protected readonly inView = signal<number[]>([0]);
  protected readonly first = computed(() => this.inView()[0] ?? 0);
  protected readonly lastInView = computed(() => this.inView().includes(this.walkthrough().stages.length - 1));
  /** The stage kept on the left of the band, if any. */
  protected readonly kept = signal<number | null>(null);
  private readonly bandRef = viewChild<ElementRef<HTMLElement>>('band');
  private readonly watchBand = effect((onCleanup) => {
    const band = this.bandRef()?.nativeElement;
    this.walkthrough();
    if (!band) {
      return;
    }
    const seen = new Set<number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const at = Number((entry.target as HTMLElement).dataset['at']);
        if (entry.intersectionRatio >= 0.6) {
          seen.add(at);
        } else {
          seen.delete(at);
        }
      }
      if (seen.size > 0) {
        this.inView.set([...seen].sort((one, other) => one - other));
      }
    }, { root: band, threshold: [0, 0.6, 1] });
    for (const stage of Array.from(band.querySelectorAll<HTMLElement>(':scope > .walkthrough-cell > .walkthrough-stage'))) {
      observer.observe(stage);
    }
    onCleanup(() => observer.disconnect());
  });

  /** Brings a stage to the left edge of the band; the one after it comes beside it where there is room. */
  protected go(at: number): void {
    const band = this.bandRef()?.nativeElement;
    const target = Math.max(0, Math.min(this.walkthrough().stages.length - 1, at));
    const stage = band?.querySelector<HTMLElement>(`:scope > .walkthrough-cell > .walkthrough-stage[data-at="${target}"]`);
    if (!band || !stage) {
      return;
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    band.scrollTo({ left: stage.offsetLeft - band.offsetLeft - parseFloat(getComputedStyle(band).paddingLeft || '0'), behavior: reduce ? 'instant' : 'smooth' });
  }

  /** Left and right, on the band, move it by one stage. */
  protected bandKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      this.go(this.first() + (event.key === 'ArrowRight' ? 1 : -1));
    }
  }

  /** Keeps the first stage in view on the left, and brings the next one beside it; or lets it go. */
  protected keep(): void {
    if (this.kept() === null) {
      const at = this.first();
      this.kept.set(at);
      requestAnimationFrame(() => this.go(at + 1));
    } else {
      this.kept.set(null);
    }
  }

  protected readonly stage = computed(() => this.walkthrough().stages[Math.min(this.current(), this.walkthrough().stages.length - 1)]);

  protected stageOrder(blocks: BlockView[]): BlockView[] {
    return stageOrder(blocks);
  }

  protected stageTitle(title: string, number: number): string {
    return stageTitle(title, number);
  }

  protected move(by: number): void {
    this.current.update((index) => Math.max(0, Math.min(this.walkthrough().stages.length - 1, index + by)));
  }
}

/** The space between the text and the table beside it, as in the styles (2rem). */
const FIGURE_GAP = 32;

/**
 * The narrowest and the natural width of what stands beside the text, and its height. The tables are
 * asked, squeezed then free: capped at the width of their box, they would never widen it.
 */
function askedBy(figure: HTMLElement): { narrowest: number; natural: number; height: number } {
  const tables = Array.from(figure.querySelectorAll('table'));
  const { width: kept, maxWidth: limit } = figure.style;
  figure.style.maxWidth = 'none';
  const widest = (width: string) => {
    figure.style.width = width;
    return Math.max(...tables.map((table) => table.getBoundingClientRect().width));
  };
  const natural = widest('200rem');
  const around = figure.getBoundingClientRect().width - (figure.querySelector('.walkthrough-state')?.getBoundingClientRect().width ?? 0);
  const narrowest = widest('0');
  figure.style.width = kept;
  figure.style.maxWidth = limit;
  return { narrowest: Math.ceil(narrowest + around), natural: Math.ceil(natural + around), height: figure.offsetHeight };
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
