import { AssistantMessage, BlockView, PracticeAttempt, PracticeQuestion } from './api';
import { looseMaths } from '../shared/loose-maths';

/** How many exchanges (a question and its answer) go back to the model with each question. */
export const HISTORY_EXCHANGES = 8;

/** One line of the conversation, as the learner sees it. */
export type Turn =
  /** {@code steps}: a step by step was asked; {@code attempt}: the practice answer a hidden turn sent. Kept to ask again after a reload. */
  | { role: 'learner'; text: string; hidden?: boolean; steps?: boolean; attempt?: PracticeAttempt }
  | { role: 'assistant'; text: string; blocks: BlockView[]; practice: Practice | null };

/** A practice question in the conversation: what was picked, and whether it was checked. */
export interface Practice {
  question: PracticeQuestion;
  picked: number[];
  checked: boolean;
  /** The loop is over for this question: the learner moved on or asked to be checked. */
  closed: boolean;
}

/** What the learner's answer to a practice question sets going. */
export type PracticeStep =
  /** Wrong, keeping at it: the Aside answers at once, with what was confused and a new question. */
  | { kind: 'again'; attempt: PracticeAttempt }
  /** Wrong, not keeping at it: a quiet button offers the same re-explanation. */
  | { kind: 'offer' }
  /** Right, keeping at it: nothing is sent until the learner chooses to be checked or to move on. */
  | { kind: 'wait' }
  /** Right, not keeping at it: the explanation is all there is. */
  | { kind: 'done' };

/** What a question to the Aside sends: the learner's words, the step by step flag, the practice answer. */
export interface Ask {
  question: string;
  steps: boolean;
  attempt: PracticeAttempt | null;
}

/**
 * The question still waiting for its answer: the last turn, when it is the learner's. After a
 * reload in the middle of an answer, or a failure, it is what "Try again" sends again.
 */
export function pendingAsk(turns: readonly Turn[]): Ask | null {
  const last = turns.at(-1);
  return last?.role === 'learner' ? { question: last.text, steps: last.steps === true, attempt: last.attempt ?? null } : null;
}

export function attemptOf(practice: Practice, verification: boolean): PracticeAttempt {
  const { statement, choices, correct } = practice.question;
  return { statement, choices, correct, picked: practice.picked, verification };
}

/** The decision after the learner checks a practice question, whether the loop is on (keepAtIt) or off. */
export function stepAfterCheck(practice: Practice, keepAtIt = true): PracticeStep {
  if (checkPractice(practice.question, practice.picked).right) {
    return { kind: keepAtIt ? 'wait' : 'done' };
  }
  return keepAtIt ? { kind: 'again', attempt: attemptOf(practice, false) } : { kind: 'offer' };
}

/**
 * The conversation sent with a question: the last {@link HISTORY_EXCHANGES} exchanges, the
 * learner's words as typed and the answers as the model wrote them (rawText). A question still
 * waiting for its answer (one that failed) is not part of it.
 */
/** What stands in the history for the learner's answer to a practice question. */
export const PRACTICE_ANSWER = '(practice answer)';

export function recentHistory(turns: readonly Turn[]): AssistantMessage[] {
  const messages: AssistantMessage[] = [];
  for (let at = 0; at + 1 < turns.length; at++) {
    const [asked, answered] = [turns[at], turns[at + 1]];
    if (asked.role === 'learner' && answered.role === 'assistant') {
      // An answer to a practice question is sent without words: the history names it, since some providers refuse an empty message.
      messages.push({ role: 'learner', text: asked.text || PRACTICE_ANSWER }, { role: 'assistant', text: answered.text });
      at++;
    }
  }
  return messages.slice(-2 * HISTORY_EXCHANGES);
}

/** Whether the learner has to pick one choice or may pick several. */
export function isMultiple(question: PracticeQuestion): boolean {
  return question.correct.length > 1;
}

/** The pick after a click on a choice: replaced for one right answer, toggled for several. */
export function pickChoice(question: PracticeQuestion, picked: readonly number[], index: number): number[] {
  if (!isMultiple(question)) {
    return [index];
  }
  return picked.includes(index) ? picked.filter((found) => found !== index) : [...picked, index].sort((a, b) => a - b);
}

export type ChoiceVerdict = 'right' | 'wrong' | 'missed' | 'none';

/**
 * Checks a practice question on this device: a picked choice is right or wrong, a right choice
 * not picked is missed. Nothing is sent anywhere.
 */
export function checkPractice(question: PracticeQuestion, picked: readonly number[]): { right: boolean; choices: ChoiceVerdict[] } {
  const choices = question.choices.map<ChoiceVerdict>((_, index) => {
    const expected = question.correct.includes(index);
    const chosen = picked.includes(index);
    return chosen ? (expected ? 'right' : 'wrong') : expected ? 'missed' : 'none';
  });
  return { right: choices.every((verdict) => verdict === 'right' || verdict === 'none'), choices };
}

/** A number of tokens in the way of the interface language: 61 000 in French, 61,000 in English. */
export function formatTokens(count: number, language: string): string {
  return new Intl.NumberFormat(language).format(Math.max(0, Math.round(count)));
}

/** The share of the daily limit spent, from 0 to 1; a limit of 0 or less is full. */
export function usageShare(used: number, limit: number): number {
  return limit > 0 ? Math.min(1, Math.max(0, used / limit)) : 1;
}

/**
 * An answer of the model as the learner reads it: its maths written the way models write them
 * (`\(x\)`, a formula in backticks) turned into the maths of the format, in its text, its
 * walkthroughs and its practice question. A turn read again changes no more.
 */
export function readableTurn(turn: Turn): Turn {
  if (turn.role === 'learner') {
    return turn;
  }
  const practice = turn.practice && { ...turn.practice, question: readablePractice(turn.practice.question) };
  return { ...turn, blocks: readableBlocks(turn.blocks), practice };
}

function readableBlocks(blocks: BlockView[]): BlockView[] {
  return blocks.map((block) => {
    switch (block.type) {
      case 'prose':
        return { ...block, markdown: looseMaths(block.markdown) };
      case 'walkthrough':
        return { ...block, stages: block.stages.map((stage) => ({ ...stage, blocks: readableBlocks(stage.blocks) })) };
      default:
        return block;
    }
  });
}

function readablePractice(question: PracticeQuestion): PracticeQuestion {
  return {
    ...question,
    statement: looseMaths(question.statement),
    choices: question.choices.map(looseMaths),
    explanation: looseMaths(question.explanation),
  };
}
