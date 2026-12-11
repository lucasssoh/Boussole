import { describe, expect, it } from 'vitest';
import { Cap } from '../core/api';
import { clockTime, dayName, daysBetween, duration, fullDay, isEvening, paceText, slotText, slotsOf, weekday } from './cap-format';

describe('the Heading in words', () => {
  it('writes the time of day in the way of each language', () => {
    expect(clockTime('19:30', 'fr')).toBe('19 h 30');
    expect(clockTime('09:00', 'fr')).toBe('9 h');
    expect(clockTime('19:30', 'en')).toBe('7:30 pm');
    expect(clockTime('12:00', 'en')).toBe('12 pm');
    expect(slotText({ start: '19:30', end: '22:30' }, 'fr')).toBe('19 h 30 – 22 h 30');
  });

  it('writes a length of time in whole hours and minutes', () => {
    expect(duration(45, 'fr')).toBe('45 min');
    expect(duration(90, 'fr')).toBe('1 h 30');
    expect(duration(65, 'fr')).toBe('1 h 05');
    expect(duration(90, 'en')).toBe('1 h 30 min');
    expect(duration(120, 'en')).toBe('2 h');
  });

  it('names the days', () => {
    expect(dayName('2026-12-12', 'fr')).toBe('Samedi 12');
    expect(fullDay('2026-12-12', 'fr')).toBe('Samedi 12 décembre');
    expect(dayName('2026-12-12', 'en')).toBe('Saturday 12');
    expect(daysBetween('2026-12-08', '2026-12-14')).toBe(6);
    expect(weekday('2026-12-14')).toBe(1);
    expect(paceText(1.5, 'fr')).toBe('× 1,5');
  });

  it('takes the free time of a day from its exception, else from its day of the week', () => {
    const cap = {
      week: [{ weekday: 1, slots: [{ start: '19:30', end: '22:30' }] }],
      exceptions: [{ day: '2026-12-21', slots: [] }],
    } as unknown as Cap;
    expect(slotsOf(cap, '2026-12-14')).toEqual([{ start: '19:30', end: '22:30' }]);
    expect(slotsOf(cap, '2026-12-21')).toEqual([]);
    expect(isEvening(slotsOf(cap, '2026-12-14'))).toBe(true);
  });
});
