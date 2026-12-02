/** How far the screen may be moved sideways: from `min` (moved left) to `max` (moved right), 0 when all fits. */
export interface PanRange {
  min: number;
  max: number;
}

export function clampPan(offset: number, range: PanRange): number {
  return Math.min(Math.max(offset, range.min), range.max);
}

/** What may be wider than the text. */
const WIDE = 'table, pre, img, svg, video, iframe, .katex-display, .walkthrough, .graph-block';

/**
 * The range that brings every wide piece of the screen into the view, measured as if the screen
 * were not moved (`offset` is taken back out). A piece inside a box that scrolls or clips it is
 * already reachable there, and does not count.
 */
export function panRange(screen: HTMLElement, view: DOMRect, offset: number): PanRange {
  let left = view.left;
  let right = view.right;
  for (const piece of Array.from(screen.querySelectorAll<HTMLElement>(WIDE))) {
    if (clippedWithin(piece, screen)) {
      continue;
    }
    const box = piece.getBoundingClientRect();
    if (box.width === 0) {
      continue;
    }
    left = Math.min(left, box.left - offset);
    right = Math.max(right, box.right - offset);
  }
  return { min: Math.min(0, view.right - right), max: Math.max(0, view.left - left) };
}

function clippedWithin(element: HTMLElement, stop: HTMLElement): boolean {
  for (let box = element.parentElement; box && box !== stop; box = box.parentElement) {
    if (getComputedStyle(box).overflowX !== 'visible') {
      return true;
    }
  }
  return false;
}

/** A wheel or two-finger move mostly sideways, not a zoom (Ctrl + wheel, a pinch). */
export function sideways(event: WheelEvent): boolean {
  return !event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY);
}

/**
 * Whether something between the target and `stop` scrolls sideways by itself in that direction
 * (a wide table on a phone, a code block, the map of a track): it keeps the gesture.
 */
export function scrollsByItself(target: EventTarget | null, stop: Element | null, deltaX: number): boolean {
  for (let box = target instanceof Element ? target : null; box && box !== stop; box = box.parentElement) {
    if (box.scrollWidth > box.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(box).overflowX)) {
      const room = deltaX > 0 ? box.scrollWidth - box.clientWidth - box.scrollLeft : box.scrollLeft;
      if (room > 1) {
        return true;
      }
    }
  }
  return false;
}

/** Pixels of a wheel event, whatever its unit (Firefox may count lines). */
export function wheelPixels(delta: number, mode: number): number {
  return mode === 1 ? delta * 16 : mode === 2 ? delta * 400 : delta;
}
