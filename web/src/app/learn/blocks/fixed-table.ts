import { BlockView } from '../../core/api';
import { tableRows } from './stage-changes';

/** A step by step whose stages all fill the same table: its text on one side, the states of the table on the other. */
export interface FixedTable {
  /** The blocks of each stage without its table. */
  texts: BlockView[][];
  /** The table of each stage, alone or missing, for where there is no room beside the text. */
  tables: BlockView[][];
  /** Each state of the table, with the stage that leads to it. */
  states: { stage: number; block: BlockView }[];
}

/**
 * The stages as one table that changes beside the text, or null when they are not that: every table
 * has the same header, no stage has two, the first has one, and there are at least two. A stage
 * without a table leaves the state before it in place.
 */
export function fixedTable(stages: readonly BlockView[][]): FixedTable | null {
  const tables = stages.map((blocks) => blocks.filter((block) => tableRows(block) !== null));
  if (tables.length < 2 || tables[0].length !== 1 || tables.some((found) => found.length > 1)) {
    return null;
  }
  const states = tables.flatMap((found, stage) => found.map((block) => ({ stage, block })));
  if (states.length < 2 || new Set(states.map((state) => header(state.block))).size !== 1) {
    return null;
  }
  return { texts: stages.map((blocks) => blocks.filter((block) => tableRows(block) === null)), tables, states };
}

/** The state of the table to show while a stage is read: its own, else the last one before it. */
export function stateAt(states: FixedTable['states'], stage: number): number {
  return Math.max(0, states.filter((state) => state.stage <= stage).length - 1);
}

/**
 * Whether the table has its place in the room left beside the text: not when its longest word or
 * formula is wider, nor when its sentences would pile up in narrow columns.
 */
export function tableFits(narrowest: number, natural: number, room: number): boolean {
  return narrowest <= room && natural * 0.7 <= room;
}

/** The header of a table, the colours an author gave its words left out. */
function header(block: BlockView): string {
  return (tableRows(block)?.[0] ?? []).map((cell) => cell.replace(/:mark\[([^\]]*)\](\{[^}]*\})?/gu, '$1').trim()).join('|');
}
