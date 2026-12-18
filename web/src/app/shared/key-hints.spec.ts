import { SCROLL_KEYS } from '../learn/scroll-keys';
import { FOCUS_KEY, INNER_KEYS, OTHER_KEYS, PART_KEYS, RESERVED_KEYS, ROLE_KEYS, SHOW_KEY, focusLabels, keepFocus, TargetKind, activate, assignKeys, hintStep, insidePlace, kindOf, labelPlace, labelWidth, matching, seriesLabels, shownLabel } from './key-hints';

const role = (name: keyof typeof ROLE_KEYS): TargetKind => ({ kind: 'role', role: name });
const part: TargetKind = { kind: 'part' };
const option: TargetKind = { kind: 'option' };
const other: TargetKind = { kind: 'other' };
const inner: TargetKind = { kind: 'inner' };
const focus: TargetKind = { kind: 'focus' };

describe('key hints', () => {
  it('give each role its own key, never the key that shows the labels nor a part or other key', () => {
    const keys = Object.values(ROLE_KEYS);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of [...keys, ...OTHER_KEYS, ...PART_KEYS]) {
      expect(key).not.toBe(SHOW_KEY);
    }
    for (const key of keys) {
      expect(OTHER_KEYS).not.toContain(key);
    }
  });

  it('give a nudge U and the landmarks M', () => {
    expect(ROLE_KEYS.nudge).toBe('u');
    expect(ROLE_KEYS.landmarks).toBe('m');
  });

  it('give the Aside Q, a key the step by step controls no longer use', () => {
    expect(ROLE_KEYS.assistant).toBe('q');
    expect(INNER_KEYS).not.toContain('q');
    expect(assignKeys([role('assistant'), other])).toEqual(['q', 'g']);
  });

  it('give the way back to the track T, a key no series uses', () => {
    expect(ROLE_KEYS.track).toBe('t');
    expect(assignKeys([role('track'), other, role('next')])).toEqual(['t', 'g', 'n']);
    expect(OTHER_KEYS + INNER_KEYS + FOCUS_KEY + PART_KEYS + RESERVED_KEYS).not.toContain('t');
  });

  it('never use F or the scroll keys h j k l in a label, even past the overflow', () => {
    expect(RESERVED_KEYS).toBe('f' + Object.keys(SCROLL_KEYS).join(''));
    const kinds: TargetKind[] = [
      ...Array(40).fill(other), ...Array(30).fill(part),
      ...(Object.keys(ROLE_KEYS) as (keyof typeof ROLE_KEYS)[]).map(role),
    ];
    for (const label of assignKeys(kinds)) {
      for (const key of RESERVED_KEYS) {
        expect(label).not.toContain(key);
      }
    }
  });

  it('leave the scroll keys to the page, even halfway through a label', () => {
    for (const key of Object.keys(SCROLL_KEYS)) {
      expect(hintStep(['n', 'sg'], '', key)).toEqual({ kind: 'pass' });
      expect(hintStep(['n', 'sg'], 's', key)).toEqual({ kind: 'pass' });
    }
  });

  it('keep the key of a role whatever else is on the step', () => {
    const alone = assignKeys([role('previous'), role('next')]);
    const crowded = assignKeys([other, other, part, part, part, role('check'), role('nudge'), other, role('previous'), role('next')]);
    expect(alone).toEqual(['N', 'n']);
    expect(crowded.slice(-2)).toEqual(['N', 'n']);
    expect(crowded[5]).toBe('c');
    expect(crowded[6]).toBe('u');
  });

  it('number the parts of an answer from 1 in their order, and the rest with letters in theirs', () => {
    expect(assignKeys([other, part, role('check'), part, other, part])).toEqual(['g', '1', 'c', '2', 'e', '3']);
  });

  it('give the numbers to the options of an open list, the parts waiting', () => {
    expect(assignKeys([part, part, option, option, role('next')])).toEqual(['', '', '1', '2', 'n']);
  });

  it('put no key twice on a step, and none the beginning of another', () => {
    const kinds: TargetKind[] = [
      ...Array(14).fill(part), ...Array(20).fill(other),
      role('next'), role('previous'), role('check'), role('next'),
    ];
    const labels = assignKeys(kinds).filter((label) => label !== '');
    expect(new Set(labels).size).toBe(labels.length);
    for (const a of labels) {
      expect(labels.filter((b) => b !== a && b.startsWith(a))).toEqual([]);
    }
  });

  it('reach a step by step in two keys: w brings the focus, then the same keys inside it', () => {
    expect(focusLabels(1)).toEqual([FOCUS_KEY]);
    expect(focusLabels(2)).toEqual(['w1', 'w2']);
    const first = assignKeys([role('before'), role('after'), inner, inner, focus, role('next')]);
    expect(first).toEqual(['A', 'a', INNER_KEYS[0], INNER_KEYS[1], 'w', 'n']);
    // The same step by step with more around it: its keys do not move.
    const crowded = assignKeys([other, other, part, focus, role('before'), role('after'), inner, inner, focus, other, role('next')]);
    expect([crowded[4], crowded[5], crowded[6], crowded[7]]).toEqual(['A', 'a', INNER_KEYS[0], INNER_KEYS[1]]);
    expect([crowded[3], crowded[8]]).toEqual(['w1', 'w2']);
  });

  it('keep the focus on a step by step while it is in the window, else on the first in it', () => {
    expect(keepFocus('b', ['a', 'b'])).toBe('b');
    expect(keepFocus('c', ['a', 'b'])).toBe('a');
    expect(keepFocus(null, ['a'])).toBe('a');
    expect(keepFocus('a', [])).toBeNull();
  });

  it('keep the series of keys apart, so that no label starts another', () => {
    const series = [Object.values(ROLE_KEYS).join(''), PART_KEYS, OTHER_KEYS, FOCUS_KEY, INNER_KEYS];
    const all = series.join('');
    expect(new Set(all).size).toBe(all.length);
  });

  it('a second control of a role joins the others', () => {
    expect(assignKeys([role('check'), role('check')])).toEqual(['c', 'g']);
  });

  it('use two keys for the overflow only', () => {
    expect(seriesLabels(3, PART_KEYS)).toEqual(['1', '2', '3']);
    expect(seriesLabels(10, PART_KEYS)).toEqual(Array.from(PART_KEYS));
    const twelve = seriesLabels(12, PART_KEYS);
    expect(twelve.slice(0, 9)).toEqual(Array.from('123456789'));
    expect(twelve.slice(9)).toEqual(['01', '02', '03']);
    const thirty = seriesLabels(30, PART_KEYS);
    expect(thirty.every((label) => label !== '')).toBe(true);
    expect(new Set(thirty).size).toBe(30);
    for (const a of thirty) {
      expect(thirty.filter((b) => b !== a && b.startsWith(a))).toEqual([]);
    }
    expect(seriesLabels(101, PART_KEYS).filter((label) => label === '').length).toBe(1);
  });

  it('read the role of a control from data-key', () => {
    const element = (html: string) => Object.assign(document.createElement('div'), { innerHTML: html }).firstElementChild!;
    expect(kindOf(element('<button data-key="next"></button>'))).toEqual(role('next'));
    expect(kindOf(element('<input data-key="part" />'))).toEqual(part);
    expect(kindOf(element('<li role="option"></li>'))).toEqual(option);
    expect(kindOf(element('<a href="#"></a>'))).toEqual(other);
  });

  it('keep the labels that fit what is typed', () => {
    const labels = ['1', '01', '02', 'n'];
    expect(matching(labels, '0')).toEqual([1, 2]);
    expect(matching(['', 'g'], '')).toEqual([1]);
  });

  it('pick on the last key, narrow before, leave to the page a key that fits nothing', () => {
    const labels = ['n', 'N', '1', '01', '02'];
    expect(hintStep(labels, '', 'n')).toEqual({ kind: 'pick', index: 0 });
    expect(hintStep(labels, '', 'N')).toEqual({ kind: 'pick', index: 1 });
    expect(hintStep(labels, '', '1')).toEqual({ kind: 'pick', index: 2 });
    expect(hintStep(labels, '', '0')).toEqual({ kind: 'typed', typed: '0' });
    expect(hintStep(labels, '0', '2')).toEqual({ kind: 'pick', index: 4 });
    expect(hintStep(labels, '', 'c')).toEqual({ kind: 'pass' });
    expect(hintStep(labels, '', SHOW_KEY)).toEqual({ kind: 'pass' });
    expect(hintStep(labels, '', 'ArrowRight')).toEqual({ kind: 'pass' });
  });

  it('take Shift as a key of its own: Shift+N goes back, and never forward when there is no way back', () => {
    expect(hintStep(['n'], '', 'N')).toEqual({ kind: 'pass' });
    expect(hintStep(['a', 'A'], '', 'A')).toEqual({ kind: 'pick', index: 1 });
    expect(shownLabel('N')).toBe('⇧N');
    expect(shownLabel('w1')).toBe('w1');
  });

  it('start again after a slip', () => {
    expect(hintStep(['01', '02'], '0', 'n')).toEqual({ kind: 'typed', typed: '' });
  });

  it('take back a key on Backspace and all of them on Escape, else leave both keys to the page', () => {
    const labels = ['01', '02'];
    expect(hintStep(labels, '0', 'Escape')).toEqual({ kind: 'typed', typed: '' });
    expect(hintStep(labels, '0', 'Backspace')).toEqual({ kind: 'typed', typed: '' });
    expect(hintStep(labels, '', 'Escape')).toEqual({ kind: 'pass' });
    expect(hintStep(labels, '', 'Backspace')).toEqual({ kind: 'pass' });
  });

  it('put a label over the corner of its target, inside the window', () => {
    expect(labelPlace(100, 50, 1, 800, 600)).toEqual({ left: 94, top: 43 });
    expect(labelPlace(0, 0, 1, 800, 600)).toEqual({ left: 2, top: 2 });
    expect(labelPlace(799, 599, 2, 800, 600)).toEqual({ left: 800 - labelWidth(2) - 2, top: 600 - 18 - 2 });
  });

  it('put the key of a choice inside it, at its right end, in the middle of its height', () => {
    const place = insidePlace(500, 100, 1, 800, 600);
    expect(place.left + labelWidth(1)).toBe(500 - 12);
    expect(place.top + 18 / 2).toBe(100);
  });

  it('give the cursor to a field and press the rest', () => {
    const field = document.createElement('input');
    const button = document.createElement('button');
    const pressed = vi.fn();
    button.addEventListener('click', pressed);
    document.body.append(field, button);
    activate(field);
    expect(document.activeElement).toBe(field);
    activate(button);
    expect(pressed).toHaveBeenCalledTimes(1);
    field.remove();
    button.remove();
  });
});
