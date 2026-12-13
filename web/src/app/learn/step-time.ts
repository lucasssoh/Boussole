import { BlockView } from '../core/api';

/** A time at a normal pace as the learner reads it: whole minutes, at least one. */
export function shownMinutes(minutes: number): number {
  return Math.max(1, Math.round(minutes));
}

/**
 * The time a step takes at a normal pace: its blocks added up, unrounded. Each block carries its
 * own, estimated by the server or written by the author; a video, a document, a web page or a
 * project opened beside the text adds nothing.
 */
export function stepMinutes(blocks: readonly BlockView[]): number {
  return blocks.reduce((total, block) => total + ('minutes' in block ? (block.minutes ?? 0) : 0), 0);
}
