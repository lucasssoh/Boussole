import { describe, expect, it } from 'vitest';
import { GraphBlockView } from '../../core/api';
import { drawGraph } from './graph-drawing';

const node = (id: string, x: number, y: number) => ({ id, text: id, x, y, emphasized: false });
const edge = (from: string, to: string) => ({ from, to, directed: true, label: '3', emphasized: false });

describe('drawGraph', () => {
  it('stops an edge at the border of its nodes', () => {
    const graph: GraphBlockView = { type: 'graph', label: '', nodes: [node('a', 0, 0), node('b', 1, 0)], edges: [edge('a', 'b')], width: 1, height: 0, minutes: 0.3 };

    const drawing = drawGraph(graph);

    const [a, b] = drawing.nodes;
    expect(drawing.edges[0].path).toBe(`M ${a.cx + a.width / 2 + 3} ${a.cy} L ${b.cx - b.width / 2 - 3} ${b.cy}`);
    expect(drawing.edges[0].labelY).toBe(a.cy);
  });

  it('bends two opposite edges apart, so that both show', () => {
    const graph: GraphBlockView = { type: 'graph', label: '', nodes: [node('a', 0, 0), node('b', 1, 0)], edges: [edge('a', 'b'), edge('b', 'a')], width: 1, height: 0, minutes: 0.3 };

    const [there, back] = drawGraph(graph).edges;

    expect(there.path).toContain(' Q ');
    expect(Math.sign(there.labelY - back.labelY)).not.toBe(0);
  });

  it('spaces the columns by the widest node, so that long names never touch', () => {
    const long = { id: 'a', text: 'Calendrier institutionnel', x: 0, y: 0, emphasized: false };
    const graph: GraphBlockView = { type: 'graph', label: '', nodes: [long, node('b', 1, 0)], edges: [], width: 1, height: 0, minutes: 0.3 };

    const [a, b] = drawGraph(graph).nodes;

    expect(b.cx - b.width / 2 - (a.cx + a.width / 2)).toBeGreaterThanOrEqual(40);
  });

  it('widens the gap for a long edge label, so that it never runs under the nodes beside it', () => {
    const labelled = { from: 'a', to: 'b', directed: true, label: 'TCP, JSON/ligne', emphasized: false };
    const graph: GraphBlockView = { type: 'graph', label: '', nodes: [node('a', 0, 0), node('b', 1, 0)], edges: [labelled], width: 1, height: 0, minutes: 0.3 };

    const { nodes: [a, b], edges: [line] } = drawGraph(graph);

    expect(line.labelX - line.labelWidth / 2).toBeGreaterThan(a.cx + a.width / 2);
    expect(line.labelX + line.labelWidth / 2).toBeLessThan(b.cx - b.width / 2);
  });
});
