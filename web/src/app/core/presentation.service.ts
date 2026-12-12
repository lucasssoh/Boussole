import { Injectable, effect, signal } from '@angular/core';
import { storedValue, storeValue } from './local-preferences';

/** A step shown as written, or drawn as a canvas: each piece of its explanation a card, joined by arrows. */
export type SessionLayout = 'steps' | 'canvas';
export const SESSION_LAYOUTS: readonly SessionLayout[] = ['steps', 'canvas'];

/** A step by step shown one stage at a time, or as a canvas: every stage at once, side by side, joined by arrows. */
export type WalkthroughLayout = 'one' | 'canvas';
export const WALKTHROUGH_LAYOUTS: readonly WalkthroughLayout[] = ['one', 'canvas'];

/**
 * How a session is drawn, chosen in the settings and kept in this browser. Only the drawing
 * changes: the course and its format stay the same.
 */
@Injectable({ providedIn: 'root' })
export class PresentationService {
  readonly session = signal<SessionLayout>(storedValue('sessionLayout', SESSION_LAYOUTS, 'steps'));
  readonly walkthrough = signal<WalkthroughLayout>(storedValue('walkthroughLayout', WALKTHROUGH_LAYOUTS, 'one'));

  constructor() {
    effect(() => storeValue('sessionLayout', this.session()));
    effect(() => storeValue('walkthroughLayout', this.walkthrough()));
  }
}
