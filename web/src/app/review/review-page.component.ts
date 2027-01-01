import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ReviewAnswered, ReviewQuestion } from '../core/api';
import { LanguageService } from '../core/language.service';
import { StatsService } from '../core/stats.service';
import { typingIn } from '../learn/arrow-keys';
import { BlockListComponent } from '../learn/blocks/block-list.component';
import { PinnedLandmarks } from '../learn/landmarks';
import { LearnFacade } from '../learn/learn.facade';
import { PanelWidth } from '../learn/panel-width';
import { explanationOf, sessionPlan } from '../learn/session-screens';
import { SessionRun } from '../learn/session-run';
import { SidePanelComponent } from '../learn/side-panel.component';
import { MAX_STARS } from '../learn/stars';
import { StarsComponent } from '../learn/stars.component';
import { ClockComponent } from '../shared/clock.component';
import { IconComponent } from '../shared/icon.component';
import { LoadingComponent } from '../shared/loading.component';
import { RichTextComponent } from '../shared/rich-text.component';
import { SelectionPillsDirective } from '../shared/selection-pills.directive';
import { ReviewFacade } from './review.facade';
import { dayLabel, foundAgain } from './review-series';

/**
 * The series of the review: questions of several tracks, one at a time, asked afresh. Each one
 * opens the session that holds it, for its landmarks, its lexicon and its images; the next one is
 * read while the learner answers. The server knows what is answered: after a reload, the series
 * goes on where it was. Then what was found again, and when the questions come back.
 */
@Component({
  selector: 'app-review-page',
  imports: [BlockListComponent, ClockComponent, IconComponent, LoadingComponent, RichTextComponent, RouterLink, SelectionPillsDirective, SidePanelComponent, StarsComponent, TranslocoPipe],
  providers: [SessionRun],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKey($event)',
    class: 'player subject-scope trail-folded review',
    '[class.with-panel]': 'learn.panel() !== null',
    '[class.code-plain]': 'learn.session()?.codeColors === false',
    '[style.--subject]': 'color().mark',
    '[style.--subject-fill]': 'color().fill',
    '[style.--panel-width]': 'panelWidth.css()',
    '[class.panel-resizing]': 'panelWidth.dragging()',
  },
  template: `
    <div class="screen-bar">
      <a class="screen-back" data-key="track" routerLink="/" [title]="'review.quit' | transloco" [attr.aria-label]="'review.quit' | transloco"><app-icon name="arrow-left" /></a>
      <span class="screen-where"><span class="screen-title">{{ 'review.title' | transloco }}</span></span>
      <span class="screen-clock"><app-clock /></span>
      @if (question() && landmarkCount() > 0) {
        <button type="button" class="documents-toggle" data-key="landmarks" [class.active]="learn.panel()?.kind === 'landmarks'"
                [attr.aria-pressed]="learn.panel()?.kind === 'landmarks'" (click)="toggleLandmarks()"
                [attr.aria-label]="'landmarks.button' | transloco: { count: landmarkCount() }" [title]="'landmarks.button' | transloco: { count: landmarkCount() }">
          <app-icon name="pin" /> {{ landmarkCount() }}
        </button>
      }
      @if (size() > 0) {
        <div class="screen-ribbon" role="img" [attr.aria-label]="'review.place' | transloco: { n: place(), count: size() }">
          <span class="screen-ribbon-part" [style.flex-grow]="1">
            @for (answer of answered(); track $index) {
              <i class="done starred blue">@for (third of thirds; track third) {<b [class.on]="third < answer.stars"></b>}</i>
            }
            @for (waiting of queue().slice(answered().length - before()); track $index) {
              <i [class.here]="$first"></i>
            }
          </span>
        </div>
      }
    </div>

    <main class="session" tabindex="-1" [attr.lang]="question()?.lang">
      @if (failed()) {
        <p class="frame warning">{{ 'app.unreachable' | transloco }}</p>
      } @else if (ended()) {
        <article class="screen screen-end review-end">
          @if (answered().length > 0) {
            <h1>{{ 'review.ended' | transloco }}</h1>
            <p class="review-found">
              <strong>{{ 'review.found' | transloco: { found: found(), count: answered().length } }}</strong>
              @if (comingBack()) {
                <span>{{ 'review.comeBack' | transloco: { day: day(returns()) } }}</span>
              }
            </p>
            <ul class="review-list">
              @for (answer of answered(); track $index) {
                <li [style.--subject]="mark(answer.question.subject)" [attr.lang]="answer.question.lang">
                  <span class="track-dot" aria-hidden="true"></span>
                  <span class="review-list-name">
                    <a [routerLink]="['/subjects', answer.question.subject, 'sessions', answer.question.session]" [queryParams]="screenOf(answer.question)"><app-rich-text [text]="answer.question.sessionTitle" /></a>
                    <small>{{ answer.question.subjectName }}</small>
                  </span>
                  <app-stars [count]="answer.stars" tone="blue" />
                </li>
              }
            </ul>
          } @else {
            <h1>{{ 'review.title' | transloco }}</h1>
            <p class="lead">{{ nextDay() ? ('review.next' | transloco: { day: day(nextDay()!) }) : ('review.nothing' | transloco) }}</p>
          }
          <nav class="session-nav">
            @if (another()) {
              <button type="button" (click)="begin(true)">{{ 'review.another' | transloco }}</button>
            }
            <a class="button primary" data-key="next" routerLink="/">{{ 'review.home' | transloco }}</a>
          </nav>
        </article>
      } @else if (blocks(); as shown) {
        @for (current of [question()!]; track current.subject + current.id) {
          <article appSelectionPills class="screen screen-question">
            <p class="step-head">
              <span class="review-from"><span class="track-dot" aria-hidden="true"></span><b>{{ current.subjectName }}</b> · <app-rich-text [text]="current.sessionTitle" /></span>
              <span class="tag">{{ 'review.place' | transloco: { n: place(), count: size() } }}</span>
            </p>
            <app-block-list [blocks]="shown" />
          </article>
        }
        <nav class="screen-nav">
          @if (done()) {
            <a class="button" [routerLink]="['/subjects', question()!.subject, 'sessions', question()!.session]" [queryParams]="screenOf(question()!)">{{ (explained() ? 'review.explanation' : 'review.session') | transloco }}</a>
            <span class="review-fate">{{ (out() ? 'review.out' : 'review.comesBack') | transloco: { day: day(returns()) } }}</span>
            <button type="button" class="next primary" data-key="next" (click)="next()">
              {{ (last() ? 'review.finish' : 'session.nextScreen') | transloco }} <app-icon name="arrow-right" />
            </button>
          } @else {
            <button type="button" [disabled]="asking()" (click)="forget()">{{ 'review.forgotten' | transloco }}</button>
          }
        </nav>
      } @else {
        <app-loading />
      }
    </main>

    @if (learn.panel()) {
      <app-side-panel animate.leave="leaving" [documents]="[]" [screen]="0" />
    }
  `,
})
export class ReviewPageComponent {
  /** One more series, asked for from the home page. */
  readonly anotherParam = input<string | undefined>(undefined, { alias: 'another' });

  protected readonly learn = inject(LearnFacade);
  protected readonly panelWidth = inject(PanelWidth);
  private readonly facade = inject(ReviewFacade);
  private readonly run = inject(SessionRun);
  private readonly stats = inject(StatsService);
  private readonly pinned = inject(PinnedLandmarks);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);

  /** The questions still to ask when the page opened, in their order: answering changes what the server would give. */
  protected readonly queue = signal<ReviewQuestion[]>([]);
  protected readonly answered = signal<ReviewAnswered[]>([]);
  /** The questions of the series answered before the page opened. */
  protected readonly before = signal(0);
  /** The place in the queue; past its end, the series is over. */
  private readonly at = signal(0);
  private readonly loaded = signal(false);
  protected readonly failed = signal(false);
  /** The question whose session is open, ready to be drawn. */
  private readonly ready = signal<ReviewQuestion | null>(null);
  protected readonly returns = signal('');
  protected readonly nextDay = signal<string | null>(null);
  protected readonly another = signal(false);
  protected readonly asking = signal(false);
  protected readonly explained = signal(false);
  /** The step that explains each question seen here, in its session; that of the question when none does. */
  private readonly screens = signal<ReadonlyMap<string, number>>(new Map());

  protected readonly thirds = Array.from({ length: MAX_STARS }, (_, index) => index);
  protected readonly question = computed<ReviewQuestion | undefined>(() => this.queue()[this.at()]);
  protected readonly ended = computed(() => this.loaded() && !this.question());
  protected readonly size = computed(() => this.before() + this.queue().length);
  protected readonly place = computed(() => Math.min(this.before() + this.at() + 1, this.size()));
  protected readonly last = computed(() => this.at() === this.queue().length - 1);
  protected readonly done = computed(() => this.answered().length - this.before() > this.at());
  /** Found again for the last time: the question leaves the review. */
  protected readonly out = computed(() => this.leaves(this.answered().at(-1)));
  protected readonly found = computed(() => foundAgain(this.answered()));
  protected readonly comingBack = computed(() => this.answered().some((answer) => !this.leaves(answer)));
  protected readonly landmarkCount = computed(() => (this.learn.session()?.landmarks.length ?? 0) + this.pinned.pinned().length);
  protected readonly color = computed(() => this.learn.colorOf(this.question()?.subject ?? 'boussole-'));

  /** The question with the line that introduces it, as its session shows it. */
  protected readonly blocks = computed(() => {
    const question = this.question();
    const session = this.learn.session();
    if (!question || this.ready() !== question || session?.id !== question.session || session.subject !== question.subject) {
      return null;
    }
    return sessionPlan(session.parts).screens.find((screen) => screen.question?.id === question.id)?.blocks ?? null;
  });

  constructor() {
    document.documentElement.classList.add('in-session');
    this.stats.studying.set(true);
    this.learn.knowSubjects();
    inject(DestroyRef).onDestroy(() => {
      document.documentElement.classList.remove('in-session');
      this.stats.studying.set(false);
      this.learn.panel.set(null);
    });
    let begun = false;
    effect(() => {
      const another = this.anotherParam() === '1';
      // The address forgets that another series was asked for once it is begun: that is not a new request.
      if (!begun) {
        begun = true;
        untracked(() => void this.begin(another));
      }
    });
    effect(() => {
      const question = this.ready();
      const verdict = question ? this.run.verdicts().get(question.id) : undefined;
      if (question && verdict) {
        untracked(() => {
          if (question === this.question() && !this.done()) {
            this.answered.update((answers) => [...answers, { question, verdict, stars: this.run.stars().get(question.id) ?? 0 }]);
          }
        });
      }
    });
  }

  /** The series of the day where it stands, or one more. */
  protected async begin(another: boolean): Promise<void> {
    try {
      const review = await this.facade.load(another);
      if (another) {
        // Only once: a reload goes on with the series begun.
        void this.router.navigate([], { queryParams: {}, replaceUrl: true });
      }
      this.answered.set(review.answered);
      this.before.set(review.answered.length);
      this.queue.set(review.left);
      this.at.set(0);
      this.returns.set(review.returns);
      this.nextDay.set(review.nextDay);
      this.another.set(review.another);
      this.loaded.set(true);
      await this.open();
    } catch {
      this.failed.set(true);
    }
  }

  protected next(): void {
    this.at.update((at) => at + 1);
    if (this.question()) {
      void this.open();
    } else {
      this.learn.panel.set(null);
    }
    scrollTo({ top: 0 });
  }

  /** The right arrow goes on, as in a session. */
  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight' && this.done() && !this.ended() && !event.altKey && !event.ctrlKey && !event.metaKey && !typingIn(event.target)) {
      this.next();
    }
  }

  /** « I no longer know »: the answer shows at once. */
  protected async forget(): Promise<void> {
    const state = this.run.drawn(this.question()?.id ?? '');
    if (state) {
      this.asking.set(true);
      await state.forget();
      this.asking.set(false);
    }
  }

  protected toggleLandmarks(): void {
    this.learn.panel.set(this.learn.panel()?.kind === 'landmarks' ? null : { kind: 'landmarks' });
  }

  /** The step to open in the session of a question, when it was asked here. */
  protected screenOf(question: ReviewQuestion): { screen: number } | null {
    const screen = this.screens().get(question.subject + '/' + question.id);
    return screen === undefined ? null : { screen };
  }

  protected mark(subject: string): string {
    return this.learn.colorOf(subject).mark;
  }

  protected day(day: string): string {
    return dayLabel(day, this.language.current());
  }

  private leaves(answer: ReviewAnswered | undefined): boolean {
    return answer !== undefined && answer.question.lastTime && answer.verdict === 'correct';
  }

  private async open(): Promise<void> {
    const question = this.question();
    if (!question) {
      return;
    }
    try {
      await this.learn.openSession(question.subject, question.session);
      if (question !== this.question()) {
        return;
      }
      const session = this.learn.session()!;
      const plan = sessionPlan(session.parts);
      const explanation = explanationOf(plan, question.id);
      const screen = explanation ?? plan.screens.findIndex((found) => found.question?.id === question.id);
      this.explained.set(explanation !== null);
      this.screens.update((screens) => new Map(screens).set(question.subject + '/' + question.id, screen + 1));
      this.run.beginReview(question.subject, question.session);
      this.pinned.open(question.subject);
      if (session.landmarks.length > 0 && !this.learn.landmarksClosed() && matchMedia('(min-width: 1101px)').matches) {
        this.learn.panel.set({ kind: 'landmarks' });
      }
      this.ready.set(question);
      const following = this.queue()[this.at() + 1];
      if (following) {
        this.learn.readAhead(following.subject, following.session);
      }
    } catch {
      this.failed.set(true);
    }
  }
}
