/**
 * The colour of a subject, the same every time: picked from a palette by its ID. Each colour keeps
 * white text readable (4.5:1) and is told apart from its neighbours by lightness as well as hue.
 */
const PALETTE = ['#a61e4d', '#1864ab', '#c2410c', '#5c7cfa', '#0b7a5f', '#2b8a3e', '#862e9c', '#6741d9'];

/** The tracks built into Boussole (their IDs start with boussole-) wear the colour of Boussole itself. */
const BUILT_IN = 'boussole-';
const BRAND = '#0b7a5f';

/**
 * The colour of a subject among the learner's subjects (`known`): two of them never share one while
 * the palette has a colour left. Without the others, the colour its ID picks.
 */
export function subjectColor(id: string, known: readonly string[] = []): string {
  if (id.startsWith(BUILT_IN)) {
    return BRAND;
  }
  return subjectColors([...known, id]).get(id) ?? PALETTE[preferred(id)];
}

/**
 * A colour for each subject, without two alike while the palette lasts. Each keeps the colour its
 * ID picks, unless another wants it too: the first by ID keeps it, the others take the next colour
 * free. Adding a subject moves only a subject that wanted the same colour.
 */
export function subjectColors(ids: readonly string[]): Map<string, string> {
  const own = [...new Set(ids)].filter((id) => !id.startsWith(BUILT_IN)).sort();
  const taken = new Map<number, string>();
  const waiting: string[] = [];
  for (const id of own) {
    const wanted = preferred(id);
    if (taken.has(wanted)) {
      waiting.push(id);
    } else {
      taken.set(wanted, id);
    }
  }
  for (const id of waiting) {
    const start = preferred(id);
    const free = PALETTE.findIndex((_, step) => !taken.has((start + step) % PALETTE.length));
    if (free !== -1) {
      taken.set((start + free) % PALETTE.length, id);
    }
  }
  const colors = new Map<string, string>();
  taken.forEach((id, index) => colors.set(id, PALETTE[index]));
  // Past the size of the palette, a subject wears the colour its ID picks, shared.
  own.filter((id) => !colors.has(id)).forEach((id) => colors.set(id, PALETTE[preferred(id)]));
  return colors;
}

function preferred(id: string): number {
  let hash = 0;
  for (const character of id) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return Math.abs(hash) % PALETTE.length;
}
