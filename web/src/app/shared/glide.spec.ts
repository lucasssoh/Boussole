import { describe, expect, it } from 'vitest';
import { GLIDE_MS, glideAt } from './glide';

describe('glideAt', () => {
  it('starts where the page is and ends exactly where it goes', () => {
    expect(glideAt(100, 700, 0)).toBe(100);
    expect(glideAt(100, 700, GLIDE_MS)).toBe(700);
  });

  it('never goes past its end, nor before its start', () => {
    expect(glideAt(100, 700, GLIDE_MS * 3)).toBe(700);
    expect(glideAt(100, 700, -5)).toBe(100);
  });

  it('covers most of the way first, up as well as down', () => {
    expect(glideAt(0, 800, GLIDE_MS / 2)).toBe(700);
    expect(glideAt(800, 0, GLIDE_MS / 2)).toBe(100);
  });
});
