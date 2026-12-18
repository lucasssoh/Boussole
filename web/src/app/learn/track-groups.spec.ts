import { describe, expect, it } from 'vitest';
import { CourseSummary } from '../core/api';
import { groupByDomain, groupByState, lastStudiedLabel, trackState } from './track-groups';

const track = (id: string, domain: string | null, lastStudied: string | null, written = 5): CourseSummary => ({
  id, name: id.toUpperCase(), lang: 'fr', description: null, planned: written, written, finished: 0, lastStudied, resume: null,
  languages: ['fr'], builtIn: false, starter: false, color: 0, domain, chapters: [],
});

describe('trackState', () => {
  it('tells a track studied, one not begun, and one with no session', () => {
    expect(trackState(track('oc', 'it', '2026-12-17T10:00:00Z'))).toBe('running');
    expect(trackState(track('finance', 'biz', null))).toBe('new');
    expect(trackState(track('formalisme', 'math', null, 0))).toBe('unwritten');
  });
});

describe('groupByDomain', () => {
  const tracks = [
    track('oc', 'information-technology', '2026-12-14T10:00:00Z'),
    track('anglais', 'languages', '2026-12-09T10:00:00Z'),
    track('lmc', 'information-technology', '2026-12-17T10:00:00Z'),
    track('tcp', 'information-technology', null),
    track('notes', null, null),
  ];

  it('puts the domain studied last first, its tracks studied last first, those not begun after', () => {
    const groups = groupByDomain(tracks);
    expect(groups.map((group) => group.key)).toEqual(['information-technology', 'languages', 'none']);
    expect(groups[0].tracks.map((found) => found.id)).toEqual(['lmc', 'oc', 'tcp']);
  });

  it('keeps the tracks that name no domain last, in a group of their own', () => {
    expect(groupByDomain(tracks).at(-1)).toMatchObject({ kind: 'state', key: 'none' });
  });
});

describe('groupByState', () => {
  it('shows only the states that have tracks, in progress first', () => {
    const groups = groupByState([track('oc', 'it', null), track('lmc', 'it', '2026-12-17T10:00:00Z')]);
    expect(groups.map((group) => [group.key, group.tracks.map((found) => found.id)])).toEqual([['running', ['lmc']], ['new', ['oc']]]);
  });
});

describe('lastStudiedLabel', () => {
  const now = new Date(2026, 11, 18, 21, 0);
  it('says yesterday, days, then weeks, in the language asked', () => {
    expect(lastStudiedLabel(new Date(2026, 11, 17, 23, 0).toISOString(), now, 'fr')).toBe('hier');
    expect(lastStudiedLabel(new Date(2026, 11, 14, 9, 0).toISOString(), now, 'en')).toBe('4 days ago');
    expect(lastStudiedLabel(new Date(2026, 11, 2, 9, 0).toISOString(), now, 'fr')).toBe('il y a 2 semaines');
    expect(lastStudiedLabel(null, now, 'fr')).toBe('');
  });
});
