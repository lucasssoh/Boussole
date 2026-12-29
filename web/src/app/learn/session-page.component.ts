import { ChangeDetectionStrategy, Component, DestroyRef, Injector, afterNextRender, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { storedValue, storeValue } from '../core/local-preferences';
import { ServerSettingsService } from '../core/server-settings.service';
import { AssistantService } from '../core/assistant.service';
import { StatsService } from '../core/stats.service';
import { RichTextComponent } from '../shared/rich-text.component';
import { chapterTint } from '../shared/subject-color';
import { LoadingComponent } from '../shared/loading.component';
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
import { Foundation, OutlinePart, foundations, sessionOutline } from './session-outline';
import { HeaderTools } from '../core/header-tools.service';
import { ClockComponent } from '../shared/clock.component';
import { FirstAnswer, SessionRun } from './session-run';
import { StarsComponent } from './stars.component';
import { MAX_STARS, StarTone, blockStarTone, questionStars, starSummary } from './stars';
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
import { sideRows } from './step-canvas';
import { ReadingDirective, readingParts, stepAt } from './reading';
import { SelectionPillsDirective } from '../shared/selection-pills.directive';

/**
 * The session player: one screen at a time (the goal, then each explanation, example and
 * question, then the end), an explanation side by side if the learner chooses so in the
 * settings; the plan of the session beside it, and the video or document opened. A
 * display formula that comes back on other steps links to them. A lesson is one page by default:
 * each step joins it under those before once the learner reaches it, every step by step unrolled,
 * and a finished lesson shows whole; the step being read stays the current one.
 * The screen is kept in the address, and in this browser for the next visit. A lesson ends when
 * the learner says so; a review or a mock exam is timed.
 */
@Component({
  selector: 'app-session-page',
  imports: [LoadingComponent, IconComponent, RichTextComponent, RouterLink, TranslocoPipe, BlockListComponent, SessionPathComponent, SidePanelComponent, StarsComponent, TrackLanguagesComponent, SelectionPillsDirective, ScreenPanDirective, NgTemplateOutlet, ClockComponent, ReadingDirective],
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
    '[style.--subject]': 'color().mark',
    '[style.--subject-fill]': 'color().fill',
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
             [title]="'session.backToTrack' | transloco: { name: learn.course()?.name }" [attr.aria-label]="'session.backToTrack' | transloco: { name: learn.course()?.name }"><app-icon name="arrow-left" /></a>
        }
        <button type="button" class="quiet outline-toggle" data-key="none" [attr.aria-expanded]="outlineOpen() || !trailFolded()" (click)="showTrail()" [attr.aria-label]="'session.plan' | transloco"><app-icon name="menu" /> <span class="nav-label">{{ 'session.plan' | transloco }}</span></button>
        <span class="screen-where">
          <span class="screen-track"><span class="map-dot" aria-hidden="true"></span>{{ learn.course()?.name }}</span>
          <span class="screen-title"><app-rich-text [text]="opened()?.title ?? ''" /></span>
        </span>
        <!-- The time, small and quiet, in the middle of the bar. -->
        <span class="screen-clock"><app-clock /></span>
        @if (run.replay()) {
          <span class="replay-tag" [title]="'replay.note' | transloco"><app-icon name="replay" /> {{ 'replay.tag' | transloco }}</span>
        }
        @if (timed() && run.started()) {
          <span class="timer" [class.over]="run.timeIsUp()" role="timer"><app-icon name="timer" /> {{ remaining() }}</span>
        }
        @if (opened(); as current) {
          <app-track-languages [languages]="current.languages" [current]="current.lang" [compact]="true" (choose)="switchLanguage($event)" />
        }
        @if (canRead()) {
          <button type="button" class="documents-toggle reading-toggle" data-key="none" [class.active]="readingWanted()"
                  [attr.aria-pressed]="readingWanted()" (click)="toggleReading()"
                  [attr.aria-label]="'session.reading' | transloco" [title]="'session.reading' | transloco">
            <app-icon name="reading" /> <span class="aside-toggle-label">{{ 'session.reading' | transloco }}</span>
          </button>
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
        <div class="screen-more">
          <button type="button" class="documents-toggle" aria-haspopup="menu" [attr.aria-expanded]="moreOpen()"
                  [attr.aria-label]="'session.more' | transloco" [title]="'session.more' | transloco" (click)="moreOpen.set(!moreOpen())">
            <app-icon name="more" />
          </button>
          @if (moreOpen()) {
            <button type="button" class="drawer-backdrop" tabindex="-1" [attr.aria-label]="'panel.close' | transloco" (click)="moreOpen.set(false)"></button>
            <div class="screen-menu" role="menu" (keydown.escape)="moreOpen.set(false)">
              <button type="button" role="menuitem" (click)="moreOpen.set(false); tools.openSearch()">
                <app-icon name="search" /> {{ 'search.title' | transloco }} <kbd>/</kbd>
              </button>
              @if (canRead()) {
                <button type="button" role="menuitemcheckbox" class="reading-item" [attr.aria-checked]="readingWanted()" (click)="moreOpen.set(false); toggleReading()">
                  <app-icon [name]="readingWanted() ? 'check' : 'reading'" /> {{ 'session.reading' | transloco }}
                </button>
              }
              <button type="button" role="menuitem" (click)="copyStepId()">
                <app-icon [name]="copied() ? 'check' : 'copy'" /> {{ (copied() ? 'session.copied' : 'session.copyId') | transloco }} <code>{{ stepId() }}</code>
              </button>
              <button type="button" role="menuitem" (click)="moreOpen.set(false); tools.openSettings()">
                <app-icon name="gear" /> {{ 'settings.title' | transloco }}
              </button>
            </div>
          }
        </div>
        <!-- A stroke per step, by part: done, here, still to come; that of an answered question in three, a third per star. -->
        <div class="screen-ribbon" role="img" [attr.aria-label]="'session.stepCount' | transloco: { n: index() + 1, count: plan().screens.length }"
             [title]="'session.stepCount' | transloco: { n: index() + 1, count: plan().screens.length }">
          @for (part of ribbon(); track $index) {
            <span class="screen-ribbon-part" [style.--tint]="part.tint" [style.flex-grow]="part.steps.length">
              @for (step of part.steps; track step.at) {
                @if (step.stars; as stars) {
                  <i [class]="step.state + ' starred ' + stars.tone">
                    @for (third of thirds; track third) {
                      <b [class.on]="third < stars.count"></b>
                    }
                  </i>
                } @else {
                  <i [class]="step.state"></i>
                }
              }
            </span>
          }
        </div>
      </div>

      <!-- On a wide screen, a grip on the edge of the open Trail folds it away; the button of the bar opens it. -->
      @if (!trailFolded()) {
        <button type="button" class="trail-grip" [attr.aria-label]="'session.foldTrail' | transloco" [title]="'session.foldTrail' | transloco" (click)="foldTrail()"></button>
      }

      <main class="session" tabindex="-1" [class.side-mode]="sideBySide()" [attr.lang]="learn.course()?.lang" [appScreenPan]="index()">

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

        @if (reading()) {
          <article appReading appSelectionPills class="screen screen-reading">
            <h1><app-rich-text [text]="current.title" /></h1>
            @if (whole()) {
              <label class="reading-questions">
                <input type="checkbox" [checked]="questionsShown()" (change)="showQuestions(!questionsShown())" />
                {{ 'session.showQuestions' | transloco }}
              </label>
            }
            @for (part of readingParts(); track part.index) {
              <section class="reading-part">
                <h2><app-rich-text [text]="partName(part.index)" /></h2>
                @for (at of part.steps; track at) {
                  <div class="reading-step" [attr.data-at]="at"><app-block-list [blocks]="plan().screens[at].blocks" /></div>
                }
              </section>
            }
            <!-- Under the last step reached: what brings the next one. -->
            <p class="reading-end">
              @if (revealed() + 1 > gate()) {
                <span class="gate-note">{{ 'session.answerFirst' | transloco }}</span>
              }
              <button type="button" class="next" [class.primary]="!waiting()" data-key="next" [disabled]="revealed() + 1 > gate()" (click)="goTo(revealed() + 1)">
                {{ (revealed() + 1 === plan().screens.length - 1 ? 'session.toWrapUp' : waiting() ? 'session.skip' : 'session.nextScreen') | transloco }} <app-icon name="arrow-right" />
              </button>
            </p>
          </article>
        } @else {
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
              @let outline = startOutline();
              <div class="start-columns">
                <div class="start-main">
                  @if (current.objectives.length > 0) {
                    <div class="objectives">
                      <h2>{{ 'session.objectives' | transloco }}</h2>
                      <ol>
                        @for (objective of current.objectives; track $index) {
                          <li><app-rich-text [text]="objective" /></li>
                        }
                      </ol>
                    </div>
                  }
                  @if (builtOn().length > 0) {
                    <div class="frame waiting-for" [class.locked]="locked()">
                      <h2>
                        @if (locked()) {
                          <app-icon name="lock" />
                        }
                        {{ (locked() ? 'session.waitingTitle' : waitingFor().length > 0 ? 'session.advisedTitle' : 'session.builtOn') | transloco }}
                      </h2>
                      <ul class="built-on">
                        @for (prerequisite of builtOn(); track prerequisite.subject + prerequisite.session) {
                          <li [class.finished]="prerequisite.finished">
                            <a [routerLink]="['/subjects', prerequisite.subject, 'sessions', prerequisite.session]"><app-rich-text [text]="prerequisite.title" /></a>
                            <span class="built-on-state">
                              @if (prerequisite.finished) {
                                <app-icon name="check" />
                              }
                              {{ (prerequisite.finished ? 'session.prerequisiteDone' : 'session.prerequisiteToDo') | transloco }}
                            </span>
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
                </div>
                @if (outline.parts.length > 0) {
                  <section class="start-outline" [attr.aria-label]="'session.outline' | transloco">
                    <h2>{{ 'session.outline' | transloco }}</h2>
                    <ol>
                      @for (part of outline.parts; track part.index) {
                        <li [style.--tint]="partTint(part.index)">
                          <span class="start-outline-name"><app-rich-text [text]="partName(part.index)" /></span>
                          <span class="start-outline-what">{{ partContent(part) }}</span>
                          <span class="start-outline-minutes">{{ 'course.estimate' | transloco: { minutes: part.minutes } }}</span>
                        </li>
                      }
                    </ol>
                    <p class="start-outline-total">
                      <span>{{ 'session.outlineTotal' | transloco: { minutes: outline.minutes } }}</span>
                      @if (outline.resumeAt !== null) {
                        <span>{{ 'session.outlineLeft' | transloco: { minutes: outline.minutesLeft } }}</span>
                      }
                    </p>
                  </section>
                }
                @if (writtenBy(); as line) {
                  <details class="written-by">
                    <summary>{{ writtenShort() }}</summary>
                    <p>{{ line }}</p>
                  </details>
                }
              </div>
            }
            @case ('end') {
              <h1>{{ 'session.endTitle' | transloco }}</h1>
              @let starred = starsBilan();
              @if (starred.answered > 0) {
                <section class="bilan-stars" [attr.aria-label]="'session.starsTitle' | transloco">
                  @if (starred.possible > 0) {
                    <div class="bilan-stars-total">
                      <app-stars [count]="starred.average" [play]="true" [delay]="0.15" [earned]="starred.earned" decorative />
                      <strong>{{ shownStars() }} / {{ starred.possible }}</strong>
                      <span>{{ 'session.starsTotal' | transloco }}</span>
                    </div>
                  }
                  <ul class="bilan-stars-parts">
                    @for (part of starred.parts; track $index) {
                      <li>
                        <span class="bilan-stars-part"><app-rich-text [text]="part.title" /></span>
                        <span class="bilan-stars-questions">
                          @for (question of part.questions; track question.id) {
                            <app-stars [count]="question.count" [tone]="question.tone" [play]="true" [delay]="0.3 + $index * 0.2" [earned]="question.earned" />
                          }
                        </span>
                        <span class="bilan-stars-count">{{ part.possible > 0 ? part.stars + ' / ' + part.possible : '' }}</span>
                      </li>
                    }
                  </ul>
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
                <p class="step-head">
                  <span><b><app-rich-text [text]="partName(shown.part)" /></b> · {{ stepPlace(shown) }}</span>
                  @if (shown.kind === 'explanation') {
                    <span class="tag">{{ 'session.readingTime' | transloco: { minutes: readingMinutes(shown.blocks) } }}</span>
                  } @else if (questionMinutes(shown); as minutes) {
                    <span class="tag">{{ 'question.minutes' | transloco: { minutes } }}</span>
                  }
                </p>
                @if (sideBySide()) {
                  <!-- Side by side: each text on the left, what it announces on the right; a step by step or an algorithm across both. -->
                  <div class="side-by-side">
                    <div class="side-grid">
                      @for (row of sideLines(); track $index) {
                        @if (row.wide) {
                          <div class="side-wide"><app-block-list [blocks]="row.text" /></div>
                        } @else {
                          <div class="side-text"><app-block-list [blocks]="row.text" /></div>
                          <div class="side-aside">@if (row.aside.length > 0) {<app-block-list [blocks]="row.aside" />}</div>
                        }
                      }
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
            <button type="button" data-key="previous" (click)="goTo(index() - 1)"><app-icon name="arrow-left" /> <span class="nav-label">{{ 'session.previousScreen' | transloco }}</span></button>
          }
          @if (screen().kind === 'start' && timed() && !run.started()) {
            <button type="button" class="primary" data-key="next" [disabled]="locked()" (click)="run.start(); goTo(1)">{{ 'timed.start' | transloco }} <app-icon name="arrow-right" /></button>
          } @else if (index() < plan().screens.length - 1) {
            @if (index() >= gate()) {
              <span class="gate-note">{{ (locked() ? 'session.prerequisitesFirst' : 'session.answerFirst') | transloco }}</span>
            }
            @let resumeAt = screen().kind === 'start' ? startOutline().resumeAt : null;
            @if (resumeAt !== null && !locked()) {
              <button type="button" class="primary" data-key="next" (click)="goTo(resumeAt)">
                {{ 'session.resumeAt' | transloco: { n: resumeAt + 1 } }} <app-icon name="arrow-right" />
              </button>
            } @else {
              <button type="button" class="next" [class.primary]="!unanswered()" data-key="next" [disabled]="index() >= gate()" (click)="goTo(index() + 1)">
                {{ (screen().kind === 'start' ? 'session.begin' : unanswered() ? 'session.skip' : 'session.nextScreen') | transloco }} <app-icon name="arrow-right" />
              </button>
            }
          }
        </nav>
        }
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
  protected readonly panelWidth = inject(PanelWidth);
  /** On a wide screen, the Trail waits folded: the ribbon says where the learner is. Opened, it stays open in this browser. */
  protected readonly trailFolded = signal(storedValue('trail', ['shown', 'folded'], 'folded') === 'folded');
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

  /** Locked by its prerequisites, or timed, a session has no reading page. */
  protected readonly canRead = computed(() => this.opened()?.kind === 'lesson' && !this.locked());
  private readonly readingChosen = signal(storedValue('sessionView', ['steps', 'reading'], 'reading') === 'reading');
  protected readonly readingWanted = computed(() => this.readingChosen() && this.canRead());
  /** The lesson as one page, rather than one step at a time; its first step and its wrap-up stand alone. */
  protected readonly reading = computed(() => this.readingWanted() && this.screen().kind !== 'start' && this.screen().kind !== 'end');
  /** The farthest step of this sitting: scrolling back up hides nothing. */
  private readonly reached = signal(0);
  /** The whole lesson shows: it is finished, and not being played again. */
  protected readonly whole = computed(() => this.finishedBefore() && !this.run.replay());
  /** The last step on the page: all of them once the lesson is finished, else the farthest reached. */
  protected readonly revealed = computed(() => {
    const screens = this.plan().screens;
    const last = screens.length - 2;
    if (this.whole()) {
      return last;
    }
    const verdicts = this.run.verdicts();
    const answered = screens.flatMap((screen, at) => (screen.question && verdicts.has(screen.question.id) ? [at] : []));
    const seen = this.run.replay() ? [] : [...this.run.seen()];
    return Math.min(last, this.gate(), Math.max(this.index(), this.reached(), ...answered, ...seen));
  });
  /** The last question on the page waits for its answer: going on without it is the quiet button. */
  protected readonly waiting = computed(() => this.unansweredAt(this.revealed()));
  private readonly questionsChosen = signal(storedValue('readingQuestions', ['shown', 'hidden'], 'shown') === 'shown');
  /** The questions leave the page only once the lesson is finished. */
  protected readonly questionsShown = computed(() => !this.whole() || this.questionsChosen());
  protected readonly readingParts = computed(() => readingParts(this.plan(), this.revealed(), this.questionsShown()));
  private readonly injector = inject(Injector);
  /** Runs out once the page has stopped scrolling. */
  private readingPause: ReturnType<typeof setTimeout> | undefined;

  private readonly presentation = inject(PresentationService);
  /**
   * The step side by side, when the learner chose so: each text beside the formula, table or figure
   * it announces, a step by step across the whole width. Questions, the first and last screens and
   * a timed session stay as they are, and so does a step with nothing to put beside its text.
   */
  private readonly sideChosen = computed(() => this.presentation.session() === 'canvas' && !this.timed()
    && (this.screen().kind === 'explanation' || this.screen().kind === 'example'));
  protected readonly sideLines = computed(() => (this.sideChosen() ? sideRows(this.screen().blocks) : []));
  protected readonly sideBySide = computed(() => this.sideLines().some((row) => row.wide || row.aside.length > 0));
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
  /** Everything the session cites, in the list the Documents button opens beside the text. */
  /** The landmarks of the track this session uses, and those the learner pinned in the track. */
  protected readonly landmarkCount = computed(() => (this.opened()?.landmarks.length ?? 0) + this.pinned.pinned().length);
  protected readonly documents = computed(() => sessionDocuments(this.plan(), this.opened()?.sources ?? [], {
    references: (markdown) => this.markdown.references(markdown),
    sourcePath: (file) => this.learn.sourcePath(file),
  }));
  protected readonly timed = computed(() => this.opened()?.kind !== 'lesson');
  /** Who wrote the session, shown on its first step: how it was made is never hidden. */
  protected readonly writtenBy = computed(() => {
    const opened = this.opened();
    const language = this.language.current();
    return opened ? authorshipLine(opened.writtenBy, (key, values) => this.transloco.translate(key, values, language), language) : '';
  });
  /** Who wrote the session in a few words, opened into the whole line: « Écrite le 21/10/2026, relue 2 fois ». */
  protected readonly writtenShort = computed(() => {
    const authors = this.opened()?.writtenBy ?? [];
    const language = this.language.current();
    const date = authors[0]?.date;
    const written = date
      ? this.transloco.translate('session.writtenOn', { date: new Date(date + 'T12:00:00').toLocaleDateString(language) }, language)
      : this.transloco.translate('session.written', {}, language);
    const revisions = authors.filter((author) => author.role === 'revised').length;
    return revisions === 0 ? written
      : written + ', ' + this.transloco.translate(revisions === 1 ? 'session.revisedOnce' : 'session.revisedTimes', { count: revisions }, language);
  });
  /**
   * What the first step announces: each part with what it holds and its minutes, and once
   * questions are answered, the step to go on at, rather than the first one. A question counts as
   * answered here or before; in a replay, only here.
   */
  protected readonly startOutline = computed(() => {
    const verdicts = this.run.verdicts();
    const replay = this.run.replay();
    const gate = this.gate();
    const outline = sessionOutline(this.plan(), (screen) => verdicts.has(screen.question!.id) || (!replay && this.answeredBefore(screen)));
    return outline.resumeAt === null ? outline : { ...outline, resumeAt: Math.min(outline.resumeAt, gate) };
  });
  /** The sessions this one builds on, finished or not, each linked. */
  protected readonly builtOn = computed<Foundation[]>(() => {
    const course = this.learn.course();
    const titleOf = (subject: string, session: string) => course?.id === subject
      ? course.chapters.flatMap((chapter) => chapter.sessions).find((entry) => entry.id === session)?.title
      : undefined;
    return foundations(this.opened()?.prerequisites ?? [], this.waitingFor(), titleOf);
  });
  protected readonly tools = inject(HeaderTools);
  protected readonly moreOpen = signal(false);
  protected readonly copied = signal(false);
  /** The ID to give an agent about this step: that of its question, else that of the session. */
  protected readonly stepId = computed(() => this.screen().question?.id ?? this.session());
  /** A question of a lesson still waits for its answer: Check is the strong button, going on without answering a quiet one. */
  protected readonly unanswered = computed(() => this.unansweredAt(this.index()));
  protected readonly thirds = Array.from({ length: MAX_STARS }, (_, index) => index);
  /** The steps of each part, as the ribbon under the bar shows them: done, here, or still to come, with the stars of those answered. */
  protected readonly ribbon = computed(() => {
    const plan = this.plan();
    const here = this.index();
    const seen = this.run.seen();
    const verdicts = this.run.verdicts();
    const replay = this.run.replay();
    const done = (at: number) => {
      const screen = plan.screens[at];
      return screen.question ? verdicts.has(screen.question.id) || (!replay && this.answeredBefore(screen)) : seen.has(at);
    };
    const given = this.run.stars();
    const starsAt = (at: number): { count: number; tone: StarTone } | null => {
      const block = this.questionOf(plan.screens[at]);
      const tone = block ? blockStarTone(block) : null;
      const count = given.get(plan.screens[at].question?.id ?? '');
      return tone && count !== undefined ? { count, tone } : null;
    };
    return plan.parts.map((part, index) => ({
      tint: this.partTint(index),
      steps: part.screens.map((at) => ({ at, state: at === here ? 'here' : done(at) ? 'done' : 'open', stars: starsAt(at) })),
    }));
  });
  protected readonly color = computed(() => this.learn.colorOf(this.subject()));
  /** The shade of the chapter of this session, the one it wears on the map of the track. */
  protected readonly chapterTint = computed(() => {
    const chapters = this.learn.course()?.chapters ?? [];
    return chapterTint(chapters.findIndex((chapter) => chapter.sessions.some((entry) => entry.id === this.session())));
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
   * The stars of the wrap-up: those of each question, part by part (gold when the part has
   * questions of its own, else the blue of those asked again), and the total of the session's own questions, out of 3 for each.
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
      const questions = questionStars(questionsOf(part.screens), stars, replay ? first : null);
      return questions.length > 0 ? [{ title: this.partTitle(part.part), questions, stars: summary.stars, possible: summary.possible }] : [];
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
    // In a session, the bar of the session is the only one: the header gives way to it.
    document.documentElement.classList.add('in-session');
    inject(DestroyRef).onDestroy(() => document.documentElement.classList.remove('in-session'));
    this.learn.knowSubjects();
    // A plain listener: through the template, each scroll would have Angular check the whole page.
    const onScroll = () => {
      clearTimeout(this.readingPause);
      this.readingPause = setTimeout(() => this.followReading(), 150);
    };
    addEventListener('scroll', onScroll, { passive: true });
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
      clearTimeout(this.readingPause);
      removeEventListener('scroll', onScroll);
    });
    effect(() => {
      // Opened, the page starts at the step the learner was on.
      if (this.reading()) {
        untracked(() => this.scrollToStep(this.index()));
      }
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
        this.reached.set(0);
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
        untracked(() => {
          this.run.see(index);
          this.reached.update((reached) => Math.max(reached, index));
        });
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

  /** The Trail button: a drawer over the text on a narrow screen, a column beside it on a wide one. */
  protected showTrail(): void {
    if (narrowScreen()) {
      this.outlineOpen.update((open) => !open);
    } else {
      this.setTrailFolded(!this.trailFolded());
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

  protected toggleReading(): void {
    const reading = !this.readingChosen();
    this.readingChosen.set(reading);
    storeValue('sessionView', reading ? 'reading' : 'steps');
    if (!reading) {
      scrollTo({ top: 0 });
    }
  }

  protected showQuestions(shown: boolean): void {
    this.questionsChosen.set(shown);
    storeValue('readingQuestions', shown ? 'shown' : 'hidden');
  }

  /**
   * Once the page stops scrolling, the step being read becomes the current one: the ribbon, the
   * Aside and the next visit follow. Never while it moves, which would hold the scroll back.
   */
  private followReading(): void {
    if (!this.reading()) {
      return;
    }
    const steps = Array.from(document.querySelectorAll<HTMLElement>('.reading-step'), (step) =>
      ({ at: Number(step.dataset['at']), top: step.getBoundingClientRect().top }));
    const read = Math.min(stepAt(steps, innerHeight * 0.4) ?? steps[0]?.at ?? this.index(), this.gate());
    if (read !== this.index()) {
      void this.router.navigate([], { queryParams: { screen: read + 1 }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  /** Brings a step of the reading page under the bar, with the title of its part when it opens one. */
  private scrollToStep(index: number): void {
    afterNextRender(() => {
      const step = document.querySelector<HTMLElement>(`.reading-step[data-at="${index}"]`);
      const opens = step?.previousElementSibling?.tagName === 'H2';
      const target = opens ? step?.parentElement : step;
      if (target) {
        target.scrollIntoView({ block: 'start' });
      } else {
        scrollTo({ top: 0 });
      }
    }, { injector: this.injector });
  }

  private unansweredAt(index: number): boolean {
    const screen = this.plan().screens[index];
    return !this.timed() && screen.kind === 'question' && !this.run.verdicts().has(screen.question!.id)
      && (this.run.replay() || !this.answeredBefore(screen));
  }

  protected goTo(index: number): void {
    if (index > this.gate()) {
      return;
    }
    const kind = this.plan().screens[index].kind;
    if (this.reading() && kind !== 'start' && kind !== 'end') {
      if (kind === 'question' && !this.questionsShown()) {
        this.showQuestions(true);
      }
      this.reached.update((reached) => Math.max(reached, index));
      void this.router.navigate([], { queryParams: { screen: index + 1 }, queryParamsHandling: 'merge', replaceUrl: true });
      this.scrollToStep(index);
      return;
    }
    // Back to the top only once there: scrolled before, the page would take its first step for the one being read.
    clearTimeout(this.readingPause);
    void this.router.navigate([], { queryParams: { screen: index + 1 }, queryParamsHandling: 'merge', replaceUrl: true })
      .then(() => scrollTo({ top: 0 }));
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
    if (this.reading() || event.altKey || event.ctrlKey || event.metaKey || typingIn(event.target) || (this.learn.panel() && this.learn.zone() !== 'step')) {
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
    this.reached.set(0);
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
  /** Copies the ID of the step, to tell an agent which one to look at. */
  protected copyStepId(): void {
    void navigator.clipboard?.writeText(this.stepId()).then(() => {
      this.copied.set(true);
      setTimeout(() => {
        this.copied.set(false);
        this.moreOpen.set(false);
      }, 1200);
    });
  }

  /** Where a step stands in its part: « question 3 sur 3 », or « explication » when it is the only one. */
  protected stepPlace(screen: SessionScreen): string {
    const plan = this.plan();
    const same = plan.parts[screen.part]?.screens.filter((at) => plan.screens[at].kind === screen.kind) ?? [];
    const n = same.indexOf(this.index()) + 1;
    return same.length > 1
      ? this.transloco.translate(`session.stepPlace.${screen.kind}`, { n, count: same.length })
      : this.transloco.translate(`session.stepKind.${screen.kind}`);
  }

  /** The time of the question of a step, shown in its head. */
  protected questionMinutes(screen: SessionScreen): number | null {
    const block = this.questionOf(screen);
    return block && 'minutes' in block && block.minutes ? shownMinutes(block.minutes) : null;
  }

  /** The name of a part, as the Trail shows it: the title of a notion, else the kind of part. */
  protected partName(index: number): string {
    const part = this.plan().parts[index].part;
    return part.kind === 'notion' ? (part.title ?? '') : this.transloco.translate(`part.${part.kind}`);
  }

  /** Notions alternate the two shades of the track, as on the Trail; the other parts wear the track. */
  protected partTint(index: number): string {
    const parts = this.plan().parts;
    if (parts[index].part.kind !== 'notion') {
      return 'var(--subject)';
    }
    return chapterTint(parts.slice(0, index).filter((found) => found.part.kind === 'notion').length);
  }

  /** What a part holds, in words: « 1 explication · 1 exemple · 2 questions, 1 faite ». */
  protected partContent(part: OutlinePart): string {
    const say = (key: string, count: number) => this.transloco.translate(`session.${key}${count === 1 ? 'One' : 'Many'}`, { count });
    const pieces = [
      ...(part.explanations > 0 ? [say('explanations', part.explanations)] : []),
      ...(part.examples > 0 ? [say('examples', part.examples)] : []),
      ...(part.questions > 0 ? [say('questions', part.questions)
        + (part.answered > 0 ? ', ' + say('partAnswered', part.answered) : '')] : []),
    ];
    return pieces.join(' · ');
  }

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
