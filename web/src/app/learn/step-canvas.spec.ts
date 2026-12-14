// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { BlockView } from '../core/api';
import { cardGaps, canvasPieces, cardWidth, flowLinks, needsRoom, proseChunks, rowTops, zigzagRows, zigzagStarts } from './step-canvas';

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

describe('rowTops', () => {
  it('puts every card of a row at the same top, after the tallest card of the row before', () => {
    const rows = [{ items: [0, 1] }, { items: [2] }, { items: [3, 4] }];
    expect(rowTops(rows, [10, 16, 30, 12, 8], 4)).toEqual([0, 20, 54]);
  });
});

describe('flowLinks', () => {
  it('links same-row cards from side to side at mid-height of the smaller one', () => {
    const links = flowLinks([
      { left: 0, right: 100, top: 0, bottom: 120 },
      { left: 140, right: 240, top: 10, bottom: 90 },
    ]);
    expect(links).toEqual([{ key: '0', d: 'M 108 50 L 132 50' }]);
  });

  it('links a right-to-left row from left edge to right edge', () => {
    const links = flowLinks([
      { left: 200, right: 300, top: 0, bottom: 100 },
      { left: 0, right: 100, top: 0, bottom: 100 },
    ]);
    expect(links[0].d).toBe('M 192 50 L 108 50');
  });

  it('drops a turn to the top middle of the next row target and never above it', () => {
    const links = flowLinks([
      { left: 0, right: 100, top: 0, bottom: 80 },
      { left: 0, right: 120, top: 140, bottom: 220, aimLeft: 20, aimRight: 80, aimTop: 150 },
    ]);
    const d = links[0].d;
    // Starts at bottom middle of the upper card.
    expect(d).toContain('M 50 88 C 50');
    // Ends at top middle of the target anchor (never above it, never in the void).
    expect(d.endsWith(' 50 140')).toBe(true);
  });
});

/** What the browser check looks for on a canvas: content wider than its box, or a sideways scrollbar. */
function sidewaysOverflow(card: HTMLElement): string[] {
  const bad: string[] = [];
  for (const element of [card, ...Array.from(card.querySelectorAll<HTMLElement>('*'))]) {
    const overflow = getComputedStyle(element).overflowX;
    const wider = element.scrollWidth > element.clientWidth + 1;
    if (wider && (element.matches('table, .katex-display') || ['auto', 'scroll'].includes(overflow))) {
      bad.push(element.matches('table, .katex-display') ? (element.className || element.tagName) : `${element.tagName}:${overflow}`);
    }
  }
  return bad;
}

describe('canvas cards', () => {
  it('has no sideways scroll in a card whose table and formula fit', () => {
    const card = document.createElement('div');
    card.className = 'canvas-piece';
    card.innerHTML = '<aside class="frame callout"><table></table><span class="katex-display"></span><pre></pre></aside>';
    expect(sidewaysOverflow(card)).toEqual([]);
  });

  it('spots a table or a formula wider than its box, and a scrollbar', () => {
    const card = document.createElement('div');
    card.innerHTML = '<table></table><span class="katex-display"></span><div class="frame"></div>';
    const [table, formula, frame] = Array.from(card.querySelectorAll<HTMLElement>('table, .katex-display, .frame'));
    for (const element of [table, formula, frame]) {
      Object.defineProperty(element, 'scrollWidth', { value: 500, configurable: true });
      Object.defineProperty(element, 'clientWidth', { value: 100, configurable: true });
    }
    frame.style.overflowX = 'auto';
    expect(sidewaysOverflow(card)).toEqual(['TABLE', 'katex-display', 'DIV:auto']);
  });
});

describe('cardGaps', () => {
  it('leaves room for an arrow between two cards of a row without overlapping', () => {
    const boxes = [
      { left: 0, right: 100, top: 0, bottom: 80 },
      { left: 116, right: 216, top: 0, bottom: 70 },
      { left: 232, right: 332, top: 0, bottom: 60 },
    ];
    const gaps = cardGaps(boxes);
    expect(gaps).toEqual([16, 16]);
    // No pair overlaps, and every gap holds the arrow's 8 pixels on each side.
    expect(boxes.some((box, at) => boxes.slice(at + 1).some((next) => box.right > next.left))).toBe(false);
    expect(gaps.every((gap) => gap >= 16)).toBe(true);
    expect(flowLinks(boxes).length).toBe(2);
  });

  it('spots an overlap', () => {
    expect(cardGaps([
      { left: 0, right: 100, top: 0, bottom: 80 },
      { left: 90, right: 190, top: 0, bottom: 80 },
    ])).toEqual([-10]);
  });
});

describe('needsRoom', () => {
  it('sees a table or a formula inside a nested frame', () => {
    expect(needsRoom([{ type: 'callout', kind: 'note', minutes: 1, blocks: [{ type: 'prose', markdown: '| a | b |\n|---|---|\n| 1 | 2 |' }] }])).toBe(true);
    expect(needsRoom([{ type: 'recall', minutes: 1, blocks: [{ type: 'prose', markdown: '$$x = 1$$' }] }])).toBe(true);
    expect(needsRoom([{ type: 'prose', markdown: 'Some text.' }])).toBe(false);
  });
});
