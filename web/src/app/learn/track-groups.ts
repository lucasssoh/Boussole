import { CourseSummary } from '../core/api';

/** Where a track stands: studied already, written but not begun, or with no session yet. */
export type TrackState = 'running' | 'new' | 'unwritten';

/** A group of tracks on the home page: a domain (its ID), or a state, or the tracks without domain ('none'). */
export interface TrackGroup {
  readonly kind: 'domain' | 'state';
  readonly key: string;
  readonly tracks: readonly CourseSummary[];
}

const STATES: readonly TrackState[] = ['running', 'new', 'unwritten'];

export function trackState(track: CourseSummary): TrackState {
  if (track.written === 0) {
    return 'unwritten';
  }
  return track.lastStudied ? 'running' : 'new';
}

/** Tracks studied first, the last studied on top; then those not begun, then those with no session, by name. */
export function byRecency(a: CourseSummary, b: CourseSummary): number {
  return STATES.indexOf(trackState(a)) - STATES.indexOf(trackState(b))
    || (b.lastStudied ?? '').localeCompare(a.lastStudied ?? '')
    || a.name.localeCompare(b.name);
}

/** In progress, not started, with no session yet: the groups that have tracks, in that order. */
export function groupByState(tracks: readonly CourseSummary[]): TrackGroup[] {
  return STATES.map((state) => ({ kind: 'state' as const, key: state, tracks: tracks.filter((track) => trackState(track) === state).sort(byRecency) }))
    .filter((group) => group.tracks.length > 0);
}

/**
 * One group per domain, the domain studied last first, each track in it by {@link byRecency}; the
 * tracks that name no domain last, in a group of their own.
 */
export function groupByDomain(tracks: readonly CourseSummary[]): TrackGroup[] {
  const domains = new Map<string, CourseSummary[]>();
  for (const track of tracks) {
    if (track.domain) {
      domains.set(track.domain, [...(domains.get(track.domain) ?? []), track]);
    }
  }
  const groups: TrackGroup[] = [...domains].map(([key, found]) => ({ kind: 'domain' as const, key, tracks: [...found].sort(byRecency) }));
  groups.sort((a, b) => byRecency(a.tracks[0], b.tracks[0]));
  const none = tracks.filter((track) => !track.domain);
  return none.length > 0 ? [...groups, { kind: 'state', key: 'none', tracks: [...none].sort(byRecency) }] : groups;
}

/** When a track was last studied, in words of the interface's language: today, yesterday, 4 days ago… */
export function lastStudiedLabel(lastStudied: string | null, now: Date, language: string): string {
  if (!lastStudied) {
    return '';
  }
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((day(now) - day(new Date(lastStudied))) / 86_400_000);
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  if (days < 7) {
    return format.format(-Math.max(days, 0), 'day');
  }
  if (days < 30) {
    return format.format(-Math.floor(days / 7), 'week');
  }
  return days < 365 ? format.format(-Math.floor(days / 30), 'month') : format.format(-Math.floor(days / 365), 'year');
}
