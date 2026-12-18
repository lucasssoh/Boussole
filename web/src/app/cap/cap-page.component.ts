import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { LoadingComponent } from '../shared/loading.component';
import { CapFacade } from './cap.facade';
import { CapNoticeComponent } from './cap-notice.component';
import { CapOfferComponent } from './cap-offer.component';
import { CapSessionLineComponent } from './cap-session-line.component';
import { CapStripComponent } from './cap-strip.component';
import { dayName, duration, fullDay, midSentence, slotText } from './cap-format';

/**
 * The Heading, read from top to bottom: the days at a glance, the essential sessions each track
 * has placed before its exam, then each day in detail. A day passed without a session puts its
 * panel on top.
 */
@Component({
  selector: 'app-cap-page',
  imports: [IconComponent, LoadingComponent, RouterLink, TranslocoPipe, CapNoticeComponent, CapOfferComponent, CapSessionLineComponent, CapStripComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page cap-page">
      @if (cap.cap(); as plan) {
        <app-cap-notice />
        <div class="cap-head">
          <div>
            <h1>{{ 'cap.name' | transloco }}</h1>
            @if (plan.active) {
              <p>{{ 'cap.until' | transloco: { day: lastDay() } }}</p>
            }
          </div>
          <div class="cap-head-links">
            @if (plan.active) {
              <a class="button quiet" routerLink="/cap/later"><app-icon name="later" />{{ 'cap.later' | transloco }}</a>
            }
            <a class="button quiet" routerLink="/cap/settings" [attr.aria-label]="'cap.settingsLabel' | transloco"><app-icon name="gear" />{{ 'cap.settings' | transloco }}</a>
          </div>
        </div>
        @if (!plan.active) {
          <section class="cap-empty">
            <p>{{ 'cap.inactive' | transloco }}</p>
            <a class="button primary" routerLink="/cap/settings">{{ 'cap.setExams' | transloco }}</a>
          </section>
        } @else {
          <section>
            <app-cap-strip [days]="plan.days" [missed]="plan.notice?.missed ?? []" />
          </section>
          <section>
            <h2 class="cap-label">{{ 'cap.cover' | transloco }}</h2>
            <div class="cap-cover">
              @for (track of plan.tracks; track track.subject) {
                @let total = track.trunkLeft;
                @let short = track.trunkPlaced < track.trunkLeft;
                <div class="cap-cover-row" [class.short]="short" [style.--subject]="cap.color(track.subject).mark" [style.--subject-fill]="cap.color(track.subject).fill">
                  <span class="cap-cover-name"><i class="cap-dot"></i>{{ track.name }}</span>
                  <span class="xp-track"><span class="xp-fill" [style.width.%]="(100 * track.trunkPlaced) / (total || 1)"></span></span>
                  <span class="cap-cover-value">
                    {{ short ? ('cap.coverSome' | transloco: { placed: track.trunkPlaced, total }) : ('cap.coverAll' | transloco) }}
                  </span>
                </div>
              }
            </div>
            @if (plan.offer && !plan.notice) {
              <app-cap-offer />
            }
          </section>
          <section>
            <h2 class="cap-label">{{ 'cap.byDay' | transloco }}</h2>
            <div class="cap-days">
              @for (missed of plan.notice?.missed ?? []; track missed) {
                <div class="cap-day-row past">
                  <div class="cap-day-name">{{ name(missed) }}</div>
                  <div class="cap-evline"><app-icon name="close" />{{ 'cap.missedDay' | transloco }}</div>
                </div>
              }
              @for (day of plan.days; track day.day; let first = $first) {
                <a class="cap-day-row" [class.today]="first" [routerLink]="['/cap/days', day.day]">
                  <div class="cap-day-name">
                    {{ name(day.day) }}
                    <small>{{ first ? ('cap.today' | transloco) : day.plannedMinutes > 0 ? ('cap.plannedOf' | transloco: { planned: time(day.plannedMinutes), free: time(day.freeMinutes) }) : '' }}</small>
                  </div>
                  <div>
                    @for (exam of day.exams; track exam) {
                      <div class="cap-flagline"><app-icon name="flag" />{{ 'cap.examOf' | transloco: { track: cap.name(exam), slot: examSlot(exam) } }}</div>
                    }
                    <ul class="cap-lines">
                      @for (item of day.items; track item.session.subject + item.session.id) {
                        <li><app-cap-session-line [session]="item.session" [moved]="moved().has(item.session.subject + '.' + item.session.id)" /></li>
                      }
                    </ul>
                    @if ($last && day.items.length === 0) {
                      <p class="cap-muted">{{ 'cap.end' | transloco }}</p>
                    }
                  </div>
                </a>
              }
            </div>
          </section>
        }
      } @else if (cap.failed()) {
        <p class="frame warning">{{ 'cap.failed' | transloco }}</p>
      } @else {
        <app-loading />
      }
    </main>
  `,
})
export class CapPageComponent {
  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);

  protected readonly lastDay = computed(() => {
    const days = this.cap.cap()?.days ?? [];
    const lang = this.language.current();
    return days.length > 0 ? midSentence(fullDay(days[days.length - 1].day, lang), lang) : '';
  });

  /** The sessions a day without a session moved to another day, marked in the list. */
  protected readonly moved = computed(
    () => new Set((this.cap.cap()?.notice?.changes ?? []).filter((change) => change.to !== null).map((change) => change.session.subject + '.' + change.session.id)),
  );

  constructor() {
    void this.cap.load().catch(() => undefined);
  }

  protected name(day: string): string {
    return dayName(day, this.language.current());
  }

  protected time(minutes: number): string {
    return duration(minutes, this.language.current());
  }

  protected examSlot(subject: string): string {
    const track = this.cap.cap()?.tracks.find((entry) => entry.subject === subject);
    return track ? slotText(track.exam, this.language.current()) : '';
  }
}
