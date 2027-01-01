import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/language.service';
import { LearnFacade } from '../learn/learn.facade';
import { ReviewFacade } from './review.facade';
import { dayLabel, reviewMinutes, reviewState, tracksOf } from './review-series';

/**
 * The review on the home page: the questions of the day, from which tracks, and how long they
 * take; then the tracks that take part, ticked. Nothing shows while no question was ever missed.
 */
@Component({
  selector: 'app-review-card',
  imports: [RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (facade.review(); as review) {
      @let state = shown();
      @if (state !== 'none') {
        <section class="review-card">
          <div class="review-card-text">
            <h2>{{ 'review.title' | transloco }}</h2>
            <p class="review-card-meta">
              @switch (state) {
                @case ('done') {
                  {{ (review.answered.length === 1 ? 'review.doneOne' : 'review.done') | transloco: { count: review.answered.length } }}
                }
                @case ('later') {
                  {{ review.nextDay ? ('review.next' | transloco: { day: day(review.nextDay) }) : ('review.noTrack' | transloco) }}
                }
                @default {
                  {{ (review.left.length === 1 ? 'review.sizeOne' : 'review.size') | transloco: { count: review.left.length, minutes: minutes() } }}
                }
              }
            </p>
            @if (state === 'begin' || state === 'goOn') {
              <p class="review-card-tracks">
                @for (track of tracks(); track track.id) {
                  <span [attr.lang]="track.lang" [style.--subject]="color(track.id)"><span class="track-dot" aria-hidden="true"></span>{{ track.name }}</span>
                }
              </p>
            }
          </div>
          @if (state === 'begin' || state === 'goOn') {
            <a class="button" routerLink="/review">{{ (state === 'goOn' ? 'review.goOn' : 'review.begin') | transloco }}</a>
          } @else if (state === 'done' && review.another) {
            <a class="button" routerLink="/review" [queryParams]="{ another: 1 }">{{ 'review.another' | transloco }}</a>
          }
          @if (review.tracks.length > 0) {
            <details class="review-card-choice">
              <summary>{{ 'review.tracks' | transloco }}</summary>
              @for (track of review.tracks; track track.id) {
                <label [style.--subject]="color(track.id)">
                  <input type="checkbox" [checked]="track.reviewed" (change)="keep(track.id, !track.reviewed)" />
                  <span class="track-dot" aria-hidden="true"></span><span [attr.lang]="track.lang">{{ track.name }}</span>
                </label>
              }
            </details>
          }
        </section>
      }
    }
  `,
})
export class ReviewCardComponent {
  protected readonly facade = inject(ReviewFacade);
  private readonly learn = inject(LearnFacade);
  private readonly language = inject(LanguageService);

  protected readonly shown = computed(() => {
    const review = this.facade.review();
    return review ? reviewState(review) : 'none';
  });
  protected readonly minutes = computed(() => reviewMinutes(this.facade.review()?.left ?? []));
  protected readonly tracks = computed(() => tracksOf(this.facade.review()?.left ?? []));

  constructor() {
    void this.facade.load().catch(() => undefined);
  }

  protected color(subject: string): string {
    return this.learn.colorOf(subject).mark;
  }

  protected day(day: string): string {
    return dayLabel(day, this.language.current());
  }

  protected keep(subject: string, reviewed: boolean): void {
    void this.facade.keepTrack(subject, reviewed).catch(() => undefined);
  }
}
