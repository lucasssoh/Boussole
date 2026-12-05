import { stageTitle } from './walkthrough-block.component';

describe('stage title', () => {
  it('drops the number its author put first, which Boussole shows beside it', () => {
    expect(stageTitle('② Alterner les pas', 2)).toBe('Alterner les pas');
    expect(stageTitle('2. On divise la ligne du pivot', 2)).toBe('On divise la ligne du pivot');
    expect(stageTitle('3) On barre la colonne', 3)).toBe('On barre la colonne');
    expect(stageTitle('Pas 1 : on pose le tableau', 1)).toBe('On pose le tableau');
    expect(stageTitle('Step 4 — the packet leaves', 4)).toBe('The packet leaves');
  });

  it('keeps a title that starts with another figure, or with only its number', () => {
    expect(stageTitle('Ligne 1 : le pivot', 1)).toBe('Ligne 1 : le pivot');
    expect(stageTitle('3 sommets restent', 3)).toBe('3 sommets restent');
    expect(stageTitle('2.5 kg de plus', 2)).toBe('2.5 kg de plus');
    expect(stageTitle('② Alterner', 3)).toBe('② Alterner');
    expect(stageTitle('Pas 2', 2)).toBe('Pas 2');
    expect(stageTitle('$x_1$ entre dans la base', 1)).toBe('$x_1$ entre dans la base');
  });
});
