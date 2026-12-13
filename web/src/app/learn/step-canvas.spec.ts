import { describe, expect, it } from 'vitest';
import { BlockView } from '../core/api';
import { canvasPieces, cardWidth, proseChunks, zigzagRows, zigzagStarts } from './step-canvas';

const prose = (markdown: string): BlockView => ({ type: 'prose', markdown });

describe('canvasPieces', () => {
  it('cuts a text into runs of paragraphs and formulas, each with the sentence that introduces it', () => {
    const long = 'Une longue explication. '.repeat(12).trim();
    const pieces = canvasPieces([prose(`${long}\n\nLa règle du cours :\n\n$$\nk = m \\lceil 1/\\varepsilon \\rceil\n$$\n\n| a | b |\n|---|---|\n| 1 | 2 |`)]);
    expect(pieces.map((piece) => piece.blocks.map((block) => (block.type === 'prose' ? block.markdown.slice(0, 12) : block.type)))).toEqual([
      [long.slice(0, 12)],
      ['La règle du ', '$$\nk = m \\lc'],
      ['| a | b |\n|-'],
    ]);
  });

  it('opens an example into cards, after its name, and gives a step by step the whole width', () => {
    const walk: BlockView = { type: 'walkthrough', title: 't', stages: [], minutes: 1 };
    const pieces = canvasPieces([{ type: 'example', label: 'Sept tâches', blocks: [walk], minutes: 1 }]);
    expect(pieces).toEqual([{ blocks: [prose('#### Sept tâches'), walk], wide: true }]);
  });
});

describe('proseChunks', () => {
  it('keeps a display formula with a blank line inside whole, and merges paragraphs', () => {
    const chunks = proseChunks('Un.\n\nDeux.\n\n$$\na\n\nb\n$$');
    expect(chunks.map((chunk) => [chunk.text, chunk.visual])).toEqual([['Un.\n\nDeux.', false], ['$$\na\n\nb\n$$', true]]);
  });
});

describe('cardWidth', () => {
  it('widens a card that says much, and keeps a short one narrow, within bounds', () => {
    expect(cardWidth([prose('court')])).toBe(22);
    expect(cardWidth([prose('x'.repeat(1500))])).toBe(33);
    expect(cardWidth([prose('x'.repeat(9000))])).toBe(48);
  });
});

describe('zigzagRows', () => {
  it('fills rows to the room, every other one read backwards, a spread card alone', () => {
    expect(zigzagRows([30, 30, 30, null, 30], 70, 4)).toEqual([
      { reverse: false, items: [0, 1] },
      { reverse: true, items: [2] },
      { reverse: false, items: [3] },
      { reverse: true, items: [4] },
    ]);
  });
});

describe('zigzagStarts', () => {
  it('starts each row under the end of the row before', () => {
    const rows = [{ reverse: false }, { reverse: true }, { reverse: false }];
    expect(zigzagStarts(rows, [100, 60, 80])).toEqual([0, 40, 40]);
    expect(zigzagStarts(rows, [50, 90, 30])).toEqual([40, 0, 0]);
  });
});
