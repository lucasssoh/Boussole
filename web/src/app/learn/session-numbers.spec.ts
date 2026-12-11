import { describe, expect, it } from 'vitest';
import { numberRange, sessionNumbers } from './session-numbers';

describe('the number of a session on the map', () => {
  it('is the number of its ID, the one its file carries', () => {
    const numbers = sessionNumbers(['s11', 's61', 's62', 'r19', 'e69', 'x151']);

    expect([...numbers.values()]).toEqual([11, 61, 62, 19, 69, 151]);
  });

  it('is its place in the track when its ID has no digits', () => {
    const numbers = sessionNumbers(['intro', 's2', 'end']);

    expect(numbers.get('intro')).toBe(1);
    expect(numbers.get('s2')).toBe(2);
    expect(numbers.get('end')).toBe(3);
  });

  it('gives a chapter the numbers of its first and last sessions', () => {
    expect(numberRange([61, 62, 66, 69])).toBe('61–69');
    expect(numberRange([114])).toBe('114');
    expect(numberRange([])).toBeUndefined();
  });
});
