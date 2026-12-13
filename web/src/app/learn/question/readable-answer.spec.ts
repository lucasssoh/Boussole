import { describe, expect, it } from 'vitest';
import { BlockView, ExerciseBlockView, ExerciseInput, McqBlockView } from '../../core/api';
import { GivenResponse, learnerAnswers, questionsOf, readableAnswer } from './readable-answer';

const base = { statement: [], minutes: 1, hints: { revealed: [], total: 0 }, progress: {} as never, reused: false, hook: false };

const mcq: McqBlockView = { ...base, type: 'mcq', id: 'q1', multiple: true, choices: ['Datagramme', 'Circuit virtuel', 'Les deux'], order: [2, 0, 1] };

function exercise(id: string, input: ExerciseInput): ExerciseBlockView {
  return { ...base, type: 'exercise', id, exerciseType: 'text', input };
}

function given(change: Partial<GivenResponse>): GivenResponse {
  return { picked: new Set(), value: '', gaps: {}, order: [], pairs: {}, answered: false, ...change };
}

describe('the learner answer as the Aside reads it', () => {
  it('gives the texts of the choices picked, in the order they are shown', () => {
    expect(readableAnswer(mcq, given({ picked: new Set([0, 2]) }))).toBe('Les deux ; Datagramme');
    expect(readableAnswer(mcq, given({}))).toBeNull();
  });

  it('gives a number with its unit, and the text of a short or free answer', () => {
    expect(readableAnswer(exercise('n', { kind: 'number', unit: 'bits' }), given({ value: ' 48 ' }))).toBe('48 bits');
    expect(readableAnswer(exercise('n', { kind: 'number', unit: null }), given({ value: '48' }))).toBe('48');
    expect(readableAnswer(exercise('t', { kind: 'text' }), given({ value: 'routage' }))).toBe('routage');
    expect(readableAnswer(exercise('f', { kind: 'free', paper: false, rubric: false }), given({ value: 'Le routeur lit\nla table.' })))
      .toBe('Le routeur lit\nla table.');
    expect(readableAnswer(exercise('t', { kind: 'text' }), given({ value: '   ' }))).toBeNull();
  });

  it('gives the values of the gaps filled, each with its number', () => {
    const fill = exercise('g', {
      kind: 'fill',
      gaps: [
        { number: 1, kind: 'text', options: null, unit: null },
        { number: 2, kind: 'choice', options: ['IP', 'MAC'], unit: null },
        { number: 3, kind: 'number', options: null, unit: null },
      ],
    });
    expect(readableAnswer(fill, given({ gaps: { 1: 'réseau', 2: 'MAC' } }))).toBe('[[1]] réseau ; [[2]] MAC');
  });

  it('gives the pairs made, and an order only once checked: it starts shuffled', () => {
    const match = exercise('m', { kind: 'match', lefts: ['IP', 'MAC'], rights: ['réseau', 'liaison'] });
    expect(readableAnswer(match, given({ pairs: { MAC: 'liaison' } }))).toBe('MAC => liaison');
    const order = exercise('o', { kind: 'order', items: ['b', 'a'] });
    expect(readableAnswer(order, given({ order: ['b', 'a'] }))).toBeNull();
    expect(readableAnswer(order, given({ order: ['a', 'b'], answered: true }))).toBe('a, then b');
  });

  it('finds the questions of a session and leaves out those with nothing given', () => {
    const blocks: BlockView[] = [{ type: 'prose', markdown: 'x' }, mcq, { type: 'example', label: 'e', blocks: [exercise('t', { kind: 'text' })], minutes: 1 }];
    const questions = questionsOf(blocks);
    expect([...questions.keys()]).toEqual(['q1', 't']);
    const answers = learnerAnswers(questions, new Map([
      ['q1', given({ picked: new Set([1]) })],
      ['t', given({})],
      ['unknown', given({ value: 'x' })],
    ]));
    expect(answers).toEqual([{ question: 'q1', answer: 'Circuit virtuel' }]);
  });
});
