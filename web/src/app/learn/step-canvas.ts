import { BlockView } from '../core/api';

/** A piece of a step, cut for the side by side layout: the blocks it shows, and whether it takes the whole width. */
export interface CanvasPiece {
  blocks: BlockView[];
  wide: boolean;
}

/** Shorter than this, a text that ends a paragraph group and comes before a formula or a table introduces it. */
const LEAD = 220;

/**
 * Cuts the blocks of a step into pieces, in reading order: each run of paragraphs, each display
 * formula, table or code block (with the sentence that introduces it), each figure, algorithm,
 * recall and step by step. An example is opened: its pieces follow the one that names it, unless
 * it holds a step by step or an algorithm. The course is not changed: only the way it is drawn.
 */
export function canvasPieces(blocks: readonly BlockView[]): CanvasPiece[] {
  const pieces: CanvasPiece[] = [];
  let lead: BlockView[] = [];
  /** The name of an example, waiting for what it names: it never stands alone. */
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
      } else if (block.type === 'example' && block.blocks.some((inner) => inner.type === 'walkthrough' || inner.type === 'algorithm')) {
        // An example built around a step by step or an algorithm stays whole, in its frame, across the width.
        push([block], true);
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
  /** A formula, a table or a code block: a piece of its own, with what introduces it. */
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
 * A line of a step shown side by side: the text on the left, and on the right what it announces
 * (a display formula, a table, code, a graph, a plane, a document). A wide line (a step by step, an
 * algorithm, a table of many columns) takes both columns, its blocks one under the other.
 */
export interface SideRow {
  text: BlockView[];
  aside: BlockView[];
  wide: boolean;
}

/** Blocks that go on the right, beside the sentence that announces them. */
const ASIDE = new Set<BlockView['type']>(['graph', 'plane', 'pdf', 'link', 'video', 'project']);

/** A display formula, a table or code: what a text shows rather than says. */
function shows(block: BlockView): boolean {
  return ASIDE.has(block.type) || (block.type === 'prose' && /^\s*(\||\$\$|```|~~~)/u.test(block.markdown));
}

/**
 * The lines of a step shown side by side, from its pieces: each text beside what it announces.
 * Two visuals in a row stack on the right of the same text; two texts in a row make one line; a
 * box that opens the step takes the text that follows beside it.
 */
export function sideRows(blocks: readonly BlockView[]): SideRow[] {
  const rows: SideRow[] = [];
  for (const piece of canvasPieces(blocks)) {
    const last = rows[rows.length - 1];
    if (piece.wide) {
      rows.push({ text: piece.blocks, aside: [], wide: true });
      continue;
    }
    const text = piece.blocks.filter((block) => !shows(block));
    const aside = piece.blocks.filter(shows);
    if (text.length === 0 && last && !last.wide) {
      last.aside.push(...aside);
    } else if (aside.length === 0 && last && !last.wide && (last.aside.length === 0 || last.text.length === 0)) {
      // A text after a text, or after a box that has none beside it, takes its place on the left.
      last.text.push(...text);
    } else {
      rows.push({ text, aside, wide: false });
    }
  }
  return rows;
}
