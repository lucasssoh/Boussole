import { describe, expect, it } from 'vitest';
import { PracticeQuestion } from './api';
import { HISTORY_EXCHANGES, Practice, Turn, attemptOf, pendingAsk, stepAfterCheck, checkPractice, formatTokens, isMultiple, pickChoice, readableTurn, recentHistory, usageShare } from './assistant';

const question: PracticeQuestion = { statement: 's', choices: ['a', 'b', 'c'], correct: [0, 2], explanation: 'e' };

function exchange(n: number): Turn[] {
  return [
    { role: 'learner', text: `q${n}` },
    { role: 'assistant', text: `raw${n}`, blocks: [], practice: null },
  ];
}

describe('the history sent with a question', () => {
  it('keeps the last eight exchanges, with the raw text of the answers', () => {
    const turns = Array.from({ length: 11 }, (_, n) => exchange(n)).flat();
    const history = recentHistory(turns);
    expect(history).toHaveLength(2 * HISTORY_EXCHANGES);
    expect(history[0]).toEqual({ role: 'learner', text: 'q3' });
    expect(history[1]).toEqual({ role: 'assistant', text: 'raw3' });
    expect(history.at(-1)).toEqual({ role: 'assistant', text: 'raw10' });
  });

  it('leaves out a question that has no answer yet', () => {
    const turns: Turn[] = [...exchange(0), { role: 'learner', text: 'again' }];
    expect(recentHistory(turns)).toEqual([
      { role: 'learner', text: 'q0' },
      { role: 'assistant', text: 'raw0' },
    ]);
  });

  it('is empty at the start', () => {
    expect(recentHistory([])).toEqual([]);
  });
});

describe('a practice question', () => {
  it('is checked on this device: right, wrong and missed choices', () => {
    expect(checkPractice(question, [0, 1]).choices).toEqual(['right', 'wrong', 'missed']);
    expect(checkPractice(question, [0, 1]).right).toBe(false);
    expect(checkPractice(question, [0, 2])).toEqual({ right: true, choices: ['right', 'none', 'right'] });
  });

  it('takes one pick for one right answer and several for more', () => {
    const single = { ...question, correct: [1] };
    expect(isMultiple(single)).toBe(false);
    expect(pickChoice(single, [0], 2)).toEqual([2]);
    expect(isMultiple(question)).toBe(true);
    expect(pickChoice(question, [2], 0)).toEqual([0, 2]);
    expect(pickChoice(question, [0, 2], 0)).toEqual([2]);
  });
});

describe('the tokens of the day', () => {
  it('are written in the way of the language', () => {
    expect(formatTokens(61000, 'en')).toBe('61,000');
    expect(formatTokens(61000, 'fr').replace(/\s/g, ' ')).toBe('61 000');
  });

  it('fill the gauge up to the limit and no further', () => {
    expect(usageShare(50, 100)).toBe(0.5);
    expect(usageShare(150, 100)).toBe(1);
    expect(usageShare(0, 100)).toBe(0);
    expect(usageShare(5, 0)).toBe(1);
  });
});

describe('the practice loop', () => {
  const practice = (picked: number[]): Practice => ({ question, picked, checked: true, closed: false });

  it('answers a wrong pick at once, as an attempt that is not a verification', () => {
    const step = stepAfterCheck(practice([0, 1]));
    expect(step).toEqual({ kind: 'again', attempt: { statement: 's', choices: ['a', 'b', 'c'], correct: [0, 2], picked: [0, 1], verification: false } });
  });

  it('waits after a right pick: nothing is sent until a button', () => {
    expect(stepAfterCheck(practice([0, 2]))).toEqual({ kind: 'wait' });
  });

  it('asks to be checked with verification true', () => {
    expect(attemptOf(practice([0, 2]), true).verification).toBe(true);
  });
});

describe('the practice loop switched off', () => {
  const practice = (picked: number[]): Practice => ({ question, picked, checked: true, closed: false });

  it('offers the explanation on a wrong pick instead of sending it', () => {
    expect(stepAfterCheck(practice([0, 1]), false)).toEqual({ kind: 'offer' });
  });

  it('shows the explanation only after a right pick', () => {
    expect(stepAfterCheck(practice([0, 2]), false)).toEqual({ kind: 'done' });
  });

  it('keeps the loop on by default', () => {
    expect(stepAfterCheck(practice([0, 1])).kind).toBe('again');
    expect(stepAfterCheck(practice([0, 2])).kind).toBe('wait');
  });
});

describe('the question to ask again after a reload or a failure', () => {
  const attempt = { statement: 's', choices: ['a', 'b'], correct: [0], picked: [1], verification: false };

  it('is the last turn when it is the learner\'s, with its step by step flag', () => {
    expect(pendingAsk([...exchange(0), { role: 'learner', text: 'pourquoi ?', steps: true }]))
      .toEqual({ question: 'pourquoi ?', steps: true, attempt: null });
    expect(pendingAsk([{ role: 'learner', text: 'encore' }])).toEqual({ question: 'encore', steps: false, attempt: null });
  });

  it('sends again the practice answer of a hidden turn', () => {
    expect(pendingAsk([...exchange(0), { role: 'learner', text: '', hidden: true, attempt }]))
      .toEqual({ question: '', steps: false, attempt });
  });

  it('is nothing when the last turn is an answer, or there is no turn', () => {
    expect(pendingAsk(exchange(0))).toBeNull();
    expect(pendingAsk([])).toBeNull();
  });
});

describe('an answer as the learner reads it', () => {
  it('turns the maths models write into maths, in the text, the walkthroughs and the practice question', () => {
    const turn = readableTurn({
      role: 'assistant',
      text: 'raw',
      blocks: [
        { type: 'prose', markdown: 'Soit `(i, c)` et \\(x\\).' },
        { type: 'walkthrough', title: 't', stages: [{ title: 's', blocks: [{ type: 'prose', markdown: '`K[i][c] = 0`' }] }], minutes: 1 },
      ],
      practice: { question: { statement: 'Que vaut \\(K[0][c]\\) ?', choices: ['`0`', '`c + 1`'], correct: [0], explanation: '' }, picked: [], checked: false, closed: false },
    });

    expect(turn).toEqual({
      role: 'assistant',
      text: 'raw',
      blocks: [
        { type: 'prose', markdown: 'Soit $(i, c)$ et $x$.' },
        { type: 'walkthrough', title: 't', stages: [{ title: 's', blocks: [{ type: 'prose', markdown: '$K[i][c] = 0$' }] }], minutes: 1 },
      ],
      practice: { question: { statement: 'Que vaut $K[0][c]$ ?', choices: ['`0`', '$c + 1$'], correct: [0], explanation: '' }, picked: [], checked: false, closed: false },
    });
    expect(readableTurn(turn)).toEqual(turn);
  });
});
