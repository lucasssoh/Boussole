import { Injectable, effect, signal } from '@angular/core';
import { storedValue, storeValue } from './local-preferences';

export type StepWidth = 'narrow' | 'wide' | 'full';
export const STEP_WIDTHS: readonly StepWidth[] = ['narrow', 'wide', 'full'];

/**
 * How wide a step is on a wide screen: narrow for short lines, wide by default, or the whole room
 * beside the Trail and the panel, so that long tables and chains show whole. Set on the root
 * element (`data-step-width`); the styles do the rest.
 */
@Injectable({ providedIn: 'root' })
export class StepWidthService {
  readonly choice = signal<StepWidth>(storedValue('stepWidth', STEP_WIDTHS, 'wide'));

  constructor() {
    effect(() => {
      storeValue('stepWidth', this.choice());
      document.documentElement.setAttribute('data-step-width', this.choice());
    });
  }

  set(choice: StepWidth): void {
    this.choice.set(choice);
  }
}
