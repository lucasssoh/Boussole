import { Directive } from '@angular/core';
import { SessionPlan } from './session-screens';

/**
 * Marks what is read as one page, from top to bottom: a step by step inside it shows every stage,
 * one under the other, instead of one at a time.
 */
@Directive({ selector: '[appReading]' })
export class ReadingDirective {}

/** A part of the session as the reading page shows it: its place, and the steps under its title. */
export interface ReadingPart {
  index: number;
  steps: number[];
}

/** The lesson up to its last step on the page, part by part, with or without its questions; a part left empty goes. */
export function readingParts(plan: SessionPlan, last: number, questions: boolean): ReadingPart[] {
  return plan.parts
    .map((part, index) => ({ index, steps: part.screens.filter((at) => at <= last && (questions || plan.screens[at].kind !== 'question')) }))
    .filter((part) => part.steps.length > 0);
}

/** The step being read: the last one whose top has passed the line, or null above the first. */
export function stepAt(steps: readonly { at: number; top: number }[], line: number): number | null {
  return steps.reduce<number | null>((found, step) => (step.top <= line ? step.at : found), null);
}
