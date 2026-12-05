import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../core/language.service';

/**
 * The time of day in the header, as a small digital clock: the hours and minutes on a dark face,
 * the colon beating the seconds, the day and the date beside it. In full screen the browser takes
 * its own clock away with its bars; this one stays, so a learner need not leave the session to
 * know the time. It reads the minute, and catches up after the tab was asleep because it always
 * takes the current date.
 */
@Component({
  selector: 'app-clock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  template: `
    @let time = clockTime(now());
    <time class="top-clock" [attr.datetime]="time" [attr.aria-label]="'app.clock' | transloco: { time: time }">
      <span class="top-clock-face" aria-hidden="true">
        <span>{{ time.slice(0, 2) }}</span><span class="top-clock-colon">:</span><span>{{ time.slice(3) }}</span>
      </span>
      <span class="top-clock-date" aria-hidden="true">
        <span class="top-clock-day">{{ day().weekday }}</span>
        <span>{{ day().date }}</span>
      </span>
    </time>
  `,
})
export class ClockComponent implements OnDestroy {
  private readonly language = inject(LanguageService);
  protected readonly now = signal(new Date());
  protected readonly clockTime = clockTime;
  protected readonly day = computed(() => clockDay(this.now(), this.language.current()));
  private readonly timer = setInterval(() => this.now.set(new Date()), 1000);

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }
}

/** The time of day in 24 hours, two digits each: "00:00", "09:05", "14:32". */
export function clockTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** The day beside the clock, short, in the language of the interface: "sam." and "5 déc.". */
export function clockDay(date: Date, language: string): { weekday: string; date: string } {
  return {
    weekday: date.toLocaleDateString(language, { weekday: 'short' }),
    date: date.toLocaleDateString(language, { day: 'numeric', month: 'short' }),
  };
}
