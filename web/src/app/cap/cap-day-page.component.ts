import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { CapSession } from '../core/api';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { LoadingComponent } from '../shared/loading.component';
import { RichTextComponent } from '../shared/rich-text.component';
import { CapFacade } from './cap.facade';
import { CapSessionLineComponent } from './cap-session-line.component';
import { clockTime, duration, fullDay } from './cap-format';

/**
 * One day of the Heading: its sessions in order, each at an indicative time, the next one put
 * forward with the one button of the page. Only the order counts: nothing is locked.
 */
@Component({
  selector: 'app-cap-day-page',
  imports: [IconComponent, LoadingComponent, RouterLink, TranslocoPipe, RichTextComponent, CapSessionLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page cap-page">
      @if (cap.cap(); as plan) {
        <div class="cap-head">
          <div>
            <h1>{{ title() }}</h1>
            @if (found(); as today) {
              <p>{{ 'cap.day.summary' | transloco: { planned: time(today.plannedMinutes), free: time(today.freeMinutes) } }}</p>
            }
          </div>
          <div class="cap-head-links">
            <a class="button quiet" routerLink="/cap"><app-icon name="heading" />{{ 'cap.name' | transloco }}</a>
          </div>
        </div>
        @if (found(); as today) {
          @for (exam of today.exams; track exam) {
            <p class="cap-flagline"><app-icon name="flag" />{{ 'cap.examFlag' | transloco: { track: cap.name(exam) } }}</p>
          }
          @if (today.items.length === 0) {
            <p class="cap-muted">{{ 'cap.day.empty' | transloco }}</p>
          }
          <div class="cap-slots">
            @for (row of rows(); track $index; let first = $first) {
              @if (row.pause; as pause) {
                <div class="cap-slot"><span class="cap-slot-time"></span><p class="cap-gap">{{ 'cap.day.pause' | transloco: { time: pause } }}</p></div>
              }
              <div class="cap-slot">
                <span class="cap-slot-time">{{ row.time }}</span>
                <article class="cap-session" [class.next]="first" [style.--subject]="cap.color(row.session.subject).mark" [style.--subject-fill]="cap.color(row.session.subject).fill" [attr.lang]="cap.langs().get(row.session.subject)">
                  <span class="cap-session-track"><i class="cap-dot"></i>{{ cap.name(row.session.subject) }}</span>
                  <span class="cap-session-title"><app-rich-text [text]="row.session.title" /></span>
                  <span class="cap-session-meta">{{ meta(row.session) }}</span>
                  <details class="cap-more">
                    <summary><app-icon name="chevron-down" />{{ 'cap.day.details' | transloco }}</summary>
                    <p class="cap-session-meta">{{ 'cap.day.chapter' | transloco: { title: row.session.chapter } }}</p>
                    @if (row.session.kind === 'lesson') {
                      <p class="cap-session-meta">{{ 'cap.day.planned' | transloco: { minutes: row.session.planned } }}</p>
                    }
                    @if (row.session.opens; as opens) {
                      <p class="cap-session-meta">{{ 'cap.day.opens' | transloco: { title: opens } }}</p>
                    }
                  </details>
                  @if (first) {
                    <a class="button primary" [routerLink]="['/subjects', row.session.subject, 'sessions', row.session.id]">{{ 'cap.start' | transloco }} <app-icon name="arrow-right" /></a>
                  }
                </article>
              </div>
            }
          </div>
          @if (early(); as session) {
            <section>
              <h2 class="cap-label">{{ 'cap.day.early' | transloco }}</h2>
              <ul class="cap-lines"><li><app-cap-session-line [session]="session" /></li></ul>
            </section>
          }
        } @else {
          <p class="cap-muted">{{ 'cap.day.empty' | transloco }}</p>
        }
      } @else if (cap.failed()) {
        <p class="frame warning">{{ 'cap.failed' | transloco }}</p>
      } @else {
        <app-loading />
      }
    </main>
  `,
})
export class CapDayPageComponent {
  /** The day, as 2026-12-12, from the route. */
  readonly day = input.required<string>();

  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  protected readonly found = computed(() => this.cap.cap()?.days.find((entry) => entry.day === this.day()));
  protected readonly title = computed(() => fullDay(this.day(), this.language.current()));

  /** Each session at its time, with a break before it when the free time stops. */
  protected readonly rows = computed(() => {
    const day = this.found();
    const lang = this.language.current();
    if (!day) {
      return [];
    }
    let end = '';
    return day.items.map((item) => {
      const pause = end !== '' && item.start > end ? clockTime(item.start, lang) : null;
      const [hours, minutes] = item.start.split(':').map(Number);
      const finish = hours * 60 + minutes + item.session.minutes;
      end = `${String(Math.floor(finish / 60)).padStart(2, '0')}:${String(finish % 60).padStart(2, '0')}`;
      return { session: item.session, time: clockTime(item.start, lang), pause: pause && this.breakBefore(day.free, item.start) ? pause : null };
    });
  });

  /** The first session of later, for a day finished early. */
  protected readonly early = computed(() => {
    const later = this.cap.cap()?.later ?? [];
    return later.map((track) => track.sessions.find((session) => session.trunk) ?? track.sessions[0]).find((session) => session !== undefined);
  });

  constructor() {
    void this.cap.load().catch(() => undefined);
  }

  /** A break shows only where a stretch of free time starts, not inside one. */
  private breakBefore(free: { start: string }[], start: string): boolean {
    return free.some((slot, index) => index > 0 && slot.start === start);
  }

  protected time(minutes: number): string {
    return duration(minutes, this.language.current());
  }

  protected meta(session: CapSession): string {
    const lang = this.language.current();
    if (session.kind === 'lesson') {
      return this.transloco.translate('cap.day.atPace', { time: duration(session.minutes, lang) });
    }
    return this.transloco.translate('cap.day.timed', { kind: this.transloco.translate('kind.' + session.kind), minutes: session.planned });
  }
}
