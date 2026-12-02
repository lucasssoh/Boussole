/** The letters of the labels, the home row first. */
export const HINT_LETTERS = 'asdfghjklqwertyuiopzxcvbnm';

/** The key that shows the letters once, when the learner has hidden them. */
export const SHOW_KEY = 'f';

/** What a label can be put on: what a learner would click, tap or type in. */
export const HINT_TARGETS = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="option"]',
  '[role="tab"]',
  '[contenteditable]:not([contenteditable="false"])',
].join(',');

/**
 * `count` labels, none the beginning of another, so that the last letter typed always settles
 * which target is meant: single letters while they are enough, then all of the same length.
 */
export function hintLabels(count: number, letters = HINT_LETTERS): string[] {
  let length = 1;
  while (letters.length ** length < count) {
    length++;
  }
  const labels: string[] = [];
  for (let n = 0; n < count; n++) {
    let rest = n;
    let label = '';
    for (let place = 0; place < length; place++) {
      label = letters[rest % letters.length] + label;
      rest = Math.floor(rest / letters.length);
    }
    labels.push(label);
  }
  return labels;
}

/** The labels that still fit what has been typed. */
export function matching(labels: readonly string[], typed: string): number[] {
  const wanted = typed.toLowerCase();
  return labels.flatMap((label, index) => (label.startsWith(wanted) ? [index] : []));
}

/**
 * What a key does while the labels are shown: it narrows them (`typed`), presses a target
 * (`pick`), or is left to the page (`pass`), so that the arrow keys, Escape and the letters no
 * label starts with keep doing what they did.
 */
export type HintStep = { kind: 'typed'; typed: string } | { kind: 'pick'; index: number } | { kind: 'pass' };

export function hintStep(labels: readonly string[], typed: string, key: string): HintStep {
  if (key === 'Escape') {
    return typed === '' ? { kind: 'pass' } : { kind: 'typed', typed: '' };
  }
  if (key === 'Backspace') {
    return typed === '' ? { kind: 'pass' } : { kind: 'typed', typed: typed.slice(0, -1) };
  }
  if (key.length !== 1 || !HINT_LETTERS.includes(key.toLowerCase())) {
    return { kind: 'pass' };
  }
  const next = typed + key.toLowerCase();
  const fits = matching(labels, next);
  if (fits.length === 0) {
    // A slip after a first letter starts again; a letter no label starts with is not ours.
    return typed === '' ? { kind: 'pass' } : { kind: 'typed', typed: '' };
  }
  const exact = fits.find((index) => labels[index] === next);
  return exact !== undefined ? { kind: 'pick', index: exact } : { kind: 'typed', typed: next };
}

/** A place to label: the element, and the corner of the box the label sits on. */
export interface HintTarget {
  element: HTMLElement;
  x: number;
  y: number;
}

/** The targets a learner can see and reach right now, top to bottom, left to right. */
export function visibleTargets(root: ParentNode = document): HintTarget[] {
  const found: HintTarget[] = [];
  for (const element of Array.from(root.querySelectorAll<HTMLElement>(HINT_TARGETS))) {
    // A control left out of the Tab order (the veil behind a panel, closed by a click anywhere) is no target either.
    if (element.closest('[inert], [aria-hidden="true"], .key-hints') || element.matches(':disabled, [aria-disabled="true"], [tabindex="-1"]')) {
      continue;
    }
    // A radio button or a checkbox is hidden behind its label: the label is what is seen.
    const choice = element instanceof HTMLInputElement && (element.type === 'radio' || element.type === 'checkbox');
    // A button of no size of its own (a node of the Trail, placed by its centre) is seen by what it holds.
    const anchor = (choice && element.labels?.[0]) || sized(element);
    const box = anchor.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || box.bottom < 0 || box.right < 0 || box.top > innerHeight || box.left > innerWidth) {
      continue;
    }
    if (getComputedStyle(anchor).visibility === 'hidden') {
      continue;
    }
    const probe = document.elementFromPoint(
      Math.min(Math.max(box.left + Math.min(box.width / 2, 12), 0), innerWidth - 1),
      Math.min(Math.max(box.top + box.height / 2, 0), innerHeight - 1),
    );
    if (probe && !(anchor.contains(probe) || probe.contains(anchor))) {
      continue;
    }
    found.push({ element, x: Math.max(box.left, 0), y: Math.max(box.top, 0) });
  }
  return found.sort((a, b) => Math.round(a.y / 8) - Math.round(b.y / 8) || a.x - b.x);
}

/** The element itself if it has a size, else the first thing inside it that has one. */
function sized(element: HTMLElement): HTMLElement {
  const box = element.getBoundingClientRect();
  if (box.width > 0 && box.height > 0) {
    return element;
  }
  for (const inner of Array.from(element.querySelectorAll<HTMLElement>('*'))) {
    const innerBox = inner.getBoundingClientRect();
    if (innerBox.width > 0 && innerBox.height > 0) {
      return inner;
    }
  }
  return element;
}

/** The size of a label, in pixels, close enough to keep it inside the window. */
export const LABEL_HEIGHT = 18;
export function labelWidth(letters: number): number {
  return 10 + 8 * letters;
}

/** Where a label goes: just over the top left corner of its target, never out of the window. */
export function labelPlace(x: number, y: number, letters: number, width = innerWidth, height = innerHeight): { left: number; top: number } {
  const clamp = (value: number, max: number) => Math.round(Math.min(Math.max(value, 2), Math.max(max, 2)));
  return {
    left: clamp(x - 6, width - labelWidth(letters) - 2),
    top: clamp(y - 7, height - LABEL_HEIGHT - 2),
  };
}

/** Does what the learner would: a field takes the cursor, a drop-down opens, the rest is pressed. */
export function activate(element: HTMLElement): void {
  if (element instanceof HTMLTextAreaElement || element.isContentEditable
    || (element instanceof HTMLInputElement && !['radio', 'checkbox', 'button', 'submit', 'reset'].includes(element.type))) {
    element.focus();
  } else if (element instanceof HTMLSelectElement) {
    element.focus();
    try {
      element.showPicker();
    } catch {
      // A browser without showPicker: the focused select opens with Space.
    }
  } else {
    element.focus({ preventScroll: true });
    element.click();
  }
}
