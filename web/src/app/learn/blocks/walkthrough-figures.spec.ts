import { describe, expect, it } from 'vitest';
import { BlockView } from '../../core/api';
import { figuresFirst } from './walkthrough-block.component';

describe('figuresFirst', () => {
  it('puts the figures of a stage above its sentences, each in its order', () => {
    const text: BlockView = { type: 'prose', markdown: 'B est inconnu' };
    const table: BlockView = { type: 'prose', markdown: '| MAC | Port |' };
    const graph = { type: 'graph', label: 'Flooding' } as BlockView;
    const plane = { type: 'plane', label: 'Les états' } as BlockView;
    expect(figuresFirst([text, graph, table, plane])).toEqual([graph, plane, text, table]);
  });

  it('leaves a stage without a figure as written', () => {
    const one: BlockView = { type: 'prose', markdown: 'un' };
    const two: BlockView = { type: 'prose', markdown: 'deux' };
    expect(figuresFirst([one, two])).toEqual([one, two]);
  });
});
