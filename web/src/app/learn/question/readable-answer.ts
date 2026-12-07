import { BlockView, ExerciseBlockView, LearnerAnswer, McqBlockView } from '../../core/api';

/** What the learner has given to a question so far, as its state keeps it. */
export interface GivenResponse {
  picked: ReadonlySet<number>;
  value: string;
  gaps: Readonly<Record<number, string>>;
  order: readonly string[];
  pairs: Readonly<Record<string, string>>;
  /** Checked: an arrangement of items counts only then, since it starts shuffled rather than empty. */
  answered: boolean;
}

/**
 * The learner's answer as they gave it, in words the Aside can read: the texts of the choices
 * picked, the values of the gaps, the text written. {@code null} when there is nothing yet.
 */
export function readableAnswer(question: McqBlockView | ExerciseBlockView, given: GivenResponse): string | null {
  if (question.type === 'mcq') {
    const picked = question.order.filter((index) => given.picked.has(index)).map((index) => question.choices[index]);
    return orNull(picked.join(' ; '));
  }
  const input = question.input;
  switch (input.kind) {
    case 'number':
      return given.value.trim() === '' ? null : [given.value.trim(), input.unit].filter(Boolean).join(' ');
    case 'text':
    case 'free':
      return orNull(given.value.trim());
    case 'fill':
      return orNull(input.gaps
        .filter((gap) => (given.gaps[gap.number] ?? '').trim() !== '')
        .map((gap) => `[[${gap.number}]] ${given.gaps[gap.number].trim()}`)
        .join(' ; '));
    case 'order':
      return given.answered ? orNull(given.order.join(', then ')) : null;
    case 'match':
      return orNull(input.lefts
        .filter((left) => (given.pairs[left] ?? '') !== '')
        .map((left) => `${left} => ${given.pairs[left]}`)
        .join(' ; '));
    case 'unreadable':
      return null;
  }
}

/** The questions of a session, those of nested blocks included, by their ID. */
export function questionsOf(blocks: readonly BlockView[]): Map<string, McqBlockView | ExerciseBlockView> {
  const found = new Map<string, McqBlockView | ExerciseBlockView>();
  const walk = (list: readonly BlockView[]) => {
    for (const block of list) {
      if (block.type === 'mcq' || block.type === 'exercise') {
        found.set(block.id, block);
      } else if ('blocks' in block && Array.isArray(block.blocks)) {
        walk(block.blocks as BlockView[]);
      }
    }
  };
  walk(blocks);
  return found;
}

/** The learner's answers to the questions given, in readable text; those with nothing yet are left out. */
export function learnerAnswers(questions: ReadonlyMap<string, McqBlockView | ExerciseBlockView>, given: ReadonlyMap<string, GivenResponse>): LearnerAnswer[] {
  const answers: LearnerAnswer[] = [];
  for (const [id, response] of given) {
    const question = questions.get(id);
    const answer = question ? readableAnswer(question, response) : null;
    if (answer !== null) {
      answers.push({ question: id, answer });
    }
  }
  return answers;
}

function orNull(text: string): string | null {
  return text === '' ? null : text;
}
