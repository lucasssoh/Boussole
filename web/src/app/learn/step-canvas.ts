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

/**
 * The arrows from each card of a canvas to the next, in the plane's own coordinates: across the
 * gap when the next card is beside it (to the right or, on a row read backwards, to the left), down
 * to its top when it starts a new row. The plane may be
 * zoomed: its own coordinates are those before the zoom.
 */
export function flowArrows(plane: HTMLElement, zoom = 1): { key: string; d: string }[] {
  const origin = plane.getBoundingClientRect();
  const cards = Array.from(plane.querySelectorAll<HTMLElement>('.canvas-piece'))
    .sort((one, other) => Number(one.dataset['piece']) - Number(other.dataset['piece']))
    .map((card) => {
      const rect = card.getBoundingClientRect();
      return { left: (rect.left - origin.left) / zoom, right: (rect.right - origin.left) / zoom, top: (rect.top - origin.top) / zoom, bottom: (rect.bottom - origin.top) / zoom };
    });
  const arrows: { key: string; d: string }[] = [];
  for (let index = 0; index + 1 < cards.length; index++) {
    const from = cards[index];
    const to = cards[index + 1];
    let d: string;
    const y = Math.max(from.top, to.top) + 24;
    if (Math.abs(to.top - from.top) < 8 && to.left >= from.right - 1) {
      d = `M ${from.right + 4} ${y} L ${to.left - 6} ${y}`;
    } else if (Math.abs(to.top - from.top) < 8 && to.right <= from.left + 1) {
      d = `M ${from.left - 4} ${y} L ${to.right + 6} ${y}`;
    } else {
      // A new row: down from the card to the one below it, on the same side, as the zigzag turns.
      const x1 = (from.left + from.right) / 2;
      const x2 = (to.left + to.right) / 2;
      const y1 = from.bottom + 4;
      const y2 = to.top - 6;
      const bend = Math.max(24, (y2 - y1) / 2);
      d = `M ${x1} ${y1} C ${x1} ${y1 + bend}, ${x2} ${y2 - bend}, ${x2} ${y2}`;
    }
    arrows.push({ key: `${index}`, d });
  }
  return arrows;
}

/**
 * How wide a card of a canvas is, in rem, from how much it says: a long stage grows wider rather
 * than taller, a short one stays narrow, so that the cards of a row end at about the same height.
 */
export function cardWidth(blocks: readonly BlockView[], narrowest = 22, widest = 48): number {
  const length = blocks.reduce((sum, block) => sum + textLength(block), 0);
  return Math.round(Math.max(narrowest, Math.min(widest, length / 45)));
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
