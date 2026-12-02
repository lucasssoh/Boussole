import { Injectable, effect, signal } from '@angular/core';
import { storedValue, storeValue } from './local-preferences';

export type KeyHintsChoice = 'shown' | 'hidden';
export const KEY_HINTS_CHOICES: readonly KeyHintsChoice[] = ['shown', 'hidden'];

/** Whether the keys show on the buttons of a step, kept in this browser. Shown unless the learner hides them. */
@Injectable({ providedIn: 'root' })
export class KeyHintsService {
  readonly choice = signal<KeyHintsChoice>(storedValue('keyHints', KEY_HINTS_CHOICES, 'shown'));

  constructor() {
    effect(() => storeValue('keyHints', this.choice()));
  }

  set(choice: KeyHintsChoice): void {
    this.choice.set(choice);
  }
}
