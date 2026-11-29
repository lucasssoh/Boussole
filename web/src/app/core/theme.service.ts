import { Injectable, computed, effect, signal } from '@angular/core';
import { storedValue, storeValue } from './local-preferences';

export type ThemeChoice = 'auto' | 'light' | 'dark';
export const THEME_CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark'];

/** The colour of the browser's bar, the ground of each theme. */
const BAR_COLOURS = { light: '#0b7a5f', dark: '#0b0d10' } as const;

/**
 * Brume by day, Nuit at night: a very dark ground for reading late without glare. Follows the
 * system unless the learner chose. The theme is set on the root element (`data-theme`) before
 * the app starts, by index.html, so that a night page never flashes white.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly choice = signal<ThemeChoice>(storedValue('theme', THEME_CHOICES, 'auto'));
  private readonly systemDark = signal(false);
  readonly resolved = computed<'light' | 'dark'>(() => {
    const choice = this.choice();
    return choice === 'auto' ? (this.systemDark() ? 'dark' : 'light') : choice;
  });

  constructor() {
    const query = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    if (query) {
      this.systemDark.set(query.matches);
      query.addEventListener('change', (event) => this.systemDark.set(event.matches));
    }
    effect(() => storeValue('theme', this.choice()));
    effect(() => {
      const theme = this.resolved();
      document.documentElement.setAttribute('data-theme', theme);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOURS[theme]);
    });
  }

  set(choice: ThemeChoice): void {
    this.choice.set(choice);
  }
}
