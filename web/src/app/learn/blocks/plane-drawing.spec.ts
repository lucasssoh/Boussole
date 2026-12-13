import { describe, expect, it } from 'vitest';
import { PlaneBlockView } from '../../core/api';
import { drawPlane, ticks } from './plane-drawing';

const plane = (over: Partial<PlaneBlockView> = {}): PlaneBlockView => ({
  type: 'plane', label: '', x: { from: 0, to: 10 }, y: { from: 0, to: 10 }, xLabel: null, yLabel: null,
  points: [], segments: [], shapes: [], lines: [], minutes: 0.3, ...over,
});

describe('drawPlane', () => {
  it('gives both axes the same unit', () => {
    const drawing = drawPlane(plane({ x: { from: 0, to: 7 }, y: { from: 0, to: 10 } }));
    const { left, right, top, bottom } = drawing.plot;
    expect((right - left) / 7).toBeCloseTo((bottom - top) / 10);
  });

  it('keeps a short side readable when one axis is much longer', () => {
    const drawing = drawPlane(plane({ x: { from: 0, to: 100 }, y: { from: 0, to: 1 } }));
    expect(drawing.plot.bottom - drawing.plot.top).toBeGreaterThanOrEqual(160);
  });

  it('crosses the axes at 0, or at the edge when the range leaves 0 out', () => {
    const centred = drawPlane(plane({ x: { from: -2, to: 2 }, y: { from: -2, to: 2 } }));
    expect(centred.axisY).toBeCloseTo((centred.plot.left + centred.plot.right) / 2);
    const away = drawPlane(plane({ x: { from: 3, to: 9 }, y: { from: 3, to: 9 } }));
    expect(away.axisY).toBe(away.plot.left);
    expect(away.axisX).toBe(away.plot.bottom);
  });

  it('cuts a line at the edges of the plot', () => {
    const drawing = drawPlane(plane({ lines: [{ slope: 2, intercept: 0, vertical: false, label: 'y = 2x', emphasized: false }] }));
    const [line] = drawing.lines;
    expect([line.x1, line.y1]).toEqual([drawing.plot.left, drawing.plot.bottom]);
    expect(line.y2).toBe(drawing.plot.top);
    expect(line.x2).toBeCloseTo((drawing.plot.left + drawing.plot.right) / 2);
  });

  it('leaves out a line that misses the plot', () => {
    expect(drawPlane(plane({ lines: [{ slope: 0, intercept: 20, vertical: false, label: 'y = 20', emphasized: false }] })).lines).toEqual([]);
  });

  it('stops an arrow short of the point it reaches', () => {
    const drawing = drawPlane(plane({ segments: [{ x1: 0, y1: 0, x2: 5, y2: 0, arrow: true, label: null, emphasized: false }] }));
    const [segment] = drawing.segments;
    const reached = drawing.plot.left + (drawing.plot.right - drawing.plot.left) / 2;
    expect(segment.x2).toBeCloseTo(reached - 9);
  });

  it('names a rectangle in its top left corner, and another shape at its centre', () => {
    const drawing = drawPlane(plane({ shapes: [
      { corners: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }], label: 'sac', emphasized: false },
      { corners: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }], label: 'zone', emphasized: false },
    ] }));
    const { left, right, top, bottom } = drawing.plot;
    expect(drawing.shapes[0].points).toBe(`${left},${bottom} ${right},${bottom} ${right},${top} ${left},${top}`);
    expect(drawing.shapes[0].label).toEqual({ x: left + 8, y: top + 13, text: 'sac', anchor: 'start' });
    expect(drawing.shapes[1].label?.anchor).toBe('middle');
  });

  it('writes the label of a line on its upper side, out of its way', () => {
    const down = drawPlane(plane({ lines: [{ slope: -1, intercept: 10, vertical: false, label: 'y = 10 - x', emphasized: false }] })).lines[0];
    expect(down.label.anchor).toBe('start');
    const up = drawPlane(plane({ lines: [{ slope: 1, intercept: 0, vertical: false, label: 'y = x', emphasized: false }] })).lines[0];
    expect(up.label.anchor).toBe('end');
  });
});

describe('ticks', () => {
  it('marks round values, eight at most', () => {
    expect(ticks({ from: 0, to: 7 })).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(ticks({ from: 0, to: 10 })).toEqual([0, 2, 4, 6, 8, 10]);
    expect(ticks({ from: -1, to: 1 })).toEqual([-1, -0.5, 0, 0.5, 1]);
    expect(ticks({ from: 0, to: 1000 })).toEqual([0, 200, 400, 600, 800, 1000]);
  });
});
