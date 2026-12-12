import { BlockView } from '../core/api';
import { SessionScreen } from './session-screens';

/** A display formula of a screen that other screens show too: the formula, and those screens. */
export interface SharedFormula {
  formula: string;
  /** The indexes of the other screens that show it, in order. */
  elsewhere: number[];
}

/** Shorter than this, a formula is a symbol or a number, not worth a link. */
const SHORTEST = 12;

/**
 * The display formulas ($$…$$) found on more than one screen, per screen: each screen still
 * writes its formula in full, and the learner sees where else it comes back, to jump there and
 * compare. Spaces do not count, so a formula typed again with other spacing is the same one.
 */
export function sharedFormulas(screens: SessionScreen[]): Map<number, SharedFormula[]> {
  const where = new Map<string, { formula: string; screens: number[] }>();
  screens.forEach((screen, index) => {
    for (const formula of new Set(screen.blocks.flatMap(displayFormulas))) {
      const key = formula.replace(/\s+/gu, '');
      if (key.length < SHORTEST) {
        continue;
      }
      const found = where.get(key) ?? { formula, screens: [] };
      if (!found.screens.includes(index)) {
        found.screens.push(index);
      }
      where.set(key, found);
    }
  });
  const shared = new Map<number, SharedFormula[]>();
  for (const { formula, screens: on } of where.values()) {
    if (on.length < 2) {
      continue;
    }
    for (const index of on) {
      shared.set(index, [...(shared.get(index) ?? []), { formula, elsewhere: on.filter((other) => other !== index) }]);
    }
  }
  return shared;
}

/** The display formulas of a block, those of the blocks it holds included (an example, the stages of a step by step). */
export function displayFormulas(block: BlockView): string[] {
  if (block.type === 'prose') {
    return [...block.markdown.matchAll(/\$\$([\s\S]+?)\$\$/gu)].map((match) => match[1].trim());
  }
  if (block.type === 'walkthrough') {
    return block.stages.flatMap((stage) => stage.blocks.flatMap(displayFormulas));
  }
  if ('blocks' in block && Array.isArray(block.blocks)) {
    return (block.blocks as BlockView[]).flatMap(displayFormulas);
  }
  return [];
}
