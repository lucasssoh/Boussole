import { describe, expect, it } from 'vitest';
import { BlockView } from '../../core/api';
import { fixedTable, stateAt, tableFits } from './fixed-table';

const text = (markdown: string): BlockView => ({ type: 'prose', markdown });
const table = (cell: string, header = '| M | charge |'): BlockView => text(`${header}\n|---|---|\n| 1 | ${cell} |`);

describe('fixedTable', () => {
  it('sets apart the states of one table from the text of the stages', () => {
    const fixed = fixedTable([[text('On place J1.'), table('3')], [text('On place J2.'), table('5')]]);
    expect(fixed?.texts).toEqual([[text('On place J1.')], [text('On place J2.')]]);
    expect(fixed?.states).toEqual([{ stage: 0, block: table('3') }, { stage: 1, block: table('5') }]);
  });

  it('keeps the state before for a stage that has no table', () => {
    const fixed = fixedTable([[table('3')], [text('Rien ne bouge.')], [table('5')]])!;
    expect([0, 1, 2].map((stage) => stateAt(fixed.states, stage))).toEqual([0, 0, 1]);
  });

  it('reads the same header under the colours of an author', () => {
    expect(fixedTable([[table('3')], [table('5', '| M | :mark[charge]{role=focus} |')]])).not.toBeNull();
  });

  it('leaves the others as written: other headers, two tables in a stage, no table at first, a single one', () => {
    expect(fixedTable([[table('3')], [table('5', '| M | durée |')]])).toBeNull();
    expect(fixedTable([[table('3'), table('4')], [table('5')]])).toBeNull();
    expect(fixedTable([[text('Départ.')], [table('3')], [table('5')]])).toBeNull();
    expect(fixedTable([[table('3')], [text('Fin.')]])).toBeNull();
  });
});

describe('tableFits', () => {
  it('takes a table that has room, its sentences a little narrower if need be', () => {
    expect(tableFits(200, 300, 450)).toBe(true);
    expect(tableFits(200, 600, 450)).toBe(true);
  });

  it('gives up when a formula or the sentences do not fit', () => {
    expect(tableFits(460, 500, 450)).toBe(false);
    expect(tableFits(200, 900, 450)).toBe(false);
  });
});
