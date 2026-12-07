import { describe, expect, it } from 'vitest';
import { storedAnswers } from './session-run';

describe('storedAnswers', () => {
  it('reads the answers kept for a replay', () => {
    localStorage.setItem('boussole.replay.s.a', JSON.stringify([['q1', { verdict: 'correct', stars: 3 }]]));
    expect(storedAnswers('replay.s.a').get('q1')).toEqual({ verdict: 'correct', stars: 3 });
  });

  it('starts with no answer when nothing or something unreadable is kept', () => {
    localStorage.setItem('boussole.replay.s.b', '');
    localStorage.setItem('boussole.replay.s.c', '{oops');
    expect(storedAnswers('replay.s.b').size).toBe(0);
    expect(storedAnswers('replay.s.c').size).toBe(0);
  });
});
