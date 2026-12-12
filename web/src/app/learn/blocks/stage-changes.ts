import { BlockView } from '../../core/api';

/** Put at the start of a cell that changed: invisible, and found again once the table is drawn. */
export const CHANGED = '⁣';

/**
 * The blocks of a stage, its tables compared with those of the stage before: a cell whose text
 * changed, or a row that was not there, starts with {@link CHANGED}, so that it is drawn lit. A
 * table compares with the table of the stage before that has the same header. A table where the
 * author marked something already (:mark) is left as written.
 */
export function markChanges(previous: readonly BlockView[], blocks: readonly BlockView[]): BlockView[] {
  const before = new Map<string, string[][]>();
  for (const block of previous) {
    const rows = tableRows(block);
    if (rows) {
      before.set(headerKey(rows[0]), rows);
    }
  }
  return blocks.map((block) => {
    const rows = tableRows(block);
    if (!rows || block.type !== 'prose' || block.markdown.includes(':mark[')) {
      return block;
    }
    const old = before.get(headerKey(rows[0]));
    if (!old) {
      return block;
    }
    let changed = false;
    const lines = block.markdown.split('\n').filter((line) => line.trim().startsWith('|'));
    const marked = lines.map((line, index) => {
      if (index < 2) {
        return line;
      }
      const cells = rows[index];
      const was = old[index];
      const next = cells.map((cell, column) => {
        const differs = !was || (was[column] ?? '').trim() !== cell.trim();
        if (differs && cell.trim() !== '') {
          changed = true;
          return ` ${CHANGED}${cell.trim()} `;
        }
        return cell;
      });
      return `|${next.join('|')}|`;
    });
    return changed ? { type: 'prose', markdown: marked.join('\n') } : block;
  });
}

/** The rows of a block that is a table alone, each a list of cells (the header, the line of dashes, then the data); null otherwise. */
export function tableRows(block: BlockView): string[][] | null {
  if (block.type !== 'prose') {
    return null;
  }
  const lines = block.markdown.split('\n').filter((line) => line.trim() !== '');
  if (lines.length < 3 || !lines.every((line) => line.trim().startsWith('|'))) {
    return null;
  }
  return lines.map(cellsOf);
}

/** The cells of a row: split at each | that is not escaped nor inside a formula. */
export function cellsOf(line: string): string[] {
  const text = line.trim().replace(/^\|/u, '').replace(/\|$/u, '');
  const cells: string[] = [];
  let cell = '';
  let math = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '\\' && index + 1 < text.length) {
      cell += char + text[index + 1];
      index++;
    } else if (char === '$') {
      math = !math;
      cell += char;
    } else if (char === '|' && !math) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells;
}

function headerKey(header: string[]): string {
  return header.map((cell) => cell.trim()).join('|');
}
