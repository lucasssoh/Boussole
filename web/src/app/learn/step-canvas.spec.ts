// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { BlockView } from '../core/api';
import { canvasPieces, proseChunks, sideRows } from './step-canvas';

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

  it('opens an example after its name, but keeps one built around a step by step whole, across the width', () => {
    const walk: BlockView = { type: 'walkthrough', title: 't', stages: [], minutes: 1 };
    const built: BlockView = { type: 'example', label: 'Sept tâches', blocks: [prose('Les données.'), walk], minutes: 1 };
    expect(canvasPieces([built])).toEqual([{ blocks: [built], wide: true }]);
    const opened = canvasPieces([{ type: 'example', label: 'Un cas', blocks: [prose('$$\na\n$$')], minutes: 1 }]);
    expect(opened).toEqual([{ blocks: [prose('#### Un cas'), prose('$$\na\n$$')], wide: false }]);
  });
});

describe('proseChunks', () => {
  it('keeps a display formula with a blank line inside whole, and merges paragraphs', () => {
    const chunks = proseChunks('Un.\n\nDeux.\n\n$$\na\n\nb\n$$');
    expect(chunks.map((chunk) => [chunk.text, chunk.visual])).toEqual([['Un.\n\nDeux.', false], ['$$\na\n\nb\n$$', true]]);
  });
});

describe('sideRows', () => {
  const graph: BlockView = { type: 'graph', label: 'g', nodes: [], edges: [], width: 100, height: 100, minutes: 0 };

  it('puts a formula or a table beside the sentence that announces it, and the paragraphs before on a line of their own', () => {
    const long = 'Une longue explication. '.repeat(12).trim();
    const rows = sideRows([prose(`${long}\n\nLa règle du cours :\n\n$$\nk = 1\n$$\n\n| a | b |\n|---|---|\n| 1 | 2 |`)]);
    expect(rows.map((row) => [row.text.length, row.aside.length, row.wide])).toEqual([[1, 0, false], [1, 2, false]]);
    expect(rows[1].text[0]).toEqual(prose('La règle du cours :'));
  });

  it('keeps a figure on the right and a step by step across both columns', () => {
    const walk: BlockView = { type: 'walkthrough', title: 't', stages: [], minutes: 1 };
    const rows = sideRows([prose('Voici le graphe :'), graph, walk, prose('La suite.')]);
    expect(rows.map((row) => [row.text.map((block) => block.type), row.aside.map((block) => block.type), row.wide])).toEqual([
      [['prose'], ['graph'], false],
      [['walkthrough'], [], true],
      [['prose'], [], false],
    ]);
  });

  it('puts the text that follows beside a table that opens the step', () => {
    const rows = sideRows([prose('| a | b |\n|---|---|\n| 1 | 2 |\n\nOn choisit la plus petite.')]);
    expect(rows.map((row) => [row.text.length, row.aside.length])).toEqual([[1, 1]]);
  });

  it('makes one line of two texts in a row', () => {
    const long = 'Un paragraphe assez long pour ne pas annoncer la suite. '.repeat(6).trim();
    const rows = sideRows([prose(long), { type: 'callout', kind: 'note', blocks: [prose('Note.')], minutes: 0 }]);
    expect(rows).toHaveLength(1);
    expect(rows[0].text).toHaveLength(2);
  });
});
