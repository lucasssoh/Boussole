import { describe, expect, it } from 'vitest';
import { BlockView } from '../../core/api';
import { CHANGED, cellsOf, markChanges } from './stage-changes';

const table = (markdown: string): BlockView => ({ type: 'prose', markdown });

describe('markChanges', () => {
  it('lights the cells that changed and the rows that were not there', () => {
    const before = [table('| Machine | Charge |\n|---|---|\n| $M_1$ | 11 |\n| $M_2$ | 11 |')];
    const after = [table('| Machine | Charge |\n|---|---|\n| $M_1$ | 14 |\n| $M_2$ | 11 |\n| total | 25 |')];
    const [marked] = markChanges(before, after);
    expect(marked.type === 'prose' && marked.markdown).toBe(
      `| Machine | Charge |\n|---|---|\n| $M_1$ | ${CHANGED}14 |\n| $M_2$ | 11 |\n| ${CHANGED}total | ${CHANGED}25 |`,
    );
  });

  it('leaves a table with another header, a first stage and a table the author marked', () => {
    const before = [table('| a | b |\n|---|---|\n| 1 | 2 |')];
    expect(markChanges(before, [table('| c | d |\n|---|---|\n| 1 | 3 |')])[0]).toEqual(table('| c | d |\n|---|---|\n| 1 | 3 |'));
    expect(markChanges([], before)[0]).toBe(before[0]);
    const authored = table('| a | b |\n|---|---|\n| 1 | :mark[3]{as=enter} |');
    expect(markChanges(before, [authored])[0]).toBe(authored);
  });

  it('splits a row at its bars, not inside a formula nor an escaped one', () => {
    expect(cellsOf('| $a|b$ | x \\| y | z |').map((cell) => cell.trim())).toEqual(['$a|b$', 'x \\| y', 'z']);
  });
});
