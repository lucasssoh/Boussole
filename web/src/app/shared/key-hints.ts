import { SCROLL_KEYS } from '../learn/scroll-keys';

/** The key that shows the letters once, when the learner has hidden them. It is never a label. */
export const SHOW_KEY = 'f';

/** Keys that are never a label: `f`, and `h` `j` `k` `l`, which scroll as in vim. */
export const RESERVED_KEYS = SHOW_KEY + Object.keys(SCROLL_KEYS).join('');

/**
 * The keys of the controls every step has, always the same, so that they are learnt like the
 * face of the button: `n`ext, `c`heck, `u` for a nudge, `a`fter in a step by step, `d`ocuments,
 * `m` for the landmarks, `q` for the Aside (a question), `r`eplay, `t` back to the track. Going back is the same key with Shift,
 * written in capitals: `N` Previous, `A` Before. Set on a control by `data-key="<role>"`.
 */
export const ROLE_KEYS = {
  next: 'n',
  previous: 'N',
  check: 'c',
  nudge: 'u',
  before: 'A',
  after: 'a',
  documents: 'd',
  landmarks: 'm',
  assistant: 'q',
  replay: 'r',
  track: 't',
} as const;
export type KeyRole = keyof typeof ROLE_KEYS;

/**
 * The parts of an answer (`data-key="part"`: choices, gaps, drop-down lists, fields) are
 * numbered in their order, the first always 1; so are the options of an open list.
 */
export const PART_KEYS = '1234567890';

/** Everything else in the step (links of the lesson, a pin, a copy button): these letters, in order. */
export const OTHER_KEYS = 'geioys';

/**
 * A step by step is reached in two keys when the step has several: `w` on the title of each one not
 * in focus brings the focus to it (`w`, or `w1`, `w2`… when there are several); `b` and `a` then
 * act on the one in focus, and what is inside it takes these letters, the same whatever is around.
 */
export const FOCUS_KEY = 'w';
export const INNER_KEYS = 'zxvp';

/** Every key a label may start with. */
const LABEL_KEYS = Object.values(ROLE_KEYS).join('') + PART_KEYS + OTHER_KEYS + FOCUS_KEY + INNER_KEYS;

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
 * enough; beyond, the last keys start two-key labels for the overflow only, as few of them as
 * needed (`9`, then `01`, `02`… for parts). A target past even those has no label.
 */
export function seriesLabels(count: number, keys: string): string[] {
  if (count <= keys.length) {
    return Array.from(keys.slice(0, count));
  }
  let prefixes = 1;
  while (prefixes < keys.length && keys.length - prefixes + prefixes * keys.length < count) {
    prefixes++;
  }
  const singles = Array.from(keys.slice(0, keys.length - prefixes));
  const doubles = Array.from(keys.slice(keys.length - prefixes)).flatMap((prefix) => Array.from(keys, (key) => prefix + key));
  const labels = [...singles, ...doubles];
  return Array.from({ length: count }, (_, index) => labels[index] ?? '');
}

/** The keys that bring the focus to the other step by steps: `w` alone, or `w1`, `w2`… */
export function focusLabels(count: number): string[] {
  return count === 1 ? [FOCUS_KEY] : seriesLabels(count, PART_KEYS).map((label) => (label === '' ? '' : FOCUS_KEY + label));
}

/** What a target is, for its key. */
export type TargetKind =
  | { kind: 'role'; role: KeyRole }
  | { kind: 'part' }
  | { kind: 'option' }
  | { kind: 'other' }
  /** Inside the step by step in focus. */
  | { kind: 'inner' }
  /** A step by step not in focus, to bring the focus to. */
  | { kind: 'focus' };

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
  const inner: number[] = [];
  const focus: number[] = [];
  kinds.forEach((kind, index) => {
    if (kind.kind === 'role' && !taken.has(kind.role)) {
      taken.add(kind.role);
      labels[index] = ROLE_KEYS[kind.role];
    } else if (kind.kind === 'part') {
      parts.push(index);
    } else if (kind.kind === 'option') {
      options.push(index);
    } else if (kind.kind === 'inner') {
      inner.push(index);
    } else if (kind.kind === 'focus') {
      focus.push(index);
    } else {
      others.push(index);
    }
  });
  const numbered = options.length > 0 ? options : parts;
  seriesLabels(numbered.length, PART_KEYS).forEach((label, n) => (labels[numbered[n]] = label));
  seriesLabels(others.length, OTHER_KEYS).forEach((label, n) => (labels[others[n]] = label));
  seriesLabels(inner.length, INNER_KEYS).forEach((label, n) => (labels[inner[n]] = label));
  focusLabels(focus.length).forEach((label, n) => (labels[focus[n]] = label));
  return labels;
}

/** The labels that still fit what has been typed; a capital is the key with Shift, never the same as the letter. */
export function matching(labels: readonly string[], typed: string): number[] {
  return labels.flatMap((label, index) => (label !== '' && label.startsWith(typed) ? [index] : []));
}

/** A label as it is shown: a capital, the key with Shift, as ⇧ and the letter. */
export function shownLabel(label: string): string {
  return label.replace(/[A-Z]/g, (letter) => '⇧' + letter);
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
  // With Shift, the key comes as a capital: it is its own key, so Shift+N never goes forward.
  const next = typed + (/^[A-Z]$/.test(key) ? key : key.toLowerCase());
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
  /** A choice of a question: its key sits inside it, at its right end, `right` and `middle` giving where. */
  inside: boolean;
  right: number;
  middle: number;
}

/**
 * The targets a learner can see and reach right now in `root`, in the order of the page. A control
 * of a role stays labelled while it waits (Next before the answer, dimmed): its key does not move.
 * Of the step by steps, only the one in focus (`focused`) shows its controls; each of the others
 * shows the key that brings the focus to it, on its title. What has scrolled under the bars, above
 * `top`, is out of sight: a control half under them has its key just below them.
 */
export function visibleTargets(root: ParentNode, focused: Element | null = null, top = 0): HintTarget[] {
  const found: HintTarget[] = [];
  for (const element of Array.from(root.querySelectorAll<HTMLElement>(HINT_TARGETS))) {
    // A control left out of the Tab order (the veil behind a panel) or out of the labels is no target.
    if (element.closest('[inert], [aria-hidden="true"], .key-hints') || element.matches('[tabindex="-1"], [data-key="none"]')) {
      continue;
    }
    const walkthrough = element.closest('.walkthrough');
    if (walkthrough && walkthrough !== focused) {
      continue;
    }
    const own = kindOf(element);
    const kind: TargetKind = walkthrough && own.kind === 'other' ? { kind: 'inner' } : own;
    const off = element.matches(':disabled, [aria-disabled="true"]');
    if (off && kind.kind !== 'role') {
      continue;
    }
    // A radio button or a checkbox is hidden behind its label: the label is what is seen.
    const choice = element instanceof HTMLInputElement && (element.type === 'radio' || element.type === 'checkbox');
    // A button of no size of its own is seen by what it holds.
    const anchor = (choice && element.labels?.[0]) || sized(element);
    const box = anchor.getBoundingClientRect();
    if (box.width === 0 || box.height === 0 || box.bottom < top + 12 || box.right < 0 || box.top > innerHeight || box.left > innerWidth) {
      continue;
    }
    if (getComputedStyle(anchor).visibility === 'hidden') {
      continue;
    }
    const probe = document.elementFromPoint(
      Math.min(Math.max(box.left + Math.min(box.width / 2, 12), 0), innerWidth - 1),
      Math.min(Math.max(box.top + box.height / 2, top), innerHeight - 1),
    );
    if (probe && !(anchor.contains(probe) || probe.contains(anchor))) {
      continue;
    }
    found.push({ element, kind, off, x: Math.max(box.left, 0), y: Math.max(box.top, top), inside: choice, right: box.right, middle: box.top + box.height / 2 });
  }
  for (const walkthrough of inView(root)) {
    const title = walkthrough.querySelector('.frame-title') ?? walkthrough;
    const box = title.getBoundingClientRect();
    const probe = document.elementFromPoint(Math.min(Math.max(box.left + 12, 0), innerWidth - 1), Math.min(Math.max(box.top + box.height / 2, 0), innerHeight - 1));
    // Under the Trail drawer or a panel, a step by step is out of reach.
    if (walkthrough !== focused && box.bottom > top + 12 && box.top < innerHeight && (!probe || walkthrough.contains(probe))) {
      found.push({ element: walkthrough, kind: { kind: 'focus' }, off: false, x: Math.max(box.left, 0), y: Math.max(box.top, top), inside: false, right: box.right, middle: box.top + box.height / 2 });
    }
  }
  return found;
}

/** The step by steps of `root` at least partly in the window, in their order. */
export function inView(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('.walkthrough')).filter((walkthrough) => {
    const box = walkthrough.getBoundingClientRect();
    return box.height > 0 && box.bottom > 0 && box.top < innerHeight;
  });
}

/** The step by step in focus: the same while it is in the window, else the first one in it. */
export function keepFocus<T>(current: T | null, shown: readonly T[]): T | null {
  return current !== null && shown.includes(current) ? current : (shown[0] ?? null);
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

/** Where the key of a choice sits: inside it, at its right end, in the middle of its height. */
export function insidePlace(right: number, middle: number, letters: number, width = innerWidth, height = innerHeight): { left: number; top: number } {
  return labelPlace(right - 12 - labelWidth(letters) + 6, middle - LABEL_HEIGHT / 2 + 7, letters, width, height);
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
