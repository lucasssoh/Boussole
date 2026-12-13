/** A session the search can find: its ID and title, and the track it belongs to. */
export interface SearchableSession {
  subject: string;
  subjectName: string;
  /** A track shipped inside Boussole: after the learner's own when both match as well. */
  builtIn: boolean;
  id: string;
  title: string;
}

/** How well a session matches, best first. */
const Tier = { ExactId: 0, IdPrefix: 1, NumberPrefix: 2, WordStart: 3, Inside: 4 } as const;
type Tier = (typeof Tier)[keyof typeof Tier];

/** Lower case, without accents: « Élagage » and « elagage » are the same word. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The sessions a query finds, best first, at most {@code limit}.
 *
 * - A session ID, whole or its beginning, case ignored: `s11` gives s11 first, then s110, s111…
 *   in the order of their numbers. Digits alone give the sessions numbered so: `151` finds x151.
 * - Otherwise words of the title, case and accents ignored: every word of the query is in the
 *   title (or begins the ID); those that begin a word of the title come first.
 * - At the same match, the learner's tracks before the built-in ones, then the order given.
 */
export function searchSessions(sessions: readonly SearchableSession[], query: string, limit = 20): SearchableSession[] {
  const wanted = fold(query).trim();
  if (wanted === '') {
    return [];
  }
  const words = wanted.split(/\s+/);
  const found = sessions.flatMap((session, index) => {
    const tier = match(session, wanted, words);
    return tier === null ? [] : [{ session, index, tier }];
  });
  found.sort((a, b) =>
    a.tier - b.tier
    || Number(a.session.builtIn) - Number(b.session.builtIn)
    || (a.tier <= Tier.NumberPrefix ? byId(a.session.id, b.session.id) : 0)
    || a.index - b.index);
  return found.slice(0, limit).map((entry) => entry.session);
}

function match(session: SearchableSession, wanted: string, words: readonly string[]): Tier | null {
  const id = fold(session.id);
  if (words.length === 1) {
    if (id === wanted) {
      return Tier.ExactId;
    }
    if (id.startsWith(wanted)) {
      return Tier.IdPrefix;
    }
    if (/^\d+$/.test(wanted) && (/\d+/.exec(id)?.[0] ?? '').startsWith(wanted)) {
      return Tier.NumberPrefix;
    }
  }
  const title = fold(session.title);
  const titleWords = title.split(/[^\p{L}\p{N}]+/u);
  let tier: Tier = Tier.WordStart;
  for (const word of words) {
    if (id.startsWith(word) || titleWords.some((titleWord) => titleWord.startsWith(word))) {
      continue;
    }
    if (!title.includes(word)) {
      return null;
    }
    tier = Tier.Inside;
  }
  return tier;
}

/** Shorter IDs first, then by their numbers: s11, s110, s111, s112… */
function byId(a: string, b: string): number {
  return a.length - b.length || a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}
