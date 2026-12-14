import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { storedValue, storeValue } from '../core/local-preferences';
import { ServerSettingsService } from '../core/server-settings.service';
import { AssistantService } from '../core/assistant.service';
import { StatsService } from '../core/stats.service';
import { RichTextComponent } from '../shared/rich-text.component';
import { chapterColor } from '../shared/chapter-color';
import { LoadingComponent } from '../shared/loading.component';
import { subjectColor } from '../shared/subject-color';
import { formatPoints } from '../shared/ranks';
import { BlockListComponent } from './blocks/block-list.component';
import { clock } from './blocks/video-block.component';
import { LanguageService } from '../core/language.service';
import { authorshipLine } from './credits';
import { PanelWidth } from './panel-width';
import { LearnFacade } from './learn.facade';
import { TrackLanguagesComponent } from './track-languages.component';
import { SessionPathComponent } from './session-path.component';
import { BlockView, Prerequisite, SessionPart } from '../core/api';
import { SessionScreen, sessionPlan } from './session-screens';
import { shownMinutes, stepMinutes } from './step-time';
import { FirstAnswer, SessionRun } from './session-run';
import { StarsComponent } from './stars.component';
import { MAX_STARS, StarTone, averageStars, blockStarTone, starSummary } from './stars';
import { SidePanelComponent } from './side-panel.component';
import { PinnedLandmarks } from './landmarks';
import { MarkdownRenderer } from '../shared/markdown-renderer';
import { sessionDocuments } from './session-documents';
import { typingIn } from './arrow-keys';
import { Zone, zoneMove, zoneOf } from './zones';
import { ScreenPanDirective } from './screen-pan.directive';
import { NgTemplateOutlet } from '@angular/common';
import { PresentationService } from '../core/presentation.service';
import { displayFormulas, sharedFormulas } from './shared-formulas';
import { canvasPieces, cardWidth, flowArrows, rowTops, zigzagRows, zigzagStarts } from './step-canvas';
import { SelectionPillsDirective } from '../shared/selection-pills.directive';

/**
 * The session player: one screen at a time (the goal, then each explanation, example and
 * question, then the end), an explanation drawn as a canvas if the learner chooses so in the
 * settings; the plan of the session beside it, and the video or document opened. A
 * display formula that comes back on other steps links to them.
 * The screen is kept in the address, and in this browser for the next visit. A lesson ends when
 * the learner says so; a review or a mock exam is timed.
 */
@Component({
  selector: 'app-session-page',
  imports: [LoadingComponent, IconComponent, RichTextComponent, RouterLink, TranslocoPipe, BlockListComponent, SessionPathComponent, SidePanelComponent, StarsComponent, TrackLanguagesComponent, SelectionPillsDirective, ScreenPanDirective, NgTemplateOutlet],
  providers: [SessionRun],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'player subject-scope',
    '[class.with-panel]': 'learn.panel() !== null',
    '[class.outline-open]': 'outlineOpen()',
    '[class.trail-folded]': 'trailFolded()',
    '[class.code-plain]': 'opened()?.codeColors === false',
    '(document:keydown)': 'onKey($event)',
    '(document:keyup)': 'onKeyUp($event)',
    '(window:blur)': 'altGraphHeld = false',
    '(document:focusin)': 'follow($event.target)',
    '(document:pointerdown)': 'follow($event.target)',
    '[class.zone-step]': "learn.panel() !== null && learn.zone() === 'step'",
    '[class.zone-panel]': "learn.panel() !== null && learn.zone() === 'panel'",
    '[style.--subject]': 'color()',
    '[style.--panel-width]': 'panelWidth.css()',
    '[class.panel-resizing]': 'panelWidth.dragging()',
  },
  template: `
    @if (opened(); as current) {
      <app-session-path
        [session]="current"
        [plan]="plan()"
        [current]="index()"
        [reachable]="gate()"
        [attr.lang]="learn.course()?.lang"
        (go)="goTo($event); outlineOpen.set(false)"
        (fold)="foldTrail()"
      />
      @if (outlineOpen()) {
        <button type="button" class="outline-backdrop" [attr.aria-label]="'panel.close' | transloco" (click)="outlineOpen.set(false)"></button>
      }

      <div class="screen-bar">
        <!-- Above the Trail and the step: the way back stays when the Trail is folded or a drawer. -->
        @if (opened(); as current) {
          <a class="screen-back" data-key="track" [routerLink]="['/subjects', current.subject]" [queryParams]="{ chapter: current.chapterId }"
             [title]="'session.backToTrack' | transloco: { name: learn.course()?.name }"><app-icon name="arrow-left" /> <span>{{ learn.course()?.name }}</span></a>
        }
        <button type="button" class="quiet outline-toggle" data-key="none" [attr.aria-expanded]="outlineOpen()" (click)="showTrail()"><app-icon name="menu" /> {{ 'session.plan' | transloco }}</button>
        <span class="screen-where"><app-rich-text [text]="where()" /></span>
        @if (run.replay()) {
          <span class="replay-tag" [title]="'replay.note' | transloco"><app-icon name="replay" /> {{ 'replay.tag' | transloco }}</span>
        }
        @if (timed() && run.started()) {
          <span class="timer" [class.over]="run.timeIsUp()" role="timer"><app-icon name="timer" /> {{ remaining() }}</span>
        }
        @if (opened(); as current) {
          <app-track-languages [languages]="current.languages" [current]="current.lang" [compact]="true" (choose)="switchLanguage($event)" />
        }
        <button type="button" class="documents-toggle aside-toggle" data-key="assistant" [class.active]="learn.panel()?.kind === 'assistant'"
                [attr.aria-pressed]="learn.panel()?.kind === 'assistant'" (click)="toggleAssistant()"
                [attr.aria-label]="'assistant.title' | transloco" [title]="'assistant.title' | transloco">
          <app-icon name="chat" /> <span class="aside-toggle-label">{{ 'assistant.title' | transloco }}</span>
        </button>
        @if (sheet().length > 0) {
          <button type="button" class="documents-toggle" data-key="none" [class.active]="sheetOpen()" [attr.aria-pressed]="sheetOpen()"
                  [attr.aria-expanded]="sheetOpen()" (click)="sheetOpen.set(!sheetOpen())"
                  [attr.aria-label]="'session.sheetButton' | transloco: { count: sheet().length }" [title]="'session.sheetButton' | transloco: { count: sheet().length }">
            <span class="sheet-sign" aria-hidden="true">Σ</span> {{ sheet().length }}
          </button>
        }
        @if (landmarkCount() > 0) {
          <button type="button" class="documents-toggle" data-key="landmarks" [class.active]="learn.panel()?.kind === 'landmarks'"
                  [attr.aria-pressed]="learn.panel()?.kind === 'landmarks'" (click)="toggleLandmarks()"
                [attr.aria-label]="'landmarks.button' | transloco: { count: landmarkCount() }" [title]="'landmarks.button' | transloco: { count: landmarkCount() }">
            <app-icon name="pin" /> {{ landmarkCount() }}
          </button>
        }
        @if (documents().length > 0) {
          <button type="button" class="documents-toggle" data-key="documents" [class.active]="learn.panel()?.kind === 'documents'"
                  [attr.aria-pressed]="learn.panel()?.kind === 'documents'" (click)="toggleDocuments()"
                [attr.aria-label]="'documents.button' | transloco: { count: documents().length }" [title]="'documents.button' | transloco: { count: documents().length }">
            <app-icon name="document" /> {{ documents().length }}
          </button>
        }
        <span class="screen-count">{{ index() + 1 }} / {{ plan().screens.length }}</span>
        <progress [max]="plan().screens.length - 1" [value]="index()"></progress>
      </div>

      <!-- On a wide screen, a grip on the Trail's edge folds it away; folded, it waits at the left edge. -->
      <button type="button" class="trail-grip" [attr.aria-expanded]="!trailFolded()"
              [attr.aria-label]="(trailFolded() ? 'session.unfoldTrail' : 'session.foldTrail') | transloco"
              [title]="(trailFolded() ? 'session.unfoldTrail' : 'session.foldTrail') | transloco"
              (click)="trailFolded() ? showTrail() : foldTrail()"></button>

      <main class="session" tabindex="-1" [class.canvas-mode]="onCanvas()" [attr.lang]="learn.course()?.lang" [appScreenPan]="index()">

        <ng-template #sharedLinks let-at>
          @if (shared().get(at); as links) {
            <aside class="shared-formulas" [attr.aria-label]="'session.sharedTitle' | transloco">
              <h3>{{ 'session.sharedTitle' | transloco }}</h3>
              @for (link of links; track link.formula) {
                <div class="shared-formula">
                  <span class="shared-formula-text"><app-rich-text [text]="'$' + link.formula + '$'" /></span>
                  <span class="shared-formula-also">{{ 'session.sharedAlso' | transloco }}</span>
                  @for (other of link.elsewhere; track other) {
                    <button type="button" class="shared-formula-step" data-key="none" [disabled]="other > gate()"
                            [title]="'session.sharedGo' | transloco: { n: other + 1 }"
                            (click)="$event.stopPropagation(); goTo(other)">{{ other + 1 }}</button>
                  }
                </div>
              }
            </aside>
          }
        </ng-template>

        @for (shown of [screen()]; track index()) {
        <article appSelectionPills [class]="'screen screen-' + shown.kind">
          @switch (shown.kind) {
            @case ('start') {
              <p class="eyebrow">
                <span class="chapter-pill" [style.--tint]="chapterTint()"><span class="map-dot" aria-hidden="true"></span><app-rich-text [text]="current.chapterTitle" /></span>
                <span class="tag" [class]="current.kind">{{ 'kind.' + current.kind | transloco }}</span>
                {{ (timed() ? 'course.timed' : 'course.estimate') | transloco: { minutes: current.duration } }}
              </p>
              <h1><app-rich-text [text]="current.title" /></h1>
              <p class="lead"><app-rich-text [text]="current.goal" /></p>
              @if (current.objectives.length > 0) {
                <div class="objectives">
                  <h2>{{ 'session.objectives' | transloco }}</h2>
                  <ul>
                    @for (objective of current.objectives; track $index) {
                      <li><app-rich-text [text]="objective" /></li>
                    }
                  </ul>
                </div>
              }
              @if (waitingFor().length > 0) {
                <div class="frame waiting-for" [class.locked]="locked()">
                  <h2><app-icon [name]="locked() ? 'lock' : 'arrow-right'" /> {{ (locked() ? 'session.waitingTitle' : 'session.advisedTitle') | transloco }}</h2>
                  <ul>
                    @for (prerequisite of waitingFor(); track prerequisite.subject + prerequisite.session) {
                      <li>
                        <a [routerLink]="['/subjects', prerequisite.subject, 'sessions', prerequisite.session]"><app-rich-text [text]="prerequisite.title" /></a>
                      </li>
                    }
                  </ul>
                  @if (locked()) {
                    <p class="note">{{ 'session.waitingNote' | transloco }}</p>
                  }
                </div>
              }
              @if (timed()) {
                <p class="note">{{ 'timed.intro' | transloco: { minutes: current.duration, questions: roundedQuestionMinutes() } }}</p>
              }
              @if (run.replay()) {
                <p class="frame replay-note"><app-icon name="replay" /> {{ 'replay.note' | transloco }}</p>
              } @else if (finishedBefore()) {
                <div class="replay-offer">
                  <button type="button" data-key="replay" (click)="replay()"><app-icon name="replay" /> {{ 'replay.start' | transloco }}</button>
                  <span>{{ 'replay.offer' | transloco }}</span>
                </div>
              }
              @if (writtenBy(); as line) {
                <p class="written-by">{{ line }}</p>
              }
            }
            @case ('end') {
              <h1>{{ 'session.endTitle' | transloco }}</h1>
              @let starred = starsBilan();
              @if (starred.answered > 0) {
                <section class="bilan-stars" [attr.aria-label]="'session.starsTitle' | transloco">
                  <ul class="bilan-stars-parts">
                    @for (part of starred.parts; track $index) {
                      <li>
                        <span class="bilan-stars-part"><app-rich-text [text]="part.title" /></span>
                        <app-stars [count]="part.count" [tone]="part.tone" [play]="true" [delay]="0.3 + $index * 0.25" [earned]="part.earned" />
                      </li>
                    }
                  </ul>
                  @if (starred.possible > 0) {
                    <div class="bilan-stars-total">
                      <app-stars [count]="starred.average" [play]="true" [delay]="0.3 + starred.parts.length * 0.25" [earned]="starred.earned" decorative />
                      <strong>{{ shownStars() }} / {{ starred.possible }}</strong>
                      <span>{{ 'session.starsTotal' | transloco }}</span>
                    </div>
                  }
                </section>
              }
              <div class="bilan-stats">
                @if (run.pointsEarned() + run.bonus() > 0) {
                  <div class="bilan-stat xp">
                    <strong>+{{ points(run.pointsEarned() + run.bonus()) }}</strong>
                    <span>{{ 'session.pointsEarned' | transloco }}</span>
                  </div>
                }
                @if (run.bonus() > 0) {
                  <div class="bilan-stat right">
                    <strong>+{{ points(run.bonus()) }}</strong>
                    <span>{{ 'session.flawless' | transloco }}</span>
                  </div>
                }
                <div class="bilan-stat right">
                  <strong>{{ run.rightFirstTime() }} / {{ run.answered() }}</strong>
                  <span>{{ 'session.firstTime' | transloco }}</span>
                </div>
                @if (stats.stats(); as current) {
                  <div class="bilan-stat streak">
                    <strong>{{ current.streakDays }}</strong>
                    <span>{{ 'stats.streak' | transloco }}</span>
                  </div>
                }
              </div>
              @let tally = run.tally();
              @if (tally.own.answered + tally.again.answered > 0) {
                <dl class="bilan-tally">
                  @if (tally.own.answered > 0) {
                    <div><dt>{{ 'session.tallyOwn' | transloco }}</dt><dd>{{ tally.own.right }} / {{ tally.own.answered }}</dd><dd class="tally-points">+{{ points(tally.own.points) }}</dd></div>
                  }
                  @if (tally.again.answered > 0) {
                    <div><dt>{{ 'session.tallyAgain' | transloco }}</dt><dd>{{ tally.again.right }} / {{ tally.again.answered }}</dd><dd class="tally-points">+{{ points(tally.again.points) }}</dd></div>
                  }
                  <div class="missed"><dt>{{ 'session.tallyMissed' | transloco }}</dt><dd>{{ tally.missed }}</dd><dd class="tally-points">0</dd></div>
                </dl>
              }
              @if (run.replay()) {
                <p class="verdict correct">{{ 'replay.done' | transloco }}</p>
              } @else if (finishedIn() === null && finishedBefore() && current.kind !== 'exam') {
                <p class="verdict correct">{{ 'session.finishedBefore' | transloco }}</p>
              } @else if (finishedIn() === null) {
                <button type="button" class="primary" (click)="finish()">
                  {{ (current.kind === 'exam' ? 'session.endExam' : 'session.finish') | transloco }}
                </button>
              } @else {
                <p class="verdict correct">{{ 'session.finished' | transloco: { minutes: finishedIn() } }}</p>
              }
              @if (run.replay() || finishedIn() !== null || (finishedBefore() && current.kind !== 'exam')) {
                <div class="replay-offer">
                  <button type="button" data-key="replay" (click)="replay()"><app-icon name="replay" /> {{ (run.replay() ? 'replay.again' : 'replay.start') | transloco }}</button>
                  <span>{{ 'replay.offer' | transloco }}</span>
                </div>
              }
              <nav class="session-nav">
                <a [routerLink]="['/subjects', current.subject]" [queryParams]="{ chapter: current.chapterId }"><app-icon name="arrow-left" /> {{ learn.course()?.name }}</a>
                @if (current.next) {
                  <a class="next" data-key="next" [routerLink]="['/subjects', current.subject, 'sessions', current.next]">{{ 'session.next' | transloco }} <app-icon name="arrow-right" /></a>
                }
              </nav>
            }
            @default {
              @if (timed() && !run.started()) {
                <p class="frame warning">{{ 'timed.notStarted' | transloco }}</p>
              } @else {
                @if (shown.kind === 'explanation') {
                  <p class="step-time"><span class="tag">{{ 'session.readingTime' | transloco: { minutes: readingMinutes(shown.blocks) } }}</span></p>
                }
                @if (onCanvas()) {
                  <!-- The step drawn on a board: one plane, framed, moved by hand and zoomed; each piece a card, arrows in reading order. -->
                  <div class="step-board" (pointerdown)="boardDown($event)" (wheel)="boardWheel($event)">
                    <div class="step-canvas" #plane [style.transform]="boardTransform()">
                      <svg class="canvas-links" aria-hidden="true">
                        <defs>
                          <marker id="canvas-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                            <path d="M0 0 L10 5 L0 10 z" />
                          </marker>
                        </defs>
                        @for (link of canvasLinks(); track link.key) {
                          <path [attr.d]="link.d" marker-end="url(#canvas-arrow)" />
                        }
                      </svg>
                      @for (row of pieceRows(); track $index) {
                        <div class="step-row" [class.reverse]="row.reverse" [style.margin-left.rem]="rowStarts()[$index]" [style.margin-top.rem]="rowY()[$index]">
                          @for (at of row.items; track at) {
                            @let piece = pieces()[at];
                            <div class="canvas-piece" [class.spread]="piece.wide" [attr.data-piece]="at">
                              <span class="canvas-number" aria-hidden="true">{{ at + 1 }}</span>
                              <app-block-list [blocks]="piece.blocks" />
                            </div>
                          }
                        </div>
                      }
                    </div>
                    <p class="board-hint">{{ 'session.boardHint' | transloco }}</p>
                    <div class="board-tools" role="group" [attr.aria-label]="'session.boardZoom' | transloco">
                      <button type="button" data-key="none" (click)="zoomBoard(1 / 1.2)" [attr.aria-label]="'session.zoomOut' | transloco" [title]="'session.zoomOut' | transloco">−</button>
                      <span class="board-zoom">{{ zoomPercent() }} %</span>
                      <button type="button" data-key="none" (click)="zoomBoard(1.2)" [attr.aria-label]="'session.zoomIn' | transloco" [title]="'session.zoomIn' | transloco">+</button>
                      <button type="button" data-key="none" (click)="fitBoard()">{{ 'session.boardFit' | transloco }}</button>
                      <button type="button" data-key="none" (click)="resetBoard()">{{ 'session.boardReset' | transloco }}</button>
                    </div>
                  </div>
                } @else {
                  <app-block-list [blocks]="shown.blocks" />
                }
                <ng-container *ngTemplateOutlet="sharedLinks; context: { $implicit: index() }" />
              }
            }
          }
        </article>
        }

        <nav class="screen-nav">
          @if (index() > 0) {
            <button type="button" data-key="previous" (click)="goTo(index() - 1)"><app-icon name="arrow-left" /> {{ 'session.previousScreen' | transloco }}</button>
          }
          @if (screen().kind === 'start' && timed() && !run.started()) {
            <button type="button" class="primary" data-key="next" [disabled]="locked()" (click)="run.start(); goTo(1)">{{ 'timed.start' | transloco }} <app-icon name="arrow-right" /></button>
          } @else if (index() < plan().screens.length - 1) {
            @if (index() >= gate()) {
              <span class="gate-note">{{ (locked() ? 'session.prerequisitesFirst' : 'session.answerFirst') | transloco }}</span>
            }
            <button type="button" class="primary" data-key="next" [disabled]="index() >= gate()" (click)="goTo(index() + 1)">
              {{ (screen().kind === 'start' ? 'session.begin' : 'session.nextScreen') | transloco }} <app-icon name="arrow-right" />
            </button>
          }
        </nav>
      </main>

      @if (sheetOpen()) {
        <!-- The sheet of the session: every display formula, in the order the session shows them, with its steps. -->
        <aside class="session-sheet" role="dialog" [attr.aria-label]="'session.sheetTitle' | transloco" (keydown.escape)="sheetOpen.set(false)">
          <div class="session-sheet-head">
            <h2>{{ 'session.sheetTitle' | transloco }}</h2>
            <button type="button" class="quiet" [attr.aria-label]="'panel.close' | transloco" (click)="sheetOpen.set(false)"><app-icon name="close" /></button>
          </div>
          <ol class="session-sheet-list">
            @for (entry of sheet(); track entry.formula) {
              <li [class.here]="entry.screens.includes(index())">
                <div class="session-sheet-formula"><app-rich-text [text]="entry.tex" /></div>
                <div class="session-sheet-steps">
                  <span>{{ 'session.sheetSteps' | transloco }}</span>
                  @for (at of entry.screens; track at) {
                    <button type="button" class="shared-formula-step" [class.current]="at === index()" [disabled]="at > gate()"
                            [title]="'session.sharedGo' | transloco: { n: at + 1 }" (click)="goTo(at)">{{ at + 1 }}</button>
                  }
                </div>
              </li>
            }
          </ol>
        </aside>
      }

      @if (learn.panel()) {
        <app-side-panel animate.leave="leaving" [documents]="documents()" [screen]="index()" />
      }
    } @else if (learn.unreachable()) {
      <main class="session"><p class="frame warning">{{ 'app.unreachable' | transloco }}</p></main>
    } @else {
      <main class="session"><app-loading /></main>
    }
  `,
})
export class SessionPageComponent {
  readonly subject = input.required<string>();
  readonly session = input.required<string>();
  /** The screen shown, from 1, kept in the address. */
  readonly screenParam = input<string | undefined>(undefined, { alias: 'screen' });
  /** A finished session played again (« Partie + »), kept in the address. */
  readonly replayParam = input<string | undefined>(undefined, { alias: 'replay' });
  private readonly replaying = computed(() => this.replayParam() === '1');

  protected readonly learn = inject(LearnFacade);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  protected readonly run = inject(SessionRun);
  private readonly router = inject(Router);
  private readonly settings = inject(ServerSettingsService);
  protected readonly stats = inject(StatsService);
  private readonly markdown = inject(MarkdownRenderer);
  private readonly pinned = inject(PinnedLandmarks);
  private readonly aside = inject(AssistantService);

  protected readonly finishedIn = signal<number | null>(null);
  protected readonly outlineOpen = signal(false);
  /** On a wide screen, the Trail put away by the learner, so that the text takes its room; kept in this browser. */
  protected readonly panelWidth = inject(PanelWidth);
  protected readonly trailFolded = signal(storedValue('trail', ['shown', 'folded'], 'shown') === 'folded');
  protected readonly opened = computed(() => {
    const session = this.learn.session();
    return session && session.subject === this.subject() && session.id === this.session() ? session : null;
  });
  protected readonly plan = computed(() => sessionPlan(this.opened()?.parts ?? []));
  protected readonly index = computed(() => {
    const wanted = Number(this.screenParam() ?? 1) - 1;
    return Number.isInteger(wanted) ? Math.min(Math.max(wanted, 0), this.gate()) : 0;
  });
  protected readonly screen = computed<SessionScreen>(() => this.plan().screens[this.index()]);

  private readonly presentation = inject(PresentationService);
  /**
   * The step drawn as a canvas, when the learner chose so: its explanation cut into pieces, each
   * a card, joined by arrows in reading order. Questions, the first and last screens and a timed
   * session stay as they are.
   */
  protected readonly onCanvas = computed(() => this.presentation.session() === 'canvas' && !this.timed()
    && (this.screen().kind === 'explanation' || this.screen().kind === 'example'));
  protected readonly pieces = computed(() => (this.onCanvas() ? canvasPieces(this.screen().blocks) : []));
  /** The display formulas that come back on other steps, per step, to jump there and compare. */
  protected readonly shared = computed(() => sharedFormulas(this.plan().screens));
  /** The sheet of the session: each display formula once, in the order of the steps, with the steps that show it. */
  protected readonly sheet = computed(() => {
    const found = new Map<string, { formula: string; tex: string; screens: number[] }>();
    this.plan().screens.forEach((screen, at) => {
      for (const formula of screen.blocks.flatMap(displayFormulas)) {
        const key = formula.replace(/\s+/gu, '');
        const entry = found.get(key) ?? { formula, tex: `$\\displaystyle ${formula.replace(/\s+/gu, ' ')}$`, screens: [] as number[] };
        if (!entry.screens.includes(at)) {
          entry.screens.push(at);
        }
        found.set(key, entry);
      }
    });
    return [...found.values()];
  });
  protected readonly sheetOpen = signal(false);
  /** Where the board's plane is, and how large: moved by hand, zoomed by the buttons or Ctrl and the wheel. */
  protected readonly board = signal({ x: 32, y: 32, zoom: 1 });
  protected readonly boardTransform = computed(() => `translate(${this.board().x}px, ${this.board().y}px) scale(${this.board().zoom})`);
  protected readonly zoomPercent = computed(() => Math.round(this.board().zoom * 100));
  /** A new step opens on its whole content, centred, so nothing starts cut off. */
  private readonly resetOnStep = effect(() => {
    this.index();
    untracked(() => this.resetBoard());
  });

  /** The measured widths and heights of the cards, in rem: the final layout uses what the cards really occupy. */
  protected readonly cardWidths = signal<number[]>([]);
  protected readonly cardHeights = signal<number[]>([]);
  /** Rows of zigzag: the estimated widths only hold until the cards have been measured. */
  protected readonly pieceRows = computed(() => zigzagRows(this.pieces().map((piece, at) => (piece.wide ? null : this.cardWidths()[at] || this.pieceWidth(piece.blocks))), 146, 4));
  /** Where each row starts, from the measured width of the cards of the row above (the estimates only last until they are measured). */
  protected readonly rowStarts = computed(() => {
    const widths = this.cardWidths();
    return zigzagStarts(this.pieceRows(), this.pieceRows().map((row) => {
      const pieces = row.items.map((at) => this.pieces()[at]);
      if (pieces.some((piece) => piece.wide)) {
        return null;
      }
      return pieces.reduce((sum, piece, index) => sum + (widths[row.items[index]] || this.pieceWidth(piece.blocks)), 0) + 4 * (pieces.length - 1);
    }));
  });
  /** A row's top comes from the tallest measured card before it. */
  protected readonly rowY = computed(() => rowTops(this.pieceRows(), this.cardHeights(), 4));
  protected pieceWidth(blocks: BlockView[]): number {
    return cardWidth(blocks, 20, 44);
  }

  protected resetBoard(): void {
    this.board.set({ x: 32, y: 32, zoom: 1 });
  }

  /** The whole step in view and in the middle of the board: the plane shrunk to the board, never enlarged. */
  protected fitBoard(): void {
    const plane = this.plane()?.nativeElement;
    const view = plane?.parentElement;
    if (!plane || !view) {
      return;
    }
    // What the cards cover, in the plane's own size: the plane is wider than its rows.
    const { zoom: current } = this.board();
    const origin = plane.getBoundingClientRect();
    let width = 0;
    let height = 0;
    for (const card of Array.from(plane.querySelectorAll<HTMLElement>('.canvas-piece'))) {
      const box = card.getBoundingClientRect();
      width = Math.max(width, (box.right - origin.left) / current);
      height = Math.max(height, (box.bottom - origin.top) / current);
    }
    if (width === 0 || height === 0) {
      return;
    }
    const zoom = Math.max(0.15, Math.min(1, (view.clientWidth - 48) / width, (view.clientHeight - 48) / height));
    this.board.set({ x: (view.clientWidth - width * zoom) / 2, y: (view.clientHeight - height * zoom) / 2, zoom });
  }

  protected zoomBoard(by: number, around?: { x: number; y: number }): void {
    const view = this.plane()?.nativeElement.parentElement;
    const { x, y, zoom } = this.board();
    const next = Math.max(0.2, Math.min(2.5, zoom * by));
    const box = view?.getBoundingClientRect();
    const px = around && box ? around.x - box.left : (view?.clientWidth ?? 0) / 2;
    const py = around && box ? around.y - box.top : (view?.clientHeight ?? 0) / 2;
    // The point under the pointer (or the middle of the board) stays where it is.
    this.board.set({ x: px - ((px - x) * next) / zoom, y: py - ((py - y) * next) / zoom, zoom: next });
  }

  /** The wheel zooms around the pointer: the hand that drags already moves the plane. */
  protected boardWheel(event: WheelEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    const delta = (event.deltaY || event.deltaX) * unit;
    if (delta !== 0) {
      this.zoomBoard(Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0015)), { x: event.clientX, y: event.clientY });
    }
  }

  /** A hand anywhere on the board moves the plane, but on a field, a button or a link; a click that does not move stays a click. */
  protected boardDown(event: PointerEvent): void {
    if (event.button !== 0 || (event.target as HTMLElement).closest('input, textarea, select, button, a, [contenteditable], .board-tools')) {
      return;
    }
    const start = { x: event.clientX, y: event.clientY };
    let last = start;
    let moving = false;
    const follow = (next: PointerEvent) => {
      if (!moving && Math.hypot(next.clientX - start.x, next.clientY - start.y) < 6) {
        return;
      }
      if (!moving) {
        moving = true;
        document.documentElement.classList.add('panning');
        getSelection()?.removeAllRanges();
      }
      const dx = next.clientX - last.x;
      const dy = next.clientY - last.y;
      last = { x: next.clientX, y: next.clientY };
      this.board.update((board) => ({ ...board, x: board.x + dx, y: board.y + dy }));
    };
    const stop = () => {
      removeEventListener('pointermove', follow);
      removeEventListener('pointerup', stop);
      removeEventListener('pointercancel', stop);
      document.documentElement.classList.remove('panning');
    };
    addEventListener('pointermove', follow);
    addEventListener('pointerup', stop);
    addEventListener('pointercancel', stop);
  }

  /** The arrows of the canvas, from each piece to the next. */
  protected readonly canvasLinks = signal<{ key: string; d: string }[]>([]);
  private readonly plane = viewChild<ElementRef<HTMLElement>>('plane');
  /** Drawn again whenever the plane changes size: a formula drawn, a window resized. The first time it gets a size, fit the whole step in view. */
  private readonly watchPlane = effect((onCleanup) => {
    const plane = this.plane()?.nativeElement;
    this.pieces();
    const index = this.index();
    if (!plane) {
      this.canvasLinks.set([]);
      this.cardWidths.set([]);
      this.cardHeights.set([]);
      return;
    }
    let fittedFor = -1;
    const read = () => {
      const zoom = untracked(() => this.board().zoom);
      this.canvasLinks.set(flowArrows(plane, zoom));
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const count = this.pieces().length;
      const widths = new Array<number>(count).fill(0);
      const heights = new Array<number>(count).fill(4);
      for (const card of Array.from(plane.querySelectorAll<HTMLElement>('.canvas-piece'))) {
        const at = Number(card.dataset['piece']);
        if (Number.isInteger(at) && at < count) {
          const rect = card.getBoundingClientRect();
          widths[at] = rect.width / zoom / rem;
          heights[at] = rect.height / zoom / rem;
        }
      }
      this.cardWidths.set(widths);
      this.cardHeights.set(heights);
      if (fittedFor !== index && plane.querySelector('.canvas-piece')) {
        fittedFor = index;
        requestAnimationFrame(() => this.fitBoard());
      }
    };
    const observer = new ResizeObserver(read);
    observer.observe(plane);
    for (const card of Array.from(plane.querySelectorAll<HTMLElement>('.canvas-piece'))) {
      observer.observe(card);
    }
    plane.ownerDocument.fonts?.ready.then(read).catch(() => undefined);
    read();
    onCleanup(() => observer.disconnect());
  });
  /** Zoom changes the numbers the same boxes give, so redraw from the boxes already measured. */
  private readonly redrawLinks = effect(() => {
    const zoom = this.board().zoom;
    const plane = this.plane()?.nativeElement;
    if (plane) {
      this.canvasLinks.set(flowArrows(plane, zoom));
    }
  });
  /** Everything the session cites, in the list the Documents button opens beside the text. */
  /** The landmarks of the track this session uses, and those the learner pinned in the track. */
  protected readonly landmarkCount = computed(() => (this.opened()?.landmarks.length ?? 0) + this.pinned.pinned().length);
  protected readonly documents = computed(() => sessionDocuments(this.plan(), this.opened()?.sources ?? [], {
    references: (markdown) => this.markdown.references(markdown),
    sourcePath: (file) => this.learn.sourcePath(file),
  }));
  protected readonly where = computed(() => {
    const screen = this.screen();
    const part = this.plan().parts[screen.part]?.part;
    return part?.kind === 'notion' ? (part.title ?? '') : (this.opened()?.title ?? '');
  });
  protected readonly timed = computed(() => this.opened()?.kind !== 'lesson');
  /** Who wrote the session, shown on its first step: how it was made is never hidden. */
  protected readonly writtenBy = computed(() => {
    const opened = this.opened();
    const language = this.language.current();
    return opened ? authorshipLine(opened.writtenBy, (key, values) => this.transloco.translate(key, values, language), language) : '';
  });
  protected readonly color = computed(() => subjectColor(this.subject(), this.learn.subjectIds()));
  /** The colour of the chapter of this session, the one it wears on the map of the track. */
  protected readonly chapterTint = computed(() => {
    const chapters = this.learn.course()?.chapters ?? [];
    return chapterColor(chapters.findIndex((chapter) => chapter.sessions.some((entry) => entry.id === this.session())));
  });
  /**
   * What this session waits for, from its track: the chapters its chapter waits for, each linked
   * to the session of it to go on with, then its own prerequisites not finished yet.
   */
  protected readonly waitingFor = computed<Prerequisite[]>(() => {
    const course = this.learn.course();
    const chapter = course?.chapters.find((found) => found.sessions.some((entry) => entry.id === this.session()));
    const entry = chapter?.sessions.find((found) => found.id === this.session());
    if (!course || !chapter || !entry || entry.finished) {
      return [];
    }
    const chapters = chapter.waitingFor
      .filter((wait) => wait.next !== null)
      .map((wait) => ({ subject: course.id, session: wait.next!, title: wait.title }));
    return [...chapters, ...entry.waitingFor];
  });
  /**
   * The stars of the wrap-up: those of each part (gold when it has questions of its own, else the
   * blue of those asked again), and the total of the session's own questions, out of 3 for each.
   * In a replay, each also says the stars of the first answers to the same questions, so that
   * those above them show dotted.
   */
  protected readonly starsBilan = computed(() => {
    const plan = this.plan();
    const stars = this.run.stars();
    const replay = this.run.replay();
    const first = new Map<string, number>();
    if (replay) {
      for (const screen of plan.screens) {
        const block = this.questionOf(screen);
        if ((block?.type === 'mcq' || block?.type === 'exercise') && stars.has(block.id)) {
          first.set(block.id, block.progress.answeredStars ?? 0);
        }
      }
    }
    const questionsOf = (screens: number[]) => screens.flatMap((index) => {
      const block = this.questionOf(plan.screens[index]);
      return block?.type === 'mcq' || block?.type === 'exercise' ? [{ id: block.id, tone: blockStarTone(block) }] : [];
    });
    const all = plan.parts.flatMap((part) => questionsOf(part.screens));
    const total = starSummary(all, stars);
    const parts = plan.parts.flatMap((part) => {
      const summary = starSummary(questionsOf(part.screens), stars);
      const tone: StarTone | null = summary.gold.length > 0 ? 'gold' : summary.blue.length > 0 ? 'blue' : null;
      const before = starSummary(questionsOf(part.screens), first);
      const earned = replay ? averageStars(tone === 'gold' ? before.gold : before.blue) : null;
      return tone ? [{ title: this.partTitle(part.part), tone, count: averageStars(tone === 'gold' ? summary.gold : summary.blue), earned }] : [];
    });
    const before = starSummary(all, first);
    return {
      stars: total.stars,
      possible: total.possible,
      answered: total.gold.length + total.blue.length,
      average: total.possible > 0 ? Math.round((MAX_STARS * total.stars) / total.possible) : 0,
      earned: replay && total.possible > 0 ? Math.round((MAX_STARS * before.stars) / total.possible) : null,
      parts,
    };
  });
  /** The total of stars as it counts up on the wrap-up. */
  protected readonly shownStars = signal(0);
  private countFrame = 0;

  /** A session finished in an earlier sitting is not finished again; an exam can be sat again. */
  protected readonly finishedBefore = computed(() =>
    this.learn.course()?.chapters.flatMap((chapter) => chapter.sessions).find((entry) => entry.id === this.session())?.finished ?? false);
  /** In guided mode, a session waits for its prerequisites; in free mode, they are advice. */
  protected readonly locked = computed(() => this.waitingFor().length > 0 && !this.settings.freeNavigation());
  /**
   * The last screen the learner may reach: in a lesson, the first question not answered yet in
   * this sitting, since the correction is part of the lesson. Practice exercises, free exercises
   * and timed sessions never hold the learner, nor does free_navigation in config.yaml. A session
   * waiting for its prerequisites, in guided mode, stays on its first screen.
   */
  protected readonly gate = computed(() => {
    const screens = this.plan().screens;
    if (this.locked()) {
      return 0;
    }
    if (this.opened()?.kind !== 'lesson' || this.settings.freeNavigation()) {
      return screens.length - 1;
    }
    const verdicts = this.run.verdicts();
    const blocking = screens.findIndex((screen) => holds(screen, this.plan().parts[screen.part]?.part.kind, this.exerciseType(screen))
      && !verdicts.has(screen.question!.id) && (this.run.replay() || !this.answeredBefore(screen)));
    return blocking < 0 ? screens.length - 1 : blocking;
  });
  protected readonly roundedQuestionMinutes = computed(() => Math.round(this.opened()?.questionMinutes ?? 0));
  /** The time an explanation takes to read, shown above it, so that the learner can plan the step. */
  protected readingMinutes(blocks: BlockView[]): number {
    return shownMinutes(stepMinutes(blocks));
  }
  protected readonly remaining = computed(() => clock(this.run.remainingSeconds() ?? 0));

  constructor() {
    this.learn.knowSubjects();
    effect(() => {
      // The landmarks of the track open beside the steps, on a screen wide enough for both, unless
      // the learner closed them in this track.
      const opened = this.opened();
      if (!opened) {
        return;
      }
      untracked(() => {
        this.pinned.open(opened.subject);
        if (this.landmarkCount() > 0 && !this.learn.landmarksClosed() && this.learn.panel() === null && window.matchMedia('(min-width: 1101px)').matches) {
          this.learn.panel.set({ kind: 'landmarks' });
        }
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.aside.forget();
      this.stats.studying.set(false);
      cancelAnimationFrame(this.countFrame);
    });
    effect(() => {
      const shown = this.screen()?.kind === 'end';
      const target = this.starsBilan().stars;
      untracked(() => this.countStars(shown ? target : 0));
    });
    effect(() => {
      const subject = this.subject();
      const session = this.session();
      const replay = this.replaying();
      untracked(() => {
        this.aside.begin(subject, session);
        this.finishedIn.set(null);
        this.stats.studying.set(true);
        void this.learn.openSession(subject, session).then(
          () => {
            const opened = this.learn.session();
            if (opened) {
              this.run.begin(opened.kind, opened.duration, opened.subject, opened.id, this.answeredHere(), replay && this.finishedBefore());
              this.resumeStoredScreen(opened.kind === 'lesson' && !this.run.replay());
            }
          },
          () => undefined,
        );
      });
    });
    effect(() => {
      const wanted = Number(this.screenParam() ?? 1) - 1;
      if (this.opened() && wanted > this.index()) {
        untracked(() => this.goTo(this.index()));
      }
    });
    effect(() => {
      const index = this.index();
      const session = this.opened();
      if (session) {
        untracked(() => this.run.see(index));
        if (!untracked(() => this.run.replay())) {
          storeValue(positionKey(session.subject, session.id), String(index + 1));
        }
      }
    });
  }

  /**
   * The same session in another language of its track, at the same place: the same part (by the
   * ID of its notion, else by its rank), at the same step of it when it has as many.
   */
  protected async switchLanguage(language: string): Promise<void> {
    const opened = this.opened();
    if (!opened) {
      return;
    }
    const plan = this.plan();
    const screen = this.screen();
    const part = plan.parts[screen.part];
    const offset = part ? part.screens.indexOf(this.index()) : 0;
    this.learn.chooseTrackLanguage(opened.subject, language);
    await this.learn.openSession(opened.subject, opened.id);
    this.run.reloadQuestions(this.answeredHere());
    const again = this.plan();
    let target = screen.kind === 'end' ? again.screens.length - 1 : 0;
    const byId = part ? again.parts.findIndex((candidate) => part.part.id !== null
      ? candidate.part.id === part.part.id
      : candidate.part.kind === part.part.kind) : -1;
    // Versions keep their IDs; one that does not still has its parts in the same order.
    const found = byId >= 0 ? byId : (screen.part >= 0 && screen.part < again.parts.length ? screen.part : -1);
    if (found >= 0) {
      const screens = again.parts[found].screens;
      target = screens[Math.min(Math.max(offset, 0), screens.length - 1)];
    }
    this.goTo(Math.min(target, this.gate()));
  }

  /** The button opens the list, even over a document shown; on the list, it closes the panel. */
  /** Opened by the learner, the landmarks open by themselves again in this track. */
  protected toggleLandmarks(): void {
    const open = this.learn.panel()?.kind === 'landmarks';
    this.learn.landmarksClosed.set(open);
    this.learn.panel.set(open ? null : { kind: 'landmarks' });
  }

  /** The Aside takes the panel's place: it opens over the documents or the landmarks, and they over it. */
  protected toggleAssistant(): void {
    this.learn.panel.set(this.learn.panel()?.kind === 'assistant' ? null : { kind: 'assistant' });
  }

  protected toggleDocuments(): void {
    this.learn.panel.set(this.learn.panel()?.kind === 'documents' ? null : { kind: 'documents' });
  }

  /** The Trail button: a drawer over the text on a narrow screen, the column back on a wide one. */
  protected showTrail(): void {
    if (narrowScreen()) {
      this.outlineOpen.update((open) => !open);
    } else {
      this.setTrailFolded(false);
    }
  }

  protected foldTrail(): void {
    if (narrowScreen()) {
      this.outlineOpen.set(false);
    } else {
      this.setTrailFolded(true);
    }
  }

  private setTrailFolded(folded: boolean): void {
    this.trailFolded.set(folded);
    storeValue('trail', folded ? 'folded' : 'shown');
  }

  protected goTo(index: number): void {
    if (index > this.gate()) {
      return;
    }
    void this.router.navigate([], { queryParams: { screen: index + 1 }, queryParamsHandling: 'merge', replaceUrl: true });
    scrollTo({ top: 0 });
  }

  /**
   * Alt + Shift (or AltGr) with H or L, or the arrows, moves the keyboard between the step and the
   * panel, even from the field of the Aside. The right and left arrow keys change screen, while the
   * step has the keyboard and the learner is not typing.
   */
  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'AltGraph' || event.code === 'AltRight') {
      this.altGraphHeld = true;
      return;
    }
    const zone = zoneMove(event, this.altGraphHeld);
    if (zone) {
      event.preventDefault();
      this.moveTo(zone);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || typingIn(event.target) || (this.learn.panel() && this.learn.zone() !== 'step')) {
      return;
    }
    if (event.key === 'ArrowRight' && this.index() < this.gate() && !(this.timed() && !this.run.started())) {
      this.goTo(this.index() + 1);
    } else if (event.key === 'ArrowLeft' && this.index() > 0) {
      this.goTo(this.index() - 1);
    }
  }

  /** AltGr down (the right Alt key, as some systems report it), from its own key until it is let go or the window loses the focus. */
  protected altGraphHeld = false;

  protected onKeyUp(event: KeyboardEvent): void {
    if (event.key === 'AltGraph' || event.code === 'AltRight') {
      this.altGraphHeld = false;
    }
  }

  /**
   * Gives the keyboard to a side. The panel, when none is open, opens the Aside; it puts the cursor
   * in the Aside's field, or the focus on the document. The step takes the focus back from the panel.
   */
  private moveTo(zone: Zone): void {
    if (zone === 'panel' && this.learn.panel() === null) {
      // The Aside puts the cursor in its field by itself once shown.
      this.learn.panel.set({ kind: 'assistant' });
      return;
    }
    this.learn.zone.set(zone);
    const panel = document.querySelector<HTMLElement>('app-side-panel');
    const active = document.activeElement;
    if (zone === 'panel') {
      if (panel && !panel.contains(active)) {
        (panel.querySelector<HTMLElement>('textarea') ?? panel).focus({ preventScroll: true });
      }
    } else {
      if (active instanceof HTMLElement && panel?.contains(active)) {
        active.blur();
      }
      document.querySelector<HTMLElement>('main.session')?.focus({ preventScroll: true });
    }
  }

  /** A click or the focus on one side gives it the keyboard; the bar above the step leaves it where it is. */
  protected follow(target: EventTarget | null): void {
    const zone = zoneOf(target);
    if (zone && this.learn.panel() !== null) {
      this.learn.zone.set(zone);
    }
  }

  /** Plays the session again from its first step, as a « Partie + »: every question afresh, for no points. */
  protected replay(): void {
    const opened = this.opened();
    if (opened) {
      this.run.forgetReplay(opened.subject, opened.id);
    }
    if (opened && this.run.replay()) {
      // Already replaying, the address keeps its replay: the sitting starts again here.
      this.run.begin(opened.kind, opened.duration, opened.subject, opened.id, new Map(), true);
    }
    void this.router.navigate([], { queryParams: { screen: 1, replay: 1 } });
    scrollTo({ top: 0 });
  }

  protected points(points: number): string {
    return formatPoints(points, this.language.current());
  }

  protected async finish(): Promise<void> {
    const seconds = this.run.spentSeconds();
    this.run.end();
    // Set first: the course, refreshed while the session is finished, would already call it finished before.
    this.finishedIn.set(Math.max(1, Math.round(seconds / 60)));
    this.run.earnBonus(await this.learn.finishSession(seconds));
    this.stats.refresh();
    this.stats.studying.set(false);
  }

  /** The total of stars counts up to its value, unless motion is reduced. */
  private countStars(target: number): void {
    cancelAnimationFrame(this.countFrame);
    if (target === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.shownStars.set(target);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / 900);
      this.shownStars.set(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) {
        this.countFrame = requestAnimationFrame(step);
      }
    };
    this.countFrame = requestAnimationFrame(step);
  }

  private partTitle(part: SessionPart): string {
    return part.kind === 'notion' ? (part.title ?? '') : this.transloco.translate(`part.${part.kind}`);
  }

  private exerciseType(screen: SessionScreen): string | undefined {
    const block = this.questionOf(screen);
    return block?.type === 'exercise' ? block.exerciseType : undefined;
  }

  /** The questions of the lesson answered in an earlier sitting, with the verdict and stars of that answer. */
  private answeredHere(): Map<string, FirstAnswer> {
    const answered = new Map<string, FirstAnswer>();
    for (const screen of this.plan().screens) {
      const block = this.questionOf(screen);
      if ((block?.type === 'mcq' || block?.type === 'exercise') && block.progress.answeredHere) {
        answered.set(block.id, { verdict: block.progress.answeredHere, stars: block.progress.answeredStars ?? null });
      }
    }
    return answered;
  }

  /** A question answered in an earlier sitting no longer holds the learner. */
  private answeredBefore(screen: SessionScreen): boolean {
    const block = this.questionOf(screen);
    return block?.type === 'mcq' || block?.type === 'exercise' ? block.progress.attempts > 0 : false;
  }

  private questionOf(screen: SessionScreen): BlockView | undefined {
    return screen.blocks.find((found) => (found.type === 'exercise' || found.type === 'mcq') && found.id === screen.question?.id);
  }

  /** Coming back to a lesson without a screen in the address, the learner finds the screen they left. */
  private resumeStoredScreen(allowed: boolean): void {
    const session = this.opened();
    if (!allowed || !session || this.screenParam()) {
      return;
    }
    const stored = Number(storedValue(positionKey(session.subject, session.id), screenNumbers(this.plan().screens.length), '1'));
    if (stored > 1) {
      this.goTo(stored - 1);
    }
  }
}

/** A question screen holds the learner until answered, unless it is practice or a free exercise. */
function holds(screen: SessionScreen, part: string | undefined, exerciseType: string | undefined): boolean {
  return screen.kind === 'question' && part !== 'practice' && exerciseType !== 'free';
}

function positionKey(subject: string, session: string): string {
  return `screen.${subject}.${session}`;
}

function screenNumbers(count: number): string[] {
  return Array.from({ length: count }, (_, index) => String(index + 1));
}

/** The width under which the Trail is a drawer over the text (as in styles.css). */
function narrowScreen(): boolean {
  return matchMedia('(max-width: 1100px)').matches;
}
