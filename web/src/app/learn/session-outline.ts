import { Prerequisite } from '../core/api';
import { SessionPlan, SessionScreen } from './session-screens';
import { shownMinutes, stepMinutes } from './step-time';

/** A part of the session as its first step shows it: what it holds and how long it takes. */
export interface OutlinePart {
  /** Its index in {@link SessionPlan.parts}. */
  index: number;
  explanations: number;
  examples: number;
  questions: number;
  answered: number;
  minutes: number;
}

/** The parts of a session in order, its questions, and the step to resume at once some are answered. */
export interface SessionOutline {
  parts: OutlinePart[];
  questions: number;
  answered: number;
  /** The step after the last question answered, while one is left before the end; else null. */
  resumeAt: number | null;
  /** The minutes of all its steps, at a normal pace. */
  minutes: number;
  /** The minutes left from that step to the end. */
  minutesLeft: number;
}

/**
 * What the first step of a session announces: each part with its explanations, examples and
 * questions and the time they take at a normal pace, and, once questions are answered, the step
 * after the last of them, so that the learner goes on where they stopped rather than from the start.
 */
export function sessionOutline(plan: SessionPlan, answered: (screen: SessionScreen) => boolean): SessionOutline {
  const parts = plan.parts.map((part, index): OutlinePart => {
    const screens = part.screens.map((at) => plan.screens[at]);
    return {
      index,
      explanations: screens.filter((screen) => screen.kind === 'explanation').length,
      examples: screens.filter((screen) => screen.kind === 'example').length,
      questions: screens.filter((screen) => screen.question).length,
      answered: screens.filter((screen) => screen.question && answered(screen)).length,
      minutes: shownMinutes(screens.reduce((total, screen) => total + stepMinutes(screen.blocks), 0)),
    };
  });
  let last = -1;
  plan.screens.forEach((screen, index) => {
    if (screen.question && answered(screen)) {
      last = index;
    }
  });
  const end = plan.screens.length - 1;
  const resumeAt = last >= 0 && last + 1 < end ? last + 1 : null;
  const minutesLeft = resumeAt === null ? 0
    : shownMinutes(plan.screens.slice(resumeAt).reduce((total, screen) => total + stepMinutes(screen.blocks), 0));
  return {
    parts,
    questions: parts.reduce((total, part) => total + part.questions, 0),
    answered: parts.reduce((total, part) => total + part.answered, 0),
    minutes: shownMinutes(plan.screens.reduce((total, screen) => total + stepMinutes(screen.blocks), 0)),
    resumeAt,
    minutesLeft,
  };
}

/** A session this one builds on: finished, or still to do first (in guided mode) or advised before. */
export interface Foundation {
  subject: string;
  session: string;
  title: string;
  finished: boolean;
}

/**
 * The sessions this one builds on, each with whether it is finished: its prerequisites (full IDs,
 * `subject.chapter.session`), then the sessions of chapters its chapter waits for. Those still
 * waiting come from {@code waiting}; the title of a finished one from {@code titleOf}, else its ID.
 */
export function foundations(prerequisites: readonly string[], waiting: readonly Prerequisite[],
    titleOf: (subject: string, session: string) => string | undefined): Foundation[] {
  const listed = prerequisites.flatMap((id): Foundation[] => {
    const at = id.lastIndexOf('.');
    const chapter = at < 0 ? -1 : id.lastIndexOf('.', at - 1);
    if (chapter <= 0) {
      return [];
    }
    const subject = id.slice(0, chapter);
    const session = id.slice(at + 1);
    const wait = waiting.find((found) => found.subject === subject && found.session === session);
    return [{ subject, session, title: wait?.title ?? titleOf(subject, session) ?? session, finished: wait === undefined }];
  });
  const more = waiting
    .filter((wait) => !listed.some((found) => found.subject === wait.subject && found.session === wait.session))
    .map((wait) => ({ ...wait, finished: false }));
  return [...more, ...listed];
}
