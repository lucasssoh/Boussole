import { SessionPart } from '../core/api';
import { sessionPlan } from './session-screens';
import { readingParts, stepAt } from './reading';

const long = 'x'.repeat(400);
const question = (id: string) => ({ type: 'mcq', id }) as unknown as SessionPart['blocks'][number];
const text = { type: 'prose', markdown: long } as SessionPart['blocks'][number];
const plan = sessionPlan([
  { kind: 'warmup', id: null, title: null, blocks: [question('a1')] },
  { kind: 'notion', id: 'n1', title: 'Pivot', blocks: [text, question('a2')] },
]);

describe('the reading page', () => {
  it('shows the steps reached, each under its part', () => {
    expect(readingParts(plan, 1, true)).toEqual([{ index: 0, steps: [1] }]);
    expect(readingParts(plan, 2, true)).toEqual([{ index: 0, steps: [1] }, { index: 1, steps: [2] }]);
    expect(readingParts(plan, 3, true)).toEqual([{ index: 0, steps: [1] }, { index: 1, steps: [2, 3] }]);
  });

  it('without the questions, drops the parts that only hold questions', () => {
    expect(readingParts(plan, 3, false)).toEqual([{ index: 1, steps: [2] }]);
  });

  it('knows the step being read', () => {
    const steps = [{ at: 1, top: -500 }, { at: 2, top: 80 }, { at: 3, top: 900 }];
    expect(stepAt(steps, 300)).toBe(2);
    expect(stepAt(steps, -600)).toBeNull();
  });
});
