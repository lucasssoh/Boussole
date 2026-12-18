import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { CapFacade } from './cap.facade';
import { CapSessionLineComponent } from './cap-session-line.component';
import { dayName, isEvening, midSentence, slotText } from './cap-format';

/**
 * The card of the home page while the Heading plans: the sessions of tonight (or of the next day
 * that has some), the one button in colour of the page, then the exams on a few lines.
 */
@Component({
  selector: 'app-cap-tonight',
  imports: [IconComponent, RouterLink, TranslocoPipe, CapSessionLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (next(); as day) {
      <section class="cap-tonight">
        <p class="cap-when">{{ when() }}</p>
        <h1>{{ title() }}</h1>
        <ul class="cap-lines">
          @for (item of day.items; track item.session.subject + item.session.id) {
            <li><app-cap-session-line [session]="item.session" /></li>
          }
        </ul>
        <div class="cap-actions">
          @let first = day.items[0].session;
          <a class="button primary" [routerLink]="['/subjects', first.subject, 'sessions', first.id]">{{ 'cap.start' | transloco }} <app-icon name="arrow-right" /></a>
          <a class="button quiet" routerLink="/cap">{{ 'cap.seeWeek' | transloco }}</a>
        </div>
      </section>
    }
    @if (exams().length > 0) {
      <section class="cap-exams">
        <h2 class="cap-label">{{ 'cap.exams' | transloco }}</h2>
        @for (exam of exams(); track exam.subject) {
          <div class="cap-exam" [style.--subject]="cap.color(exam.subject).mark" [style.--subject-fill]="cap.color(exam.subject).fill">
            <span class="cap-exam-day">{{ exam.day }}</span>
            <span class="cap-exam-track"><i class="cap-dot"></i>{{ exam.name }}</span>
            <span class="cap-exam-hours">{{ exam.hours }}</span>
          </div>
        }
      </section>
    }
  `,
})
export class CapTonightComponent {
  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  /** Today if it has sessions left, else the next day that has. */
  protected readonly next = computed(() => this.cap.cap()?.days.find((day) => day.items.length > 0));

  protected readonly when = computed(() => {
    const day = this.next();
    const cap = this.cap.cap();
    if (!day || !cap) {
      return '';
    }
    const lang = this.language.current();
    const slot = slotText({ start: day.items[0].start, end: day.free[day.free.length - 1].end }, lang);
    if (day.day !== cap.today) {
      return this.transloco.translate('cap.whenNext', { day: midSentence(dayName(day.day, lang), lang), slot });
    }
    return this.transloco.translate(isEvening(day.free) ? 'cap.whenTonight' : 'cap.whenToday', { slot });
  });

  protected readonly title = computed(() => {
    const items = this.next()?.items ?? [];
    this.language.current();
    const subjects = new Set(items.map((item) => item.session.subject));
    if (subjects.size !== 1) {
      return this.transloco.translate('cap.sessions', { count: items.length });
    }
    const track = this.cap.name(items[0].session.subject);
    return this.transloco.translate(items.length === 1 ? 'cap.oneSessionOf' : 'cap.sessionsOf', { count: items.length, track });
  });

  protected readonly exams = computed(() => {
    const lang = this.language.current();
    return [...(this.cap.cap()?.tracks ?? [])]
      .sort((a, b) => (a.exam.day + a.exam.start).localeCompare(b.exam.day + b.exam.start))
      .map((track) => ({ subject: track.subject, name: track.name, day: dayName(track.exam.day, lang), hours: slotText(track.exam, lang) }));
  });
}
