/** How long a scroll decided by Boussole lasts: long enough to follow with the eye, short enough not to wait for. */
export const GLIDE_MS = 200;

/** Where a glide stands after some time: fast at first, then slowing down to its end. */
export function glideAt(from: number, to: number, elapsed: number): number {
  const left = 1 - Math.min(1, Math.max(0, elapsed / GLIDE_MS));
  return to - (to - from) * left ** 3;
}

const running = new WeakMap<Element, () => void>();

/**
 * Scrolls a box to a height in {@link GLIDE_MS}, where the smooth scroll of a browser takes up to a
 * second. The learner keeps the last word: the wheel, a finger or a key stops it where it is. At
 * once when motion is reduced.
 */
export function glideTo(box: Element, top: number): void {
  running.get(box)?.();
  const from = box.scrollTop;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || Math.abs(top - from) < 1) {
    box.scrollTo({ top, behavior: 'instant' });
    return;
  }
  let frame = 0;
  const stopping = new AbortController();
  const stop = () => {
    cancelAnimationFrame(frame);
    stopping.abort();
    running.delete(box);
  };
  for (const taken of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    addEventListener(taken, stop, { passive: true, signal: stopping.signal });
  }
  const start = performance.now();
  const step = (now: number) => {
    box.scrollTo({ top: glideAt(from, top, now - start), behavior: 'instant' });
    if (now - start < GLIDE_MS) {
      frame = requestAnimationFrame(step);
    } else {
      stop();
    }
  };
  running.set(box, stop);
  frame = requestAnimationFrame(step);
}

/** Glides the page until an element shows, where `scrollIntoView` would put it. */
export function glideIntoView(element: Element, block: ScrollLogicalPosition): void {
  const page = document.scrollingElement ?? document.documentElement;
  const from = page.scrollTop;
  // The browser works out the place, margins included; nothing is painted before the page is back.
  element.scrollIntoView({ block, behavior: 'instant' });
  const top = page.scrollTop;
  page.scrollTo({ top: from, behavior: 'instant' });
  glideTo(page, top);
}
