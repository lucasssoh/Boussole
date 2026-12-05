import { clockDay, clockTime } from './clock.component';

describe('clock', () => {
  it('reads the time of day in 24 hours, two digits each', () => {
    expect(clockTime(new Date(2026, 11, 5, 0, 0))).toBe('00:00');
    expect(clockTime(new Date(2026, 11, 5, 9, 5))).toBe('09:05');
    expect(clockTime(new Date(2026, 11, 5, 14, 32))).toBe('14:32');
    expect(clockTime(new Date(2026, 11, 5, 23, 59))).toBe('23:59');
  });
});

describe('clock day', () => {
  it('names the day and the date, short, in the language of the interface', () => {
    const saturday = new Date(2026, 11, 5, 20, 39);
    expect(clockDay(saturday, 'fr')).toEqual({ weekday: 'sam.', date: '5 déc.' });
    expect(clockDay(saturday, 'en')).toEqual({ weekday: 'Sat', date: 'Dec 5' });
  });
});
