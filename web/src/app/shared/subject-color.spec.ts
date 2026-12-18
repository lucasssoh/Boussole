import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, TRACK_COLORS, chapterTint, paletteColor, trackColor } from './subject-color';

describe('trackColor', () => {
  it('wears the place the server gave', () => {
    expect(trackColor('oc', 0)).toEqual({ mark: 'var(--track-1)', fill: 'var(--track-1-fill)' });
    expect(trackColor('oc', 6).mark).toBe('var(--track-7)');
  });

  it('picks a place from the ID while the server has not said, the same every time', () => {
    const color = trackColor('reseaux', null);
    expect(color).toEqual(trackColor('reseaux', undefined));
    expect(Array.from({ length: TRACK_COLORS }, (_, at) => paletteColor(at).mark)).toContain(color.mark);
  });

  it('gives the built-in tracks the colour of Boussole', () => {
    expect(trackColor('boussole-guide', 3)).toBe(BRAND_COLOR);
  });
});

describe('chapterTint', () => {
  it('alternates two shades of the colour of the track', () => {
    expect([0, 1, 2, 3].map(chapterTint)).toEqual(['var(--subject)', 'var(--subject-alt)', 'var(--subject)', 'var(--subject-alt)']);
  });
});
