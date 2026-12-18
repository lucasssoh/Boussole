import { Injectable, effect, signal } from '@angular/core';
import { storedValue, storeValue } from './local-preferences';

export type KeyHintsChoice = 'keyboard' | 'shown' | 'hidden';
export const KEY_HINTS_CHOICES: readonly KeyHintsChoice[] = ['keyboard', 'shown', 'hidden'];

/**
 * Whether the keys show on the buttons of a step, kept in this browser: from the first key typed
 * until the mouse is used again, unless the learner wants them always or never. A learner who had
 * hidden them before this choice existed keeps them hidden.
 */
@Injectable({ providedIn: 'root' })
export class KeyHintsService {
  readonly choice = signal<KeyHintsChoice>(storedValue('keyHintsMode', KEY_HINTS_CHOICES,
    storedValue('keyHints', ['shown', 'hidden'] as const, 'shown') === 'hidden' ? 'hidden' : 'keyboard'));

  constructor() {
    effect(() => storeValue('keyHintsMode', this.choice()));
  }

  set(choice: KeyHintsChoice): void {
    this.choice.set(choice);
  }
}
