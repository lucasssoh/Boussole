import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { IconComponent } from '../shared/icon.component';
import { CourseSummary, FieldStanding } from '../core/api';
import { RichTextComponent } from '../shared/rich-text.component';
import { LearnFacade } from './learn.facade';
import { LoadingComponent } from '../shared/loading.component';
import { CapFacade } from '../cap/cap.facade';
import { CapTonightComponent } from '../cap/cap-tonight.component';
import { ReviewCardComponent } from '../review/review-card.component';
import { StatsService } from '../core/stats.service';
import { LanguageService } from '../core/language.service';
import { storeValue, storedText } from '../core/local-preferences';
import { divisionProgress, formatPoints, roman } from '../shared/ranks';
import { TrackGroup, groupByDomain, groupByState, lastStudiedLabel } from './track-groups';

/** Built-in tracks whose ID starts so are about Boussole itself. */
const HOW_TO = 'boussole-';
/** How the learner ranges their tracks, kept on this browser. */
const SORT = 'home.sort';

export type TrackSort = 'domain' | 'state';

/**
 * The home page. On top, the session to resume, even while the Heading plans, and the next session
 * of two other tracks, then the questions to review. Then the learner's tracks, one line each (its next session, a ribbon of its
 * chapters, how many sessions are finished, when it was last studied), grouped by domain with the
 * learner's specialty in it, or by progress. Beside them, the Heading. Below, the tracks built into
 * Boussole, on two shelves. The guide is what to resume only while there is no other track.
 */
@Component({
  selector: 'app-subject-list',
  imports: [IconComponent, LoadingComponent, RouterLink, TranslocoPipe, RichTextComponent, CapTonightComponent, ReviewCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page wide home">
      @if (learn.unreachable()) {
        <p class="frame warning">{{ 'app.unreachable' | transloco }}</p>
      }
      <div class="home-grid">
        <div class="home-main">
          @if (resume(); as subject) {
            @if (subject.resume; as next) {
              <section class="resume-card subject-scope" [attr.lang]="subject.lang" [style.--subject]="color(subject.id)" [style.--subject-fill]="fill(subject.id)">
                <div class="resume-text">
                  <p class="eyebrow"><span class="track-dot" aria-hidden="true"></span>{{ subject.name }} · <app-rich-text [text]="next.chapterTitle" /></p>
                  <h1><app-rich-text [text]="next.title" /></h1>
                  <p class="resume-meta">
                    <span class="tag" [class]="next.kind">{{ 'kind.' + next.kind | transloco }}</span>
                    <span>{{ (next.kind === 'lesson' ? 'course.estimate' : 'course.timed') | transloco: { minutes: next.duration } }}@if (next.answered > 0) { · {{ 'home.answered' | transloco: next }}}</span>
                  </p>
                </div>
                <a class="button primary" [routerLink]="['/subjects', subject.id, 'sessions', next.id]">
                  {{ (subject.lastStudied ? 'course.resume' : 'course.start') | transloco }} <app-icon name="arrow-right" />
                </a>
              </section>
            }
          }
          @if (upNext().length > 0) {
            <nav class="up-next" [attr.aria-label]="'home.upNext' | transloco">
              <span class="up-next-label">{{ 'home.upNext' | transloco }}</span>
              @for (subject of upNext(); track subject.id) {
                <a class="up-next-link" [routerLink]="['/subjects', subject.id, 'sessions', subject.resume!.id]" [attr.lang]="subject.lang"
                   [style.--subject]="color(subject.id)">
                  <span class="track-dot" aria-hidden="true"></span>
                  <strong><app-rich-text [text]="subject.resume!.title" /></strong>
                  <span class="up-next-time">{{ 'course.estimate' | transloco: { minutes: subject.resume!.duration } }}</span>
                </a>
              }
            </nav>
          }
          <app-review-card />

          @if (learn.subjects() === null && !learn.unreachable()) {
            <app-loading />
          }
          @if (ownSubjects(); as subjects) {
            <div class="tracks-head">
              <h2>{{ 'home.title' | transloco }}</h2>
              @if (subjects.length > 1) {
                <div class="track-sort" role="group" [attr.aria-label]="'home.sortBy' | transloco">
                  <button type="button" [attr.aria-pressed]="sort() === 'domain'" (click)="sortBy('domain')">{{ 'home.byDomain' | transloco }}</button>
                  <button type="button" [attr.aria-pressed]="sort() === 'state'" (click)="sortBy('state')">{{ 'home.byState' | transloco }}</button>
                </div>
              }
            </div>
            @if (subjects.length === 0) {
              <p class="frame note">{{ 'home.empty' | transloco }}</p>
            }
            @for (group of groups(); track group.key) {
              <section class="track-group">
                <div class="track-group-head">
                  <h3>
                    {{ group.kind === 'domain' ? ('domain.' + group.key | transloco) : ('home.' + group.key | transloco) }}
                    <small>{{ (group.tracks.length === 1 ? 'home.oneTrack' : 'home.tracks') | transloco: { count: group.tracks.length } }}</small>
                  </h3>
                  @if (group.kind === 'domain' && field(group.key); as standing) {
                    <a class="field-rank" routerLink="/profile" [title]="'home.specialty' | transloco">
                      <span class="field-rank-name">{{ 'rank.' + standing.specialty.tier | transloco }} {{ roman(standing.specialty.division) }}</span>
                      {{ 'home.points' | transloco: { points: points(standing.points) } }}
                      <span class="field-rank-bar" aria-hidden="true"><span [style.width.%]="100 * progress(standing)"></span></span>
                    </a>
                  }
                  @if (group.key === 'none') {
                    <p class="track-group-note">{{ 'home.noneHint' | transloco }}</p>
                  }
                </div>
                <ul class="track-rows">
                  @for (subject of group.tracks; track subject.id) {
                    <li>
                      <a class="track-row subject-scope" [routerLink]="['/subjects', subject.id]" [attr.lang]="subject.lang"
                         [style.--subject]="color(subject.id)" [style.--subject-fill]="fill(subject.id)">
                        <span class="track-name"><span class="track-dot" aria-hidden="true"></span><span class="track-title">{{ subject.name }}</span></span>
                        <span class="track-next">
                          @if (subject.resume; as next) {
                            <strong><app-rich-text [text]="next.title" /></strong>
                            <span>{{ 'course.estimate' | transloco: { minutes: next.duration } }}
                              @if (subject.written < subject.planned) {
                                · <span class="track-writing">{{ 'home.written' | transloco: subject }}</span>
                              }
                            </span>
                          } @else if (subject.written === 0) {
                            <strong>{{ 'home.noSession' | transloco }}</strong>
                            <span>{{ 'home.noSessionHint' | transloco }}</span>
                          } @else {
                            <strong>{{ 'course.allDone' | transloco }}</strong>
                          }
                        </span>
                        <span class="track-ribbon" [class.empty]="subject.chapters.length === 0 || subject.planned === 0"
                              role="img" [attr.aria-label]="'home.ribbon' | transloco: subject">
                          @for (chapter of subject.chapters; track $index) {
                            <i [class.here]="chapter.current" [style.flex-grow]="chapter.planned || 1"
                               [style.--done]="(chapter.planned ? (100 * chapter.finished) / chapter.planned : 0) + '%'"
                               [title]="'home.chapter' | transloco: chapter"></i>
                          }
                        </span>
                        <span class="track-count">{{ subject.finished }}<small> / {{ subject.planned }}</small></span>
                        <span class="track-when">{{ when(subject) }}</span>
                        <app-icon class="track-chevron" name="arrow-right" />
                      </a>
                    </li>
                  }
                </ul>
              </section>
            }
          }
          @for (shelf of shelves(); track shelf.kind) {
            @if (shelf.tracks.length > 0) {
              <section [class]="'shelf ' + shelf.kind">
                <h2>{{ 'home.' + shelf.kind | transloco }}</h2>
                <ul class="shelf-chips">
                  @for (track of shelf.tracks; track track.id) {
                    <li>
                      <a class="shelf-chip" [class.starter]="track.starter" [routerLink]="['/subjects', track.id]" [attr.lang]="track.lang">
                        {{ track.name }}
                        <small>{{ (track.written === 1 ? 'home.session' : 'home.sessions') | transloco: { count: track.written } }}</small>
                      </a>
                    </li>
                  }
                </ul>
              </section>
            }
          }
        </div>
        <aside class="home-side">
          @if (cap.active()) {
            <app-cap-tonight />
          } @else if (cap.cap()) {
            <section class="home-card">
              <h2>{{ 'cap.name' | transloco }}</h2>
              <p class="note">{{ 'home.noExam' | transloco }}</p>
              <a class="button quiet" routerLink="/cap/settings">{{ 'home.addExam' | transloco }}</a>
            </section>
          }
        </aside>
      </div>
    </main>
  `,
})
export class SubjectListComponent {
  protected readonly learn = inject(LearnFacade);
  protected readonly cap = inject(CapFacade);
  private readonly stats = inject(StatsService);
  private readonly language = inject(LanguageService);
  protected readonly roman = roman;

  protected readonly sort = signal<TrackSort>(storedText(SORT) === 'state' ? 'state' : 'domain');

  /** The learner's own subjects, the built-in tracks left out; undefined until they are loaded. */
  protected readonly ownSubjects = computed(() => this.learn.subjects()?.filter((subject) => !subject.builtIn));

  private readonly guides = computed(() => (this.learn.subjects() ?? []).filter((subject) => subject.builtIn && subject.starter));

  protected readonly groups = computed<TrackGroup[]>(() => {
    const own = this.ownSubjects() ?? [];
    return this.sort() === 'domain' ? groupByDomain(own) : groupByState(own);
  });

  /**
   * The tracks built into Boussole, on two shelves: how to use Boussole (their IDs start with
   * boussole-, the guide first), and the others, to discover.
   */
  protected readonly shelves = computed(() => {
    const builtIn = (this.learn.subjects() ?? []).filter((subject) => subject.builtIn);
    return [
      { kind: 'howTo', tracks: builtIn.filter((track) => track.id.startsWith(HOW_TO)) },
      { kind: 'discover', tracks: builtIn.filter((track) => !track.id.startsWith(HOW_TO)) },
    ];
  });

  /** The tracks with a session to resume, studied last first; the guide only while the learner has no track of their own. */
  private readonly resumable = computed(() => {
    const own = this.ownSubjects() ?? [];
    const subjects = (own.length > 0 ? own : this.guides()).filter((subject) => subject.resume !== null);
    return [...subjects].sort((a, b) => (b.lastStudied ?? '').localeCompare(a.lastStudied ?? ''));
  });

  protected readonly resume = computed<CourseSummary | undefined>(() => this.resumable()[0]);

  /** The next session of the two tracks studied after it, to switch without looking for them. */
  protected readonly upNext = computed(() => this.resumable().slice(1).filter((subject) => subject.lastStudied !== null).slice(0, 2));

  protected sortBy(sort: TrackSort): void {
    this.sort.set(sort);
    storeValue(SORT, sort);
  }

  protected color(id: string): string {
    return this.learn.colorOf(id).mark;
  }

  protected fill(id: string): string {
    return this.learn.colorOf(id).fill;
  }

  /** The learner's specialty in a domain, once the stats are known. */
  protected field(domain: string): FieldStanding | undefined {
    return this.stats.stats()?.fields.find((found) => found.domain === domain);
  }

  protected progress(standing: FieldStanding): number {
    return divisionProgress(standing.specialty, standing.points);
  }

  protected points(points: number): string {
    return formatPoints(points, this.language.current());
  }

  protected when(subject: CourseSummary): string {
    return lastStudiedLabel(subject.lastStudied, new Date(), this.language.current());
  }

  constructor() {
    void this.learn.loadSubjects().catch(() => undefined);
    void this.cap.load().catch(() => undefined);
    if (this.stats.stats() === null) {
      this.stats.refresh();
    }
  }
}
