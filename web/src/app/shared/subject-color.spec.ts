import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, UNKNOWN_COLOR, chapterTint, readPlaces, trackColor } from './subject-color';

describe('trackColor', () => {
  it('wears the place the server gave', () => {
    expect(trackColor('oc', 0)).toEqual({ mark: 'var(--track-1)', fill: 'var(--track-1-fill)' });
    expect(trackColor('oc', 6).mark).toBe('var(--track-7)');
  });

  it('stays grey while its place is unknown, never the colour of another track', () => {
    expect(trackColor('reseaux', null)).toBe(UNKNOWN_COLOR);
    expect(trackColor('reseaux', undefined)).toBe(UNKNOWN_COLOR);
  });

  it('gives the built-in tracks the colour of Boussole', () => {
    expect(trackColor('boussole-guide', 3)).toBe(BRAND_COLOR);
  });
});

describe('readPlaces', () => {
  it('reads the places kept in the browser, and nothing from a text it cannot read', () => {
    expect(readPlaces('{"ac":0,"oc":4,"bad":"x"}')).toEqual({ ac: 0, oc: 4 });
    expect(readPlaces('')).toEqual({});
    expect(readPlaces('[1]')).toEqual({});
    expect(readPlaces('{')).toEqual({});
  });
});

describe('chapterTint', () => {
  it('alternates two shades of the colour of the track', () => {
    expect([0, 1, 2, 3].map(chapterTint)).toEqual(['var(--subject)', 'var(--subject-alt)', 'var(--subject)', 'var(--subject-alt)']);
  });
});
