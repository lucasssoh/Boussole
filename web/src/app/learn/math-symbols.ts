import { LexiconTerm } from '../core/api';

/** A symbol of the lexicon, written as a formula ($OPT$, $M_2$): its source without spaces, and the text KaTeX draws for it. */
export interface MathSymbol {
  id: string;
  tex: string;
  /** What the drawn symbol reads as, letters and digits only: « M2 » for $M_2$, « Cmax » for $C_{\max}$. */
  drawn: string;
  /** Has an index or an exponent, so it can be found inside a larger formula. */
  indexed: boolean;
}

/**
 * The symbols of the lexicon: each term or alias written whole as an inline formula. The lexicon
 * keeps its format; a term such as `term: "$OPT$"` or an alias `"$M_2$"` makes the symbol known.
 */
export function mathSymbols(lexicon: readonly LexiconTerm[]): MathSymbol[] {
  const symbols: MathSymbol[] = [];
  for (const term of lexicon) {
    for (const name of [term.term, ...term.aliases]) {
      const match = /^\$([^$]+)\$$/u.exec(name.trim());
      if (match) {
        const tex = texKey(match[1]);
        symbols.push({ id: term.id, tex, drawn: drawnText(tex), indexed: /[_^]/u.test(tex) });
      }
    }
  }
  return symbols;
}

/** The source of a formula without its spaces, for comparing. */
export function texKey(tex: string): string {
  return tex.replace(/\s+/gu, '');
}

/** The letters and digits a formula shows: commands such as \max keep their name, braces and marks go. */
export function drawnText(tex: string): string {
  return tex.replace(/\\(?:mathrm|text|operatorname|mathit|mathbf)\b/gu, '').replace(/\\([A-Za-z]+)/gu, '$1').replace(/[^\p{L}\p{N}]/gu, '');
}
