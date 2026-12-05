import { ChangeDetectionStrategy, Component, OnDestroy, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { IconComponent } from './icon.component';

/**
 * The time of day in the header. In full screen the browser takes its own clock away with its
 * bars; this one stays, so a learner need not leave the session to know the time. It reads the
 * minute, and catches up after the tab was asleep because it always takes the current date.
 */
@Component({
  selector: 'app-clock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, IconComponent],
  template: `
    <time class="top-clock" [attr.datetime]="time()" [attr.aria-label]="'app.clock' | transloco: { time: time() }">
      <app-icon name="timer" [size]="16" />
      <span>{{ time() }}</span>
    </time>
  `,
})
export class ClockComponent implements OnDestroy {
  protected readonly time = signal(clockTime(new Date()));
  private readonly timer = setInterval(() => this.time.set(clockTime(new Date())), 1000);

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
