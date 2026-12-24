import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../shared/icon.component';
import { TranslocoPipe } from '@jsverse/transloco';
import { RichTextComponent } from '../shared/rich-text.component';
import { formatPoints } from '../shared/ranks';
import { BRAND_COLOR, PALETTE_NAMES, TRACK_COLORS, paletteColor } from '../shared/subject-color';
import { LanguageService } from '../core/language.service';
import { Course, TrackScore } from '../core/api';
import { LoadingComponent } from '../shared/loading.component';
import { CourseMapComponent } from './course-map.component';
import { LearnFacade } from './learn.facade';
import { TrackLanguagesComponent } from './track-languages.component';

/** A subject: its plan, and its lexicon. */
@Component({
  selector: 'app-course-page',
  imports: [CourseMapComponent, IconComponent, LoadingComponent, RichTextComponent, RouterLink, TranslocoPipe, TrackLanguagesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'subject-scope', '[style.--subject]': 'color().mark', '[style.--subject-fill]': 'color().fill' },
  template: `
    <main class="page course-page">
      @if (learn.unreachable()) {
        <p class="frame warning">{{ 'app.unreachable' | transloco }}</p>
      }
      @if (learn.course()?.id === subject() ? learn.course() : null; as course) {
        <div class="course-layout" [attr.lang]="course.lang">
          <aside class="course-side">
            <a class="back" routerLink="/" [attr.aria-label]="'app.home' | transloco" [title]="'app.home' | transloco"><app-icon name="arrow-left" /></a>
            <h1>{{ course.name }}</h1>
            <app-track-languages [languages]="course.languages" [current]="course.lang" (choose)="followIn(course.id, $event)" />
            @if (course.level || course.domain) {
              <p class="course-kind">
                @if (course.level) { <span>{{ 'course.level.' + course.level | transloco }}</span> }
                @if (course.domain) { <span>{{ 'domain.' + course.domain | transloco }}</span> }
              </p>
            }
            @if (course.resume; as next) {
              <section class="course-next">
                <p class="course-next-chapter"><app-rich-text [text]="next.chapterTitle" /></p>
                <h2><app-rich-text [text]="next.title" /></h2>
                <p>{{ (next.kind === 'lesson' ? 'course.estimate' : 'course.timed') | transloco: { minutes: next.duration } }}@if (next.answered > 0) { · {{ 'home.answered' | transloco: { answered: next.answered, questions: next.questions } }} }</p>
                <a class="button primary" [routerLink]="['/subjects', course.id, 'sessions', next.id]">
                  {{ (begun(course) ? 'course.resume' : 'course.start') | transloco }} <app-icon name="arrow-right" />
                </a>
              </section>
            } @else {
              <p class="note">{{ 'course.allDone' | transloco }}</p>
            }
            @if (course.score.possible > 0) {
              <section class="track-score">
                <p><strong>{{ 'course.points' | transloco: { points: points(course.score.earned) } }}</strong> <span>{{ 'course.outOf' | transloco: { points: points(course.score.possible) } }}</span></p>
                <span class="score-bar" aria-hidden="true">
                  <span class="score-earned" [style.width.%]="(100 * course.score.earned) / course.score.possible"></span>
                  <span class="score-missed" [style.width.%]="(100 * course.score.missed) / course.score.possible"></span>
                </span>
              </section>
            }
            <details class="course-about">
              <summary>{{ 'course.about' | transloco }}<app-icon name="chevron-down" /></summary>
              @if (course.description) {
                <p>{{ course.description }}</p>
              }
              @if (course.score.possible > 0) {
                <p>{{ 'course.scoreDetail' | transloco: { earned: points(course.score.earned), missed: points(course.score.missed), toPlay: points(toPlay(course.score)) } }}</p>
              }
              @if (colorPlace(course.id); as place) {
                <fieldset class="track-color">
                  <legend>{{ 'course.color' | transloco }}</legend>
                  @for (at of places; track at) {
                    <input type="radio" class="track-swatch" name="track-color" [style.--swatch]="swatch(at)" [checked]="at === place.at"
                           [attr.aria-label]="'palette.' + names[at] | transloco" [title]="'palette.' + names[at] | transloco" (change)="chooseColor(course.id, at)" />
                  }
                </fieldset>
              }
              @if (course.authors.length > 0 || course.contributors.length > 0 || course.writtenWith.length > 0) {
                <dl class="credits">
                  @if (course.authors.length > 0) {
                    <dt>{{ 'credits.by' | transloco }}</dt>
                    <dd>
                      @for (author of course.authors; track author.name; let last = $last) {
                        @if (author.url) { <a [href]="author.url" target="_blank" rel="noopener">{{ author.name }}</a> } @else { {{ author.name }} }{{ last ? '' : ', ' }}
                      }
                    </dd>
                  }
                  @if (course.contributors.length > 0) {
                    <dt>{{ 'credits.with' | transloco }}</dt>
                    <dd>
                      @for (contributor of course.contributors; track contributor.name; let last = $last) {
                        {{ contributor.name }}{{ contributor.role ? ' (' + contributor.role + ')' : '' }}{{ last ? '' : ', ' }}
                      }
                    </dd>
                  }
                  @if (course.writtenWith.length > 0) {
                    <dt>{{ 'credits.writtenWith' | transloco }}</dt>
                    <dd>
                      @for (writer of course.writtenWith; track writer.who; let last = $last) {
                        <span [class.model-name]="writer.model">{{ writer.who }}</span> ({{ (writer.sessions === 1 ? 'credits.session' : 'credits.sessions') | transloco: { count: writer.sessions } }}){{ last ? '' : ', ' }}
                      }
                    </dd>
                  }
                </dl>
              }
            </details>
          </aside>
          <app-course-map [course]="course" [resume]="course.resume?.id ?? null" />
        </div>
        @if (course.lexicon.length > 0) {
          <details class="lexicon">
            <summary>{{ 'course.lexicon' | transloco }} ({{ course.lexicon.length }})</summary>
            <dl>
              @for (term of course.lexicon; track term.id) {
                <dt><app-rich-text [text]="term.term" /></dt>
                <dd><app-rich-text [text]="term.definition" /></dd>
              }
            </dl>
          </details>
        }
      } @else if (!learn.unreachable()) {
        <app-loading />
      }
    </main>
  `,
})
export class CoursePageComponent {
  readonly subject = input.required<string>();
  protected readonly learn = inject(LearnFacade);
  protected readonly color = computed(() => this.learn.colorOf(this.subject()));
  private readonly language = inject(LanguageService);

  protected readonly places = Array.from({ length: TRACK_COLORS }, (_, at) => at);
  protected readonly names = PALETTE_NAMES;

  /** The place of the track in the palette, once known; none for a track that wears the colour of Boussole. */
  protected colorPlace(subject: string): { at: number } | null {
    const summary = this.learn.subjects()?.find((found) => found.id === subject);
    return summary && this.learn.colorOf(subject) !== BRAND_COLOR ? { at: summary.color } : null;
  }

  protected swatch(at: number): string {
    return paletteColor(at).mark;
  }

  protected chooseColor(subject: string, at: number): void {
    void this.learn.chooseColor(subject, at).catch(() => undefined);
  }

  protected points(points: number): string {
    return formatPoints(points, this.language.current());
  }

  /** Whether the learner has begun the track: a session finished or a question answered. */
  protected begun(course: Course): boolean {
    return course.chapters.some((chapter) => chapter.sessions.some((entry) => entry.finished || entry.answered > 0));
  }

  protected toPlay(score: TrackScore): number {
    return Math.max(0, score.possible - score.earned - score.missed);
  }

  protected followIn(subject: string, language: string): void {
    this.learn.chooseTrackLanguage(subject, language);
    void this.learn.openCourse(subject).catch(() => undefined);
  }

  constructor() {
    this.learn.knowSubjects();
    effect(() => void this.learn.openCourse(this.subject()).catch(() => undefined));
  }
}
