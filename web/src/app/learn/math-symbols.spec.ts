import { describe, expect, it } from 'vitest';
import { LexiconTerm } from '../core/api';
import { drawnText, mathSymbols } from './math-symbols';

const term = (id: string, name: string, aliases: string[] = []): LexiconTerm => ({ id, term: name, aliases, definition: '', see: [] });

describe('mathSymbols', () => {
  it('knows the terms and aliases written whole as a formula, and only those', () => {
    const symbols = mathSymbols([term('opt', '$OPT$'), term('m2', 'Seconde machine', ['$M_2$', 'M2']), term('ls', 'List Scheduling')]);
    expect(symbols).toEqual([
      { id: 'opt', tex: 'OPT', drawn: 'OPT', indexed: false },
      { id: 'm2', tex: 'M_2', drawn: 'M2', indexed: true },
    ]);
  });

  it('reads what KaTeX draws for an indexed symbol', () => {
    expect(drawnText('C_{\\max}')).toBe('Cmax');
    expect(drawnText('p_{j}')).toBe('pj');
    expect(drawnText('\\mathrm{OPT}')).toBe('OPT');
  });
});
