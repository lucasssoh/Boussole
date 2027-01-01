import { Review, ReviewAnswered, ReviewQuestion } from '../core/api';
import { shownMinutes } from '../learn/step-time';

/** What the home page says of the review: a series to begin or go on with, done for today, or nothing due yet. */
export type ReviewState = 'begin' | 'goOn' | 'done' | 'later' | 'none';

export function reviewState(review: Review): ReviewState {
  if (review.left.length > 0) {
    return review.answered.length > 0 ? 'goOn' : 'begin';
  }
  if (review.answered.length > 0) {
    return 'done';
  }
  return review.nextDay || review.tracks.some((track) => !track.reviewed) ? 'later' : 'none';
}

/** The time of the questions left, in whole minutes. */
export function reviewMinutes(questions: readonly ReviewQuestion[]): number {
  return shownMinutes(questions.reduce((sum, question) => sum + question.minutes, 0));
}

/** The tracks of some questions, once each, in the order they come. */
export function tracksOf(questions: readonly ReviewQuestion[]): { id: string; name: string; lang: string }[] {
  return [...new Map(questions.map((question) => [question.subject, { id: question.subject, name: question.subjectName, lang: question.lang }])).values()];
}

/** How many answers were right. */
export function foundAgain(answered: readonly ReviewAnswered[]): number {
  return answered.filter((answer) => answer.verdict === 'correct').length;
}

/** A day such as 2027-01-08 in words: 8 January, 8 janvier. */
export function dayLabel(day: string, language: string): string {
  return new Date(day + 'T12:00:00').toLocaleDateString(language, { day: 'numeric', month: 'long' });
}
