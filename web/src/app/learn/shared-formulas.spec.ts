import { describe, expect, it } from 'vitest';
import { BlockView } from '../core/api';
import { SessionScreen } from './session-screens';
import { sharedFormulas } from './shared-formulas';

const screen = (...markdown: string[]): SessionScreen => ({ kind: 'explanation', part: 0, blocks: markdown.map((text): BlockView => ({ type: 'prose', markdown: text })) });

describe('sharedFormulas', () => {
  it('links a display formula to the other screens that show it, whatever its spacing', () => {
    const shared = sharedFormulas([
      screen('$$C_{\\max} \\le 2 - \\frac1m$$'),
      screen('Rien ici.'),
      screen('Encore :\n$$\nC_{\\max}\\le 2-\\frac1m\n$$'),
    ]);
    expect(shared.get(0)).toEqual([{ formula: 'C_{\\max} \\le 2 - \\frac1m', elsewhere: [2] }]);
    expect(shared.get(2)?.[0].elsewhere).toEqual([0]);
    expect(shared.has(1)).toBe(false);
  });

  it('finds formulas inside a step by step and ignores short ones and those shown once', () => {
    const walk: BlockView = { type: 'walkthrough', title: '', stages: [{ title: 'a', blocks: [{ type: 'prose', markdown: '$$E_k = E_{k-1} \\cup (E_{k-1}+p)$$' }] }], minutes: 1 };
    const shared = sharedFormulas([
      { kind: 'example', part: 0, blocks: [walk] },
      screen('$$E_k = E_{k-1} \\cup (E_{k-1}+p)$$ et $$x=1$$'),
      screen('$$x=1$$ $$a+b+c+d+e+f$$'),
    ]);
    expect(shared.get(0)).toEqual([{ formula: 'E_k = E_{k-1} \\cup (E_{k-1}+p)', elsewhere: [1] }]);
    expect(shared.get(2)).toBeUndefined();
  });
});
