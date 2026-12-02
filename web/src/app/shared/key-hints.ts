import { SCROLL_KEYS } from '../learn/scroll-keys';

/** The key that shows the letters once, when the learner has hidden them. It is never a label. */
export const SHOW_KEY = 'f';

/** Keys that are never a label: `f`, and `h` `j` `k` `l`, which scroll as in vim. */
export const RESERVED_KEYS = SHOW_KEY + Object.keys(SCROLL_KEYS).join('');

/**
 * The keys of the controls every step has, always the same, so that they are learnt like the
 * face of the button: `n`ext, `p`revious, `c`heck, `u` for a nudge, `b`efore and `a`fter in a
 * step by step, `d`ocuments, `m` for the landmarks, `r`eplay. Set on a control by `data-key="<role>"`.
 */
export const ROLE_KEYS = {
  next: 'n',
  previous: 'p',
  check: 'c',
  nudge: 'u',
  before: 'b',
  after: 'a',
  documents: 'd',
  landmarks: 'm',
  replay: 'r',
} as const;
export type KeyRole = keyof typeof ROLE_KEYS;

/**
 * The parts of an answer (`data-key="part"`: choices, gaps, drop-down lists, fields) are
 * numbered in their order, the first always 1; so are the options of an open list.
 */
export const PART_KEYS = '1234567890';

/** Everything else in the step (links of the lesson, a pin, a copy button): these letters, in order. */
export const OTHER_KEYS = 'geiotyqwvxzs';

/** Every key a label may start with. */
const LABEL_KEYS = Object.values(ROLE_KEYS).join('') + PART_KEYS + OTHER_KEYS;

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
 * `count` labels from a series of keys, none the beginning of another: single keys while they are
 * enough; beyond, the last key starts two-key labels for the overflow only (`9`, then `01`, `02`…
 * for parts). A target past even those has no label.
 */
export function seriesLabels(count: number, keys: string): string[] {
  if (count <= keys.length) {
    return Array.from(keys.slice(0, count));
  }
  const prefix = keys[keys.length - 1];
  const labels = [...Array.from(keys.slice(0, -1)), ...Array.from(keys, (key) => prefix + key)];
  return Array.from({ length: count }, (_, index) => labels[index] ?? '');
}

/** What a target is, for its key. */
export type TargetKind = { kind: 'role'; role: KeyRole } | { kind: 'part' } | { kind: 'option' } | { kind: 'other' };

export function kindOf(element: Element): TargetKind {
  const key = element.getAttribute('data-key');
  if (key && key in ROLE_KEYS) {
    return { kind: 'role', role: key as KeyRole };
  }
  if (key === 'part') {
    return { kind: 'part' };
  }
  return element.getAttribute('role') === 'option' ? { kind: 'option' } : { kind: 'other' };
}

/**
 * The label of each target, in their order ('' for none): a role keeps its key whatever else is
 * shown (a second control of the same role joins the others); the parts take 1, 2, 3… in order;
 * an open list takes the numbers for its options, and the parts wait until it closes.
 */
export function assignKeys(kinds: readonly TargetKind[]): string[] {
  const labels: string[] = kinds.map(() => '');
  const taken = new Set<KeyRole>();
  const parts: number[] = [];
  const options: number[] = [];
  const others: number[] = [];
  kinds.forEach((kind, index) => {
    if (kind.kind === 'role' && !taken.has(kind.role)) {
      taken.add(kind.role);
      labels[index] = ROLE_KEYS[kind.role];
    } else if (kind.kind === 'part') {
      parts.push(index);
    } else if (kind.kind === 'option') {
      options.push(index);
    } else {
      others.push(index);
    }
  });
  const numbered = options.length > 0 ? options : parts;
  seriesLabels(numbered.length, PART_KEYS).forEach((label, n) => (labels[numbered[n]] = label));
  seriesLabels(others.length, OTHER_KEYS).forEach((label, n) => (labels[others[n]] = label));
  return labels;
}

/** The labels that still fit what has been typed. */
export function matching(labels: readonly string[], typed: string): number[] {
  const wanted = typed.toLowerCase();
  return labels.flatMap((label, index) => (label !== '' && label.startsWith(wanted) ? [index] : []));
}

/**
 * What a key does while the labels are shown: it narrows them (`typed`), presses a target
 * (`pick`), or is left to the page (`pass`), so that the arrow keys, Escape and the keys no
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
  if (key.length !== 1 || !LABEL_KEYS.includes(key.toLowerCase())) {
    return { kind: 'pass' };
  }
  if (RESERVED_KEYS.includes(key)) {
    // A scroll key keeps scrolling, even halfway through a two-key label.
    return { kind: 'pass' };
  }
  const next = typed + key.toLowerCase();
  const fits = matching(labels, next);
  if (fits.length === 0) {
    // A slip after a first key starts again; a key no label starts with is not ours.
    return typed === '' ? { kind: 'pass' } : { kind: 'typed', typed: '' };
  }
  const exact = fits.find((index) => labels[index] === next);
  return exact !== undefined ? { kind: 'pick', index: exact } : { kind: 'typed', typed: next };
}

/** A place to label: the element, what it is, whether it can be pressed now, and the corner the label sits on. */
export interface HintTarget {
  element: HTMLElement;
  kind: TargetKind;
  off: boolean;
  x: number;
  y: number;
}

/**
 * The targets a learner can see and reach right now in `root`, in the order of the page. A control
 * of a role stays labelled while it waits (Next before the answer, dimmed): its key does not move.
 */
export function visibleTargets(root: ParentNode): HintTarget[] {
  const found: HintTarget[] = [];
  for (const element of Array.from(root.querySelectorAll<HTMLElement>(HINT_TARGETS))) {
    // A control left out of the Tab order (the veil behind a panel) or out of the labels is no target.
    if (element.closest('[inert], [aria-hidden="true"], .key-hints') || element.matches('[tabindex="-1"], [data-key="none"]')) {
      continue;
    }
    const kind = kindOf(element);
    const off = element.matches(':disabled, [aria-disabled="true"]');
    if (off && kind.kind !== 'role') {
      continue;
    }
    // A radio button or a checkbox is hidden behind its label: the label is what is seen.
    const choice = element instanceof HTMLInputElement && (element.type === 'radio' || element.type === 'checkbox');
    // A button of no size of its own is seen by what it holds.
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
    found.push({ element, kind, off, x: Math.max(box.left, 0), y: Math.max(box.top, 0) });
  }
  return found;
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
