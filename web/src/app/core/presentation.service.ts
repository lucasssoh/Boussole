import { Injectable, effect, signal } from '@angular/core';
import { storedValue, storeValue } from './local-preferences';

/** A step shown as written, or drawn as a canvas: each piece of its explanation a card, joined by arrows. */
export type SessionLayout = 'steps' | 'canvas';
export const SESSION_LAYOUTS: readonly SessionLayout[] = ['steps', 'canvas'];

/**
 * How a step is drawn, chosen in the settings and kept in this browser. A step by step follows the
 * same choice. Only the drawing changes: the course and its format stay the same. An older
 * separate "step by step" preference may still sit in this browser; it is left unread.
 */
@Injectable({ providedIn: 'root' })
export class PresentationService {
  readonly session = signal<SessionLayout>(storedValue('sessionLayout', SESSION_LAYOUTS, 'steps'));

  constructor() {
    effect(() => storeValue('sessionLayout', this.session()));
  }
}
