import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Rank } from '../core/api';
import { LanguageService } from '../core/language.service';
import { pillFrame } from './pill-frame';
import { CULTURE_TIERS, SPECIALTY_TIERS, divisionProgress, formatPoints, isHeld, ladderOrder, levelGauge, roman } from './ranks';
import { RankEmblemComponent } from './rank-emblem.component';
import { SpecialtyEmblemComponent } from './specialty-emblem.component';

/** How long the gauge takes to fill before a new level, then before it starts again. */
const FILLED = 650;
const TURNED = 1300;
const NEXT_LEVEL = 800;

/**
 * A rank as a pill, in a frame of its tier: its emblem in a ring that fills with the level, the
 * level named beside it, and a gauge that fills with the division, with the points left before
 * the next division (on the culture, which one). When the points rise, it moves on its own: the gauge glides; a new
 * level fills it, then it starts again and the level bounces; a new division also sends a light
 * across the frame, with the new numeral, or a new emblem put together piece by piece. Nothing
 * else on the screen moves, but for the points just earned, which rise from beside the pill and
 * fade, where it shows gains.
 */
@Component({
  selector: 'app-rank-pill',
  imports: [RankEmblemComponent, SpecialtyEmblemComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'rank-pill',
    '[class.dark]': 'frame().dark',
    '[class.breathing]': 'frame().breathing',
    '[class.crossed]': 'crossed()',
    '[class.instant]': 'instant()',
    '[style]': 'style()',
  },
  template: `
    @let rank = shown();
    <span class="rank-pill-aura" aria-hidden="true"></span>
    @for (gain of gains(); track gain.id) {
      <span class="rank-pill-gain" role="status" [attr.aria-label]="'stats.gained' | transloco: { points: gain.text }" (animationend)="drop(gain.id)">+{{ gain.text }}</span>
    }
    @for (stud of frame().studs; track $index) {
      <span class="rank-pill-stud" [class.top]="stud.top" [style.left]="stud.left" aria-hidden="true"></span>
    }
    @if (frame().gem) {
      <span class="rank-pill-gem" aria-hidden="true"></span>
    }
    <span class="rank-pill-body">
      @if (rank) {
        @for (turn of [turns()]; track turn) {
          <span class="rank-pill-emblem" [style.width.px]="ringSize()" [style.height.px]="ringSize()">
            <svg class="rank-pill-ring" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="20.5" pathLength="100"></circle>
              <circle class="rank-pill-ring-fill" cx="22" cy="22" r="20.5" pathLength="100"></circle>
            </svg>
            @if (ladder() === 'culture') {
              <app-rank-emblem [tier]="rank.tier" [division]="rank.division" [size]="emblemSize()" [formerDivision]="former()" [motion]="assembling() ? 'assemble' : 'still'" />
            } @else {
              <app-specialty-emblem [tier]="rank.tier" [size]="emblemSize() * 1.3" [class.arriving]="turn > 0" />
            }
          </span>
        }
        <span class="rank-pill-text">
          <span class="rank-pill-head">
            <span class="rank-pill-level" [class.bumped]="bumped()">
              @if (field(); as name) {
                {{ 'stats.fieldLevel' | transloco: { field: name, level: rank.level } }}
              } @else {
                {{ 'stats.level' | transloco: { level: rank.level } }}
              }
            </span>
            <span class="rank-pill-number" [class.bumped]="bumped()" aria-hidden="true">{{ rank.level }}</span>
            <span class="rank-pill-left">
              @let left = divisionLeft();
              @if (held()) {
                {{ 'stats.held' | transloco }}
              } @else if (nextDivision(); as next) {
                {{ 'stats.toDivision' | transloco: { points: amount(left), next: next.numeral || (('rank.' + next.tier) | transloco) } }}
              } @else {
                {{ (left === 1 ? 'stats.leftOne' : 'stats.left') | transloco: { points: amount(left) } }}
              }
            </span>
          </span>
          <span class="rank-pill-gauge" aria-hidden="true"><span></span></span>
        </span>
      }
      <span class="rank-pill-shine" aria-hidden="true"><span></span></span>
    </span>
  `,
})
export class RankPillComponent {
  readonly ladder = input<'culture' | 'specialty'>('culture');
  readonly rank = input.required<Rank>();
  readonly points = input.required<number>();
  /** The field of a specialty, named before the level. */
  readonly field = input<string | null>(null);
  readonly emblemSize = input(30);
  /** Whether the points earned show as a "+N" rising beside the pill: in the header only. */
  readonly showGains = input(false);

  private readonly language = inject(LanguageService);
  protected readonly shown = signal<Rank | null>(null);
  protected readonly shownPoints = signal(0);
  protected readonly gains = signal<{ id: number; text: string }[]>([]);
  private lastPoints: number | null = null;
  private nextGain = 0;
  protected readonly crossed = signal(false);
  protected readonly instant = signal(false);
  protected readonly bumped = signal(false);
  protected readonly former = signal<number | null>(null);
  protected readonly assembling = signal(false);
  /** Counts the emblems shown, so that a new one plays its arrival. */
  protected readonly turns = signal(0);
  private timers: ReturnType<typeof setTimeout>[] = [];

  /** Where the level shown started, in points. */
  private readonly levelStart = signal(0);

  protected readonly frame = computed(() => pillFrame(this.ladder(), this.shown()?.tier ?? this.rank().tier));
  protected readonly held = computed(() => this.ladder() === 'culture' && isHeld(this.shown() ?? this.rank()));
  protected readonly gauge = computed(() => {
    const rank = this.shown();
    return rank ? levelGauge(this.levelStart(), rank.levelSize, this.shownPoints()) : { share: 0, left: 0 };
  });
  /** The ring around the emblem, round: as wide as the emblem is tall, and a little room. */
  protected readonly ringSize = computed(() => Math.round(this.emblemSize() * (this.ladder() === 'culture' ? 1.25 : 1.3)) + 8);
  /** The points left before the next division, whole. */
  protected readonly divisionLeft = computed(() => {
    const rank = this.shown();
    return rank ? Math.max(0, Math.ceil(rank.nextAt - this.shownPoints())) : 0;
  });
  /**
   * The division the gauge leads to, on the culture: the numeral above in the same tier, or the
   * next tier from division I. None on a specialty, whose divisions are not shown, nor in the top
   * tier, which has none.
   */
  protected readonly nextDivision = computed(() => {
    const rank = this.shown();
    if (!rank || this.ladder() !== 'culture' || rank.division === 0) {
      return null;
    }
    return rank.division > 1
      ? { numeral: roman(rank.division - 1), tier: rank.tier }
      : { numeral: '', tier: CULTURE_TIERS[CULTURE_TIERS.indexOf(rank.tier) + 1] };
  });
  protected readonly style = computed(() => {
    const rank = this.shown();
    const held = this.held();
    return {
      ...this.frame().vars,
      '--share': String(held ? 1 : rank ? divisionProgress(rank, this.shownPoints()) : 0),
      '--level': String(held ? 1 : this.gauge().share),
    };
  });

  constructor() {
    effect(() => {
      const rank = this.rank();
      const points = this.points();
      untracked(() => {
        this.gain(points);
        this.arrive(rank, points);
      });
    });
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearTimeout));
  }

  protected amount(value: number): string {
    return formatPoints(Math.ceil(value), this.language.current());
  }

  protected drop(id: number): void {
    this.gains.update((gains) => gains.filter((gain) => gain.id !== id));
  }

  private gain(points: number): void {
    const earned = this.lastPoints === null ? 0 : points - this.lastPoints;
    this.lastPoints = points;
    if (this.showGains() && earned > 0) {
      const text = formatPoints(earned, this.language.current());
      this.gains.update((gains) => [...gains, { id: this.nextGain++, text }]);
    }
  }

  private arrive(rank: Rank, points: number): void {
    const before = this.shown();
    this.timers.forEach(clearTimeout);
    this.timers = [];
    const order = this.order(rank);
    if (!before || order < this.order(before) || (order === this.order(before) && rank.level <= before.level)) {
      this.show(rank, points);
      return;
    }
    // A new level: the gauge fills, then starts again; a new division also shines across the frame.
    const division = order > this.order(before);
    this.shownPoints.set(this.levelStart() + before.levelSize);
    if (division) {
      this.later(FILLED, () => this.crossed.set(true));
    }
    this.later(division ? TURNED : NEXT_LEVEL, () => {
      this.instant.set(true);
      if (division) {
        this.former.set(before.tier === rank.tier ? before.division : null);
        this.assembling.set(before.tier !== rank.tier);
        this.turns.update((turn) => turn + 1);
      }
      this.shown.set(rank);
      this.levelStart.set(points - rank.intoLevel);
      this.shownPoints.set(points - rank.intoLevel);
      this.bump();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.instant.set(false);
        this.shownPoints.set(points);
      }));
      if (division) {
        this.later(900, () => this.crossed.set(false));
        this.later(3600, () => {
          this.former.set(null);
          this.assembling.set(false);
        });
      }
    });
  }

  private show(rank: Rank, points: number): void {
    this.shown.set(rank);
    this.levelStart.set(points - rank.intoLevel);
    this.shownPoints.set(points);
  }

  private bump(): void {
    this.bumped.set(false);
    requestAnimationFrame(() => this.bumped.set(true));
    this.later(600, () => this.bumped.set(false));
  }

  private order(rank: Rank): number {
    return ladderOrder(this.ladder() === 'culture' ? CULTURE_TIERS : SPECIALTY_TIERS, rank);
  }

  private later(delay: number, action: () => void): void {
    this.timers.push(setTimeout(action, delay));
  }
}
