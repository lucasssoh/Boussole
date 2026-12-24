/**
 * The colours of the tracks: seven places of a palette, in an order where two neighbours stay told
 * apart, colour-blind eyes included. Each place has a shade for Brume and one for Nuit, chosen for
 * their ground rather than computed (styles.css: --track-1 … --track-7, and --track-N-fill, the
 * ground of a text). The server gives each track its place the first time it lists it, never twice
 * in a domain while the palette lasts, and keeps it; the learner may choose another. The tracks
 * built into Boussole (their IDs start with boussole-) wear the colour of Boussole itself.
 */
export const TRACK_COLORS = 7;

/** The names of the colours, in their order: keys of {@code palette} in the texts of the interface. */
export const PALETTE_NAMES = ['cobalt', 'raspberry', 'violet', 'gold', 'cyan', 'bronze', 'orchid'] as const;

/** A colour of a track: {@code mark} for lines, dots, bars and text, {@code fill} under a text. */
export interface TrackColor {
  readonly mark: string;
  readonly fill: string;
}

const BUILT_IN = 'boussole-';

/** The colour of Boussole, worn by its built-in tracks. */
export const BRAND_COLOR: TrackColor = { mark: 'var(--track-brand)', fill: 'var(--track-brand-fill)' };

/** A track whose place is not known yet: a grey, never the colour of another track. */
export const UNKNOWN_COLOR: TrackColor = { mark: 'var(--track-unknown)', fill: 'var(--track-unknown-fill)' };

/** The colour of a track at its place in the palette; while the place is unknown, a grey. */
export function trackColor(id: string, place: number | null | undefined): TrackColor {
  if (id.startsWith(BUILT_IN)) {
    return BRAND_COLOR;
  }
  if (place === null || place === undefined) {
    return UNKNOWN_COLOR;
  }
  const at = (((place % TRACK_COLORS) + TRACK_COLORS) % TRACK_COLORS) + 1;
  return { mark: `var(--track-${at})`, fill: `var(--track-${at}-fill)` };
}

/** The places kept in this browser, by track, so that a page wears its colour before the tracks are listed. */
export function readPlaces(stored: string): Readonly<Record<string, number>> {
  try {
    const places: unknown = JSON.parse(stored);
    return places && typeof places === 'object' && !Array.isArray(places)
      ? Object.fromEntries(Object.entries(places).filter(([, place]) => Number.isInteger(place)))
      : {};
  } catch {
    return {};
  }
}

/** The colour at a place of the palette, from 0: for the choice of a colour. */
export function paletteColor(place: number): TrackColor {
  return trackColor('', place);
}

/**
 * The colour of a chapter, by its place in its track: the colour of the track, in two shades that
 * alternate, so that two chapters side by side differ and none wears the colour of another track.
 */
export function chapterTint(index: number): string {
  return index % 2 === 1 ? 'var(--subject-alt)' : 'var(--subject)';
}
