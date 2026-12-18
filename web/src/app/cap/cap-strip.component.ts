import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CapDay } from '../core/api';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { CapFacade } from './cap.facade';
import { fullDay, midSentence, shortDay } from './cap-format';

/** The most free time a day can show: a bar this tall is full. */
const TALLEST = 420;

/**
 * The days until the last exam at a glance: one thin bar per day, as tall as its free time, cut
 * into the sessions planned, in the colour of their track; a flag over each exam. The days passed
 * without a session come first, hatched.
 */
@Component({
  selector: 'app-cap-strip',
  imports: [IconComponent, RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cap-strip" role="img" [attr.aria-label]="'cap.strip' | transloco: { day: last() }" [style.--days]="columns().length">
      @for (column of columns(); track column.day) {
        <a class="cap-column" [class.today]="column.today" [routerLink]="column.missed ? null : ['/cap/days', column.day]" tabindex="-1">
          <span class="cap-flag">
            @for (exam of column.exams; track exam) {
              <span [style.color]="cap.color(exam).mark" [title]="'cap.examFlag' | transloco: { track: cap.name(exam) }"><app-icon name="flag" /></span>
            }
          </span>
          <span class="cap-bar" [class.missed]="column.missed" [style.height.%]="column.height">
            @for (part of column.parts; track $index) {
              <i [style.background]="part.color" [style.height]="'calc(' + part.share + '% - 2px)'"></i>
            }
          </span>
          <span class="cap-column-day">{{ column.name[0] }}<br />{{ column.name[1] }}</span>
        </a>
      }
    </div>
    <div class="cap-legend">
      @for (subject of subjects(); track subject) {
        <span [style.--subject]="cap.color(subject).mark" [style.--subject-fill]="cap.color(subject).fill"><i class="cap-dot"></i>{{ cap.name(subject) }}</span>
      }
    </div>
  `,
})
export class CapStripComponent {
  readonly days = input.required<CapDay[]>();
  readonly missed = input<string[]>([]);

  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);

  protected readonly columns = computed(() => {
    const lang = this.language.current();
    const missed = this.missed().map((day) => ({ day, today: false, missed: true, exams: [] as string[], height: 30, parts: [], name: shortDay(day, lang) }));
    const planned = this.days().map((day, index) => ({
      day: day.day,
      today: index === 0,
      missed: false,
      exams: day.exams,
      height: (Math.max(day.freeMinutes, 24) / TALLEST) * 100,
      parts: day.items.map((item) => ({ color: this.cap.color(item.session.subject).mark, share: (100 * item.session.minutes) / Math.max(day.freeMinutes, 1) })),
      name: shortDay(day.day, lang),
    }));
    return [...missed, ...planned];
  });

  protected readonly last = computed(() => {
    const days = this.days();
    return days.length > 0 ? midSentence(fullDay(days[days.length - 1].day, this.language.current()), this.language.current()) : '';
  });

  protected readonly subjects = computed(() => [...new Set(this.days().flatMap((day) => [...day.items.map((item) => item.session.subject), ...day.exams]))]);
}
