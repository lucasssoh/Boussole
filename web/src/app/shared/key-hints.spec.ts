import { HINT_LETTERS, activate, hintLabels, hintStep, labelPlace, labelWidth, matching } from './key-hints';

describe('key hints', () => {
  it('use single letters while they are enough', () => {
    expect(hintLabels(3)).toEqual(['a', 's', 'd']);
    expect(new Set(hintLabels(HINT_LETTERS.length)).size).toBe(HINT_LETTERS.length);
  });

  it('use labels of one length, none the beginning of another, beyond that', () => {
    const labels = hintLabels(40);
    expect(new Set(labels).size).toBe(40);
    expect(labels.every((label) => label.length === 2)).toBe(true);
    for (const a of labels) {
      expect(labels.filter((b) => b !== a && b.startsWith(a))).toEqual([]);
    }
  });

  it('keep the labels that fit what is typed', () => {
    const labels = hintLabels(40);
    expect(matching(labels, 'a').length).toBe(HINT_LETTERS.length);
    expect(matching(labels, 'AS')).toEqual([1]);
  });

  it('pick on the last letter, narrow before, leave to the page a key that fits nothing', () => {
    const labels = hintLabels(40);
    expect(hintStep(labels, '', 'a')).toEqual({ kind: 'typed', typed: 'a' });
    expect(hintStep(labels, 'a', 's')).toEqual({ kind: 'pick', index: 1 });
    expect(hintStep(labels, '', 'A')).toEqual({ kind: 'typed', typed: 'a' });
    expect(hintStep(hintLabels(3), '', 'd')).toEqual({ kind: 'pick', index: 2 });
    expect(hintStep(hintLabels(3), '', 'q')).toEqual({ kind: 'pass' });
    expect(hintStep(labels, '', '1')).toEqual({ kind: 'pass' });
    expect(hintStep(labels, '', 'ArrowRight')).toEqual({ kind: 'pass' });
    expect(hintStep(labels, 'a', 'ArrowRight')).toEqual({ kind: 'pass' });
  });

  it('start again after a slip', () => {
    const labels = hintLabels(30);
    expect(hintStep(labels, 's', 'z')).toEqual({ kind: 'typed', typed: '' });
  });

  it('take back a letter on Backspace and all of them on Escape, else leave both keys to the page', () => {
    const labels = hintLabels(40);
    expect(hintStep(labels, 'a', 'Escape')).toEqual({ kind: 'typed', typed: '' });
    expect(hintStep(labels, 'a', 'Backspace')).toEqual({ kind: 'typed', typed: '' });
    expect(hintStep(labels, '', 'Escape')).toEqual({ kind: 'pass' });
    expect(hintStep(labels, '', 'Backspace')).toEqual({ kind: 'pass' });
  });

  it('put a label over the corner of its target, inside the window', () => {
    expect(labelPlace(100, 50, 1, 800, 600)).toEqual({ left: 94, top: 43 });
    expect(labelPlace(0, 0, 1, 800, 600)).toEqual({ left: 2, top: 2 });
    expect(labelPlace(799, 599, 2, 800, 600)).toEqual({ left: 800 - labelWidth(2) - 2, top: 600 - 18 - 2 });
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
