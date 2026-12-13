import { describe, expect, it } from 'vitest';
import { BlockView } from '../core/api';
import { shownMinutes, stepMinutes } from './step-time';

const prose = (minutes: number): BlockView => ({ type: 'prose', markdown: 'Texte.', minutes });

describe('the time of a step', () => {
  it('adds up what its blocks take', () => {
    const blocks: BlockView[] = [
      prose(1.2),
      { type: 'walkthrough', title: 'Pas à pas', stages: [], minutes: 2.5 },
      { type: 'algorithm', label: '', lines: [], minutes: 0.4 },
    ];

    expect(stepMinutes(blocks)).toBeCloseTo(4.1);
  });

  it('counts nothing for what opens beside the text', () => {
    const blocks: BlockView[] = [prose(1), { type: 'pdf', label: 'Cours', path: 'cours.pdf', page: null }, { type: 'link', label: 'Page', url: 'https://example.org' }];

    expect(stepMinutes(blocks)).toBe(1);
  });

  it('shows whole minutes, never less than one', () => {
    expect(shownMinutes(0.2)).toBe(1);
    expect(shownMinutes(2.4)).toBe(2);
    expect(shownMinutes(2.5)).toBe(3);
    expect(shownMinutes(11.75)).toBe(12);
  });
});
