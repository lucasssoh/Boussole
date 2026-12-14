import { BlockView } from '../core/api';

/** A card of a step drawn as a canvas: the blocks it shows, and whether it takes the whole width. */
export interface CanvasPiece {
  blocks: BlockView[];
  wide: boolean;
}

/** Shorter than this, a text that ends a paragraph group and comes before a formula or a table introduces it. */
const LEAD = 220;

/**
 * Cuts the blocks of a step into the cards of a canvas, in reading order: each run of paragraphs,
 * each display formula, table or code block (with the sentence that introduces it), each figure,
 * algorithm, recall and step by step. An example is opened: its pieces become cards of their own,
 * after one that names it. The course is not changed: only the way it is drawn.
 */
export function canvasPieces(blocks: readonly BlockView[]): CanvasPiece[] {
  const pieces: CanvasPiece[] = [];
  let lead: BlockView[] = [];
  /** The name of an example, waiting for what it names: it never stands alone as a card. */
  let title: BlockView[] = [];
  const push = (shown: BlockView[], wide = false) => {
    pieces.push({ blocks: [...title, ...lead, ...shown], wide });
    lead = [];
    title = [];
  };
  const walk = (list: readonly BlockView[]) => {
    for (const block of list) {
      if (block.type === 'prose') {
        for (const chunk of proseChunks(block.markdown)) {
          if (chunk.visual) {
            push([{ type: 'prose', markdown: chunk.text }], chunk.wide);
          } else {
            if (lead.length > 0) {
              push([]);
            }
            // The last paragraph, when it introduces what follows, goes with it.
            const cut = chunk.text.lastIndexOf('\n\n');
            const last = cut < 0 ? chunk.text : chunk.text.slice(cut + 2);
            const before = cut < 0 ? '' : chunk.text.slice(0, cut);
            if (/:\s*$/u.test(last) || (cut < 0 && chunk.text.length <= LEAD)) {
              if (before) {
                push([{ type: 'prose', markdown: before }]);
              }
              lead = [{ type: 'prose', markdown: last }];
            } else {
              push([{ type: 'prose', markdown: chunk.text }]);
            }
          }
        }
      } else if (block.type === 'example') {
        if (lead.length > 0) {
          push([]);
        }
        title = block.label ? [{ type: 'prose', markdown: `#### ${block.label}` }] : [];
        walk(block.blocks);
      } else {
        push([block], block.type === 'walkthrough' || block.type === 'algorithm');
      }
    }
  };
  walk(blocks);
  if (lead.length > 0) {
    push([]);
  }
  return pieces;
}

interface Chunk {
  text: string;
  /** A formula, a table or a code block: a card of its own, with what introduces it. */
  visual: boolean;
  wide: boolean;
}

/** The text of a block cut at its blank lines into runs of paragraphs and visual pieces, a code block or a display formula kept whole. */
export function proseChunks(markdown: string): Chunk[] {
  const parts: string[] = [];
  let current: string[] = [];
  let fence: string | null = null;
  let display = false;
  for (const line of markdown.split('\n')) {
    const trimmed = line.trim();
    if (fence === null && !display && trimmed === '') {
      if (current.length > 0) {
        parts.push(current.join('\n'));
        current = [];
      }
      continue;
    }
    current.push(line);
    const opening = /^(`{3,}|~{3,})/u.exec(trimmed);
    if (fence !== null) {
      if (trimmed.startsWith(fence)) {
        fence = null;
      }
    } else if (opening) {
      fence = opening[1];
    } else if (trimmed.startsWith('$$') && !(trimmed.length > 2 && trimmed.endsWith('$$'))) {
      display = !display;
    } else if (display && trimmed.endsWith('$$')) {
      display = false;
    }
  }
  if (current.length > 0) {
    parts.push(current.join('\n'));
  }
  const chunks: Chunk[] = [];
  for (const part of parts) {
    const head = part.trim();
    const visual = head.startsWith('$$') || head.startsWith('|') || /^(`{3,}|~{3,})/u.test(head);
    const columns = head.startsWith('|') ? (head.split('\n')[0].match(/\|/gu)?.length ?? 0) - 1 : 0;
    const last = chunks[chunks.length - 1];
    if (!visual && last && !last.visual && !/^#/u.test(head)) {
      last.text = `${last.text}\n\n${part}`;
    } else {
      chunks.push({ text: part, visual, wide: columns > 5 });
    }
  }
  return chunks;
}

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Where a link into a wide card should land (its first real card/title), not the whole middle. */
  aimLeft?: number;
  aimRight?: number;
  aimTop?: number;
}

/**
 * The arrows between cards, from measured boxes in one coordinate space (the plane's). A link on
 * the same row goes from the side of one card to the facing side of the next, at mid-height of the
 * smaller, with a margin so it never crosses a title. A turn, or a link into a new row, goes from
 * the bottom middle of a card to the top middle of the target anchor, as a soft Bézier (like the
 * Track map). Every link targets a real box.
 */
export function flowLinks(boxes: readonly Box[]): { key: string; d: string }[] {
  const arrows: { key: string; d: string }[] = [];
  for (let index = 0; index + 1 < boxes.length; index++) {
    const from = boxes[index];
    const to = boxes[index + 1];
    const toLeft = to.aimLeft ?? to.left;
    const toRight = to.aimRight ?? to.right;
    const toTop = to.aimTop ?? to.top;
    const toMid = (toLeft + toRight) / 2;
    const sameRow = Math.abs(to.top - from.top) < 12;
    let d: string;
    if (sameRow && to.left >= from.right - 2) {
      const y = Math.max(from.top, to.top) + Math.min(from.bottom - from.top, to.bottom - to.top) / 2;
      d = `M ${from.right + 8} ${y} L ${to.left - 8} ${y}`;
    } else if (sameRow && to.right <= from.left + 2) {
      const y = Math.max(from.top, to.top) + Math.min(from.bottom - from.top, to.bottom - to.top) / 2;
      d = `M ${from.left - 8} ${y} L ${to.right + 8} ${y}`;
    } else {
      const x1 = (from.left + from.right) / 2;
      const y1 = from.bottom + 8;
      const x2 = toMid;
      const y2 = toTop - 10;
      const bend = Math.max(28, (y2 - y1) * 0.55);
      d = `M ${x1} ${y1} C ${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`;
    }
    arrows.push({ key: `${index}`, d });
  }
  return arrows;
}

function boxOf(card: HTMLElement, origin: DOMRect, zoom: number): Box {
  const rect = card.getBoundingClientRect();
  const target = card.matches('.spread') ? (card.querySelector<HTMLElement>('.walkthrough-stage, .frame-title') ?? card) : card;
  const aim = target.getBoundingClientRect();
  return {
    left: (rect.left - origin.left) / zoom,
    right: (rect.right - origin.left) / zoom,
    top: (rect.top - origin.top) / zoom,
    bottom: (rect.bottom - origin.top) / zoom,
    aimLeft: (aim.left - origin.left) / zoom,
    aimRight: (aim.right - origin.left) / zoom,
    aimTop: (aim.top - origin.top) / zoom,
  };
}

/**
 * The arrows from each card of a canvas to the next, measured from the real boxes in the DOM
 * (one place). The plane may be zoomed: coordinates are unscaled.
 */
export function flowArrows(plane: HTMLElement, zoom = 1): { key: string; d: string }[] {
  const origin = plane.getBoundingClientRect();
  const boxes = Array.from(plane.querySelectorAll<HTMLElement>('.canvas-piece'))
    .sort((one, other) => Number(one.dataset['piece']) - Number(other.dataset['piece']))
    .map((card) => boxOf(card, origin, zoom));
  return flowLinks(boxes);
}

/** Arrows between stages of a walkthrough canvas, measured from real DOM boxes. */
export function walkthroughArrows(row: HTMLElement, zoom = 1): { key: string; d: string }[] {
  const origin = row.getBoundingClientRect();
  const boxes = Array.from(row.querySelectorAll<HTMLElement>('.walkthrough-stage[data-at]'))
    .sort((one, other) => Number(one.dataset['at'] ?? 0) - Number(other.dataset['at'] ?? 0))
    .map((stage) => boxOf(stage, origin, zoom));
  return flowLinks(boxes);
}

/**
 * The top of each row of a zigzag, from the measured height of its cards: every card of a row
 * shares that top, and the space before the next row is its tallest card plus a fixed margin.
 */
export function rowTops(rows: readonly { items: number[] }[], heights: readonly number[], gap: number): number[] {
  let top = 0;
  return rows.map((row) => {
    const at = top;
    top += Math.max(0, ...row.items.map((index) => heights[index] ?? 0)) + gap;
    return at;
  });
}

/**
 * The empty space between cards of a row, from their measured boxes. Consecutive cards must not
 * overlap, and the gap must hold the arrows (8 on each side).
 */
export function cardGaps(boxes: readonly Box[]): number[] {
  return boxes.slice(1).map((to, index) => to.left - boxes[index].right);
}

/** Whether a card holds a table, a display formula or code, even inside a frame, and must grow to its content. */
export function needsRoom(blocks: readonly BlockView[]): boolean {
  return blocks.some((block) => {
    if (block.type === 'prose') {
      return /(^|\n)\s*(\||\$\$|```|~~~)/u.test(block.markdown);
    }
    if (block.type === 'example' || block.type === 'landmark' || block.type === 'recall' || block.type === 'callout') {
      return needsRoom(block.blocks);
    }
    if (block.type === 'walkthrough') {
      return block.stages.some((stage) => needsRoom(stage.blocks));
    }
    return false;
  });
}
/**
 * How wide a card of a canvas is, in rem, from how much it says: a long stage grows wider rather
 * than taller, a short one stays narrow, so that the cards of a row end at about the same height.
 * A card with a table, a display formula or code grows to the room that content needs.
 */
export function cardWidth(blocks: readonly BlockView[], narrowest = 22, widest = 48): number {
  const wide = widestFor(blocks);
  const length = blocks.reduce((sum, block) => sum + textLength(block), 0);
  return Math.round(Math.max(narrowest, Math.min(wide, length / 45)));
}

/** The widest a card may grow: wider when it holds a table, a display formula or code. */
function widestFor(blocks: readonly BlockView[]): number {
  let wide = 48;
  for (const block of blocks) {
    if (block.type === 'prose') {
      const text = block.markdown;
      if (/(^|\n)\s*\|/u.test(text)) {
        const columns = Math.max(0, ...text.split('\n').filter((line) => line.trim().startsWith('|')).map((line) => (line.match(/\|/gu)?.length ?? 1) - 1));
        wide = Math.max(wide, Math.min(72, 18 + columns * 7));
      }
      if (/(^|\n)\s*(\$\$|```|~~~)/u.test(text)) {
        wide = Math.max(wide, 56);
      }
    } else if (block.type === 'walkthrough' || block.type === 'algorithm' || block.type === 'graph' || block.type === 'plane') {
      wide = Math.max(wide, 56);
    }
  }
  return wide;
}

function textLength(block: BlockView): number {
  if (block.type === 'prose') {
    return block.markdown.length;
  }
  if (block.type === 'walkthrough') {
    return block.stages.reduce((sum, stage) => sum + stage.blocks.reduce((inner, child) => inner + textLength(child), 0), 0);
  }
  if ('blocks' in block && Array.isArray(block.blocks)) {
    return (block.blocks as BlockView[]).reduce((sum, child) => sum + textLength(child), 0);
  }
  return 600;
}

/**
 * Cuts a sequence of cards into rows that zigzag: the first read from left to right, the next
 * from right to left, and so on, so that the eye never goes back across the plane. A card that
 * spreads takes a row of its own. Widths and the room are in rem; gap is the room between two
 * cards of a row.
 */
export function zigzagRows(widths: readonly (number | null)[], room: number, gap: number): { reverse: boolean; items: number[] }[] {
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  widths.forEach((width, index) => {
    if (width === null) {
      if (row.length > 0) {
        rows.push(row);
      }
      rows.push([index]);
      row = [];
      used = 0;
      return;
    }
    const needed = row.length === 0 ? width : used + gap + width;
    if (row.length > 0 && needed > room) {
      rows.push(row);
      row = [index];
      used = width;
    } else {
      row.push(index);
      used = needed;
    }
  });
  if (row.length > 0) {
    rows.push(row);
  }
  return rows.map((items, at) => ({ reverse: at % 2 === 1, items }));
}

/**
 * Where each row of a zigzag starts, in rem from the left, so that each turn falls under the end
 * of the row before: a row read backwards ends (on the right) where the one above ended, and the
 * next row read forwards starts (on the left) where that one ended. Widths are those of the rows;
 * a row of null (a card that spreads) starts at the left and starts the zigzag again.
 */
export function zigzagStarts(rows: readonly { reverse: boolean }[], widths: readonly (number | null)[]): number[] {
  const starts: number[] = [];
  let previous: { start: number; width: number } | null = null;
  rows.forEach((row, index) => {
    const width = widths[index];
    if (width === null) {
      starts.push(0);
      previous = null;
      return;
    }
    let start = 0;
    if (previous) {
      start = row.reverse ? previous.start + previous.width - width : previous.start;
    }
    starts.push(start);
    previous = { start, width };
  });
  const lowest = Math.min(0, ...starts);
  return starts.map((start) => start - lowest);
}
