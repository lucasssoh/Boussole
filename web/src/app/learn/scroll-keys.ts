import { typingIn } from './arrow-keys';

/**
 * The keys that scroll, as in vim: `j` down, `k` up, `h` left, `l` right. They are never the key
 * of a button (key-hints.ts leaves them out).
 */
export const SCROLL_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  j: [0, 1],
  k: [0, -1],
  h: [-1, 0],
  l: [1, 0],
};

/** The direction a key scrolls, or null: not a scroll key, a shortcut, or typed in a field. */
export function scrollDirection(event: KeyboardEvent): readonly [number, number] | null {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.isComposing || typingIn(event.target)) {
    return null;
  }
  return SCROLL_KEYS[event.key] ?? null;
}

/** How far a press goes: a third of what is seen; held down, a little at each repeat. */
export function scrollStep(visible: number, repeat: boolean): number {
  return Math.round(repeat ? visible / 15 : visible / 3);
}

/** The largest box of `root` (itself included) that scrolls along that axis, or null. */
export function scrollableIn(root: Element, axis: 'x' | 'y'): HTMLElement | null {
  let best: HTMLElement | null = null;
  let area = 0;
  for (const box of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (!(box instanceof HTMLElement)) {
      continue;
    }
    const overflow = getComputedStyle(box)[axis === 'y' ? 'overflowY' : 'overflowX'];
    const more = axis === 'y' ? box.scrollHeight > box.clientHeight + 1 : box.scrollWidth > box.clientWidth + 1;
    if (more && (overflow === 'auto' || overflow === 'scroll') && box.clientWidth * box.clientHeight > area) {
      best = box;
      area = box.clientWidth * box.clientHeight;
    }
  }
  return best;
}
