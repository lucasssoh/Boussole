import { describe, expect, it } from 'vitest';
import { BlockView } from '../../core/api';
import { splitTables, stageOrder } from './walkthrough-block.component';

describe('stageOrder', () => {
  it('puts the graphs and planes of a stage above its sentences, and its tables below', () => {
    const text: BlockView = { type: 'prose', markdown: 'B est inconnu' };
    const table: BlockView = { type: 'prose', markdown: '| MAC | Port |\n|---|---|\n| B | 2 |' };
    const graph = { type: 'graph', label: 'Flooding' } as BlockView;
    const plane = { type: 'plane', label: 'Les états' } as BlockView;
    expect(stageOrder([table, text, graph, plane])).toEqual([graph, plane, text, table]);
  });

  it('takes a table out of the sentences written around it', () => {
    const stage: BlockView = { type: 'prose', markdown: '| a | b |\n|---|---|\n| 1 | 2 |\n\nOn ajoute $p_2$.\n\n$E_2$ : 4 états.' };
    expect(stageOrder([stage])).toEqual([
      { type: 'prose', markdown: 'On ajoute $p_2$.\n\n$E_2$ : 4 états.' },
      { type: 'prose', markdown: '| a | b |\n|---|---|\n| 1 | 2 |' },
    ]);
  });

  it('leaves a stage without a figure or a table as written', () => {
    const one: BlockView = { type: 'prose', markdown: 'un' };
    const two: BlockView = { type: 'prose', markdown: 'deux' };
    expect(stageOrder([one, two])).toEqual([one, two]);
  });
});

describe('splitTables', () => {
  it('keeps a line starting with a bar inside a code block or a display formula', () => {
    const markdown = '```\n| not a table |\n```\n\n$$\n|x| = 1\n$$';
    expect(splitTables(markdown)).toEqual({ text: markdown, tables: [] });
  });
});
