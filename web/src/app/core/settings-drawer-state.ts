import { Injectable, signal } from '@angular/core';

/** Whether the settings drawer is open, so that another part of the interface can open it. */
@Injectable({ providedIn: 'root' })
export class SettingsDrawerState {
  readonly open = signal(false);
  /** The Aside section is unfolded. */
  readonly asideOpen = signal(false);

  /** Opens the drawer on the Aside section. */
  showAside(): void {
    this.asideOpen.set(true);
    this.open.set(true);
  }
}
