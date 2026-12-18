import { Injectable, signal } from '@angular/core';

/**
 * The search and the settings of the header, opened from elsewhere too: in a session, the header
 * gives way to the bar of the session, whose menu opens them.
 */
@Injectable({ providedIn: 'root' })
export class HeaderTools {
  /** Counts the times the search was asked for; the search opens at each. */
  readonly searchAsked = signal(0);
  readonly settingsOpen = signal(false);

  openSearch(): void {
    this.searchAsked.update((count) => count + 1);
  }

  openSettings(): void {
    this.settingsOpen.set(true);
  }
}
