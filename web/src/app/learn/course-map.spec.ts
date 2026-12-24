import { describe, expect, it } from 'vitest';
import { neighbours } from './course-map.component';

describe('neighbours', () => {
  const map = {
    nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
    links: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'a', to: 'd' }],
  };

  it('gives what a block needs and what it opens, one link away', () => {
    expect([...neighbours('b', map)].sort()).toEqual(['a', 'b', 'c']);
    expect([...neighbours('d', map)].sort()).toEqual(['a', 'd']);
  });

  it('gives nothing when no block of this map is pointed at', () => {
    expect(neighbours(null, map).size).toBe(0);
    expect(neighbours('elsewhere', map).size).toBe(0);
  });
});
