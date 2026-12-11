import { PlaneBlockView, PlaneRangeView } from '../../core/api';

/** The largest plot, in pixels: the same unit on both axes, as long as each side keeps MIN_SIDE. */
const MAX_WIDTH = 440;
const MAX_HEIGHT = 340;
const MIN_SIDE = 160;
/** Room for the numbers of the ticks, left of the plot and under it. */
const LEFT = 40;
const BOTTOM = 30;
const TOP = 14;
const RIGHT = 18;
/** Roughly the width of a character of a label, in pixels. */
const CHARACTER = 7.5;
/** The most ticks an axis shows: more would crowd its numbers. */
const TICKS = 8;

export interface Tick {
  at: number;
  text: string;
}

export interface DrawnLabel {
  x: number;
  y: number;
  text: string;
  anchor: 'start' | 'middle' | 'end';
}

export interface PlaneDrawing {
  width: number;
  height: number;
  plot: { left: number; top: number; right: number; bottom: number };
  ticksX: Tick[];
  ticksY: Tick[];
  /** Where the axes cross: at 0 when the range holds it, else at the edge of the plot. */
  axisX: number;
  axisY: number;
  xLabel: DrawnLabel | null;
  yLabel: DrawnLabel | null;
  shapes: { points: string; label: DrawnLabel | null; emphasized: boolean }[];
  lines: { x1: number; y1: number; x2: number; y2: number; label: DrawnLabel; emphasized: boolean }[];
  segments: { x1: number; y1: number; x2: number; y2: number; arrow: boolean; label: DrawnLabel | null; emphasized: boolean }[];
  points: { cx: number; cy: number; label: DrawnLabel; emphasized: boolean }[];
}

/**
 * Turns a plane into pixels: the unit is the same on both axes, so that a square looks square
 * and a slope of 1 goes at 45 degrees, unless one axis is so much longer than the other that the
 * plot would be thinner than MIN_SIDE: then that side keeps MIN_SIDE. Lines are cut at the edges
 * of the plot, their label on their upper side; an arrow stops short of the point it reaches.
 */
export function drawPlane(plane: PlaneBlockView): PlaneDrawing {
  const spanX = plane.x.to - plane.x.from;
  const spanY = plane.y.to - plane.y.from;
  const unit = Math.min(MAX_WIDTH / spanX, MAX_HEIGHT / spanY);
  const unitX = Math.max(unit, MIN_SIDE / spanX);
  const unitY = Math.max(unit, MIN_SIDE / spanY);
  const top = TOP + (plane.yLabel ? 20 : 0);
  const right = RIGHT + (plane.xLabel ? plane.xLabel.length * CHARACTER + 16 : 0);
  const plot = { left: LEFT, top, right: LEFT + spanX * unitX, bottom: top + spanY * unitY };
  const px = (x: number) => round(plot.left + (x - plane.x.from) * unitX);
  const py = (y: number) => round(plot.bottom - (y - plane.y.from) * unitY);
  const axisX = py(within(plane.y, 0));
  const axisY = px(within(plane.x, 0));

  const lines = plane.lines.flatMap((line) => {
    const ends = line.vertical
      ? line.intercept >= plane.x.from && line.intercept <= plane.x.to ? [line.intercept, plane.y.from, line.intercept, plane.y.to] : null
      : clip(plane, plane.x.from, line.slope * plane.x.from + line.intercept, plane.x.to, line.slope * plane.x.to + line.intercept);
    if (!ends) {
      return [];
    }
    const [x1, y1, x2, y2] = [px(ends[0]), py(ends[1]), px(ends[2]), py(ends[3])];
    // The label near the far end of the line, beside it on its upper side, so that the line never crosses it.
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    let [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length];
    if (ny > 0 || (ny === 0 && nx < 0)) {
      [nx, ny] = [-nx, -ny];
    }
    const lx = x1 + (x2 - x1) * 0.85 + nx * 10;
    const ly = y1 + (y2 - y1) * 0.85 + ny * 10;
    const anchor = Math.abs(nx) < 0.3 ? 'middle' as const : nx > 0 ? 'start' as const : 'end' as const;
    return [{ x1, y1, x2, y2, label: { x: round(lx), y: round(ly), text: line.label, anchor }, emphasized: line.emphasized }];
  });

  const shapes = plane.shapes.map((shape) => {
    const corners = shape.corners.map((corner) => [px(corner.x), py(corner.y)]);
    const xs = [...new Set(corners.map(([x]) => x))];
    const ys = [...new Set(corners.map(([, y]) => y))];
    // A rectangle is named in its top left corner, like a block, out of the way of what lies in it;
    // another shape at its centre.
    const label: DrawnLabel | null = !shape.label ? null : corners.length === 4 && xs.length === 2 && ys.length === 2
      ? { x: round(Math.min(...xs) + 8), y: round(Math.min(...ys) + 13), text: shape.label, anchor: 'start' }
      : {
          x: round(corners.reduce((sum, [x]) => sum + x, 0) / corners.length),
          y: round(corners.reduce((sum, [, y]) => sum + y, 0) / corners.length),
          text: shape.label,
          anchor: 'middle',
        };
    return {
      points: corners.map(([x, y]) => `${x},${y}`).join(' '),
      label,
      emphasized: shape.emphasized,
    };
  });

  const segments = plane.segments.map((segment) => {
    const [x1, y1, x2, y2] = [px(segment.x1), py(segment.y1), px(segment.x2), py(segment.y2)];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    // An arrow ends before the dot it points to, so that its head shows.
    const short = segment.arrow ? Math.min(9, length / 3) : 0;
    const end = { x: round(x2 - ((x2 - x1) / length) * short), y: round(y2 - ((y2 - y1) / length) * short) };
    // The label beside the middle, on the left of the way the segment goes.
    const nx = (y1 - y2) / length;
    const ny = (x2 - x1) / length;
    const label = segment.label
      ? { x: round((x1 + x2) / 2 - nx * 12), y: round((y1 + y2) / 2 - ny * 12), text: segment.label, anchor: 'middle' as const }
      : null;
    return { x1, y1, x2: end.x, y2: end.y, arrow: segment.arrow, label, emphasized: segment.emphasized };
  });

  const points = plane.points.map((point) => {
    const cx = px(point.x);
    const cy = py(point.y);
    const width = point.text.length * CHARACTER;
    const flip = cx + 10 + width > plot.right + right - 4;
    return { cx, cy, label: { x: flip ? cx - 9 : cx + 9, y: cy - 11, text: point.text, anchor: flip ? 'end' as const : 'start' as const }, emphasized: point.emphasized };
  });

  return {
    width: round(plot.right + right),
    height: round(plot.bottom + BOTTOM),
    plot,
    ticksX: ticks(plane.x).map((value) => ({ at: px(value), text: number(value) })),
    ticksY: ticks(plane.y).map((value) => ({ at: py(value), text: number(value) })),
    axisX,
    axisY,
    xLabel: plane.xLabel ? { x: round(plot.right + 18), y: axisX, text: plane.xLabel, anchor: 'start' } : null,
    yLabel: plane.yLabel ? { x: round(axisY + 12), y: top - 10, text: plane.yLabel, anchor: 'start' } : null,
    shapes,
    lines,
    segments,
    points,
  };
}

/** The values an axis marks: a step of 1, 2 or 5 times a power of ten, at most TICKS of them. */
export function ticks(range: PlaneRangeView): number[] {
  const raw = (range.to - range.from) / TICKS;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= raw - 1e-12) ?? 10 * power;
  const values: number[] = [];
  for (let value = Math.ceil(range.from / step - 1e-9) * step; value <= range.to + 1e-9; value += step) {
    values.push(Number(value.toFixed(10)));
  }
  return values;
}

/** The part of the segment from (x1, y1) to (x2, y2) inside the plane, or null when it misses it (Liang–Barsky). */
function clip(plane: PlaneBlockView, x1: number, y1: number, x2: number, y2: number): [number, number, number, number] | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let enter = 0;
  let leave = 1;
  const sides: [number, number][] = [[-dx, x1 - plane.x.from], [dx, plane.x.to - x1], [-dy, y1 - plane.y.from], [dy, plane.y.to - y1]];
  for (const [p, q] of sides) {
    if (p === 0) {
      if (q < 0) {
        return null;
      }
      continue;
    }
    const t = q / p;
    if (p < 0) {
      enter = Math.max(enter, t);
    } else {
      leave = Math.min(leave, t);
    }
  }
  return enter > leave ? null : [x1 + enter * dx, y1 + enter * dy, x1 + leave * dx, y1 + leave * dy];
}

function within(range: PlaneRangeView, value: number): number {
  return Math.min(range.to, Math.max(range.from, value));
}

function number(value: number): string {
  return String(Number(value.toFixed(6))).replace('-', '−');
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
