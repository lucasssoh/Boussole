import { Injectable, computed, signal } from '@angular/core';
import { storeValue, storedText } from '../core/local-preferences';

/** The narrowest the panel goes: a document or the Aside still reads at this width. */
export const PANEL_MIN = 320;
/** The share of the window the panel may take at most: the step keeps the rest. */
export const PANEL_MAX_SHARE = 0.7;

/** The narrowest the step goes beside the panel: its text and its buttons still fit. */
export const STEP_MIN = 400;

/**
 * A width the panel can take: at least its narrowest; at most seven tenths of the window, and
 * never so wide that the step beside it gets narrower than its own narrowest (`room` is the width
 * the panel and the step share).
 */
export function clampPanelWidth(width: number, windowWidth: number, room = windowWidth): number {
  const widest = Math.max(PANEL_MIN, Math.min(Math.round(windowWidth * PANEL_MAX_SHARE), Math.round(room - STEP_MIN)));
  return Math.min(widest, Math.max(PANEL_MIN, Math.round(width)));
}

/**
 * The width of the right panel (documents, landmarks, the Aside), as the learner sets it by its
 * grip and kept in this browser. Unset, the page gives it its own width.
 */
@Injectable({ providedIn: 'root' })
export class PanelWidth {
  readonly width = signal<number | null>(PanelWidth.stored());
  /** While the learner drags the grip: the columns follow at once, without their slide. */
  readonly dragging = signal(false);
  readonly css = computed(() => (this.width() === null ? null : `${this.width()}px`));

  /** `room`: the width the panel and the step share, when the page knows it. */
  set(width: number, room?: number): void {
    this.width.set(clampPanelWidth(width, window.innerWidth, room));
  }

  keep(): void {
    storeValue('panelWidth', this.width() === null ? '' : String(this.width()));
  }

  reset(): void {
    this.width.set(null);
    this.keep();
  }

  private static stored(): number | null {
    const value = Number.parseInt(storedText('panelWidth'), 10);
    return Number.isFinite(value) && value >= PANEL_MIN ? value : null;
  }
}
