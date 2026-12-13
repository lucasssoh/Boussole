import { describe, expect, it } from 'vitest';
import { SearchableSession, fold, searchSessions } from './session-search';

function session(id: string, title: string, subject = 'ac', builtIn = false): SearchableSession {
  return { subject, subjectName: subject.toUpperCase(), builtIn, id, title };
}

const SESSIONS = [
  session('s112', 'Programmation dynamique'),
  session('s11', 'Diviser pour régner'),
  session('s111', 'Le Master Theorem'),
  session('s110', 'Récurrences'),
  session('s2', 'Arbres de recherche'),
  session('x151', 'Algorithme de Baker'),
  session('r149', 'Révision express : élagage alpha-bêta'),
  session('s5', 'Contre-exemples et surélagage', 'ia'),
  session('s31', 'Élagage d’un arbre de jeu', 'ia'),
];

const ids = (query: string) => searchSessions(SESSIONS, query).map((found) => found.id);

describe('finding a session', () => {
  it('finds it by its ID, case ignored', () => {
    expect(ids('x151')).toEqual(['x151']);
    expect(ids('R149')).toEqual(['r149']);
  });

  it('lists the sessions whose ID begins so, the exact one first, then by their numbers', () => {
    expect(ids('s11')).toEqual(['s11', 's110', 's111', 's112']);
    expect(ids('s1')).toEqual(['s11', 's110', 's111', 's112']);
  });

  it('finds a session by its number alone', () => {
    expect(ids('151')).toEqual(['x151']);
  });

  it('finds words of the title, accents and case ignored', () => {
    expect(ids('baker')).toEqual(['x151']);
    expect(ids('elagage')).toContain('s31');
    expect(ids('ÉLAGAGE')).toContain('r149');
    expect(ids('regner')).toEqual(['s11']);
  });

  it('needs every word of the query', () => {
    expect(ids('elagage arbre')).toEqual(['s31']);
    expect(ids('elagage zzz')).toEqual([]);
  });

  it('puts a word that begins a word of the title before one found inside a word', () => {
    expect(ids('elagage')).toEqual(['r149', 's31', 's5']);
  });

  it('puts the learner’s tracks before the built-in ones', () => {
    const found = searchSessions([session('s1', 'Getting started', 'boussole-getting-started', true), session('s1', 'Graphes', 'oc')], 's1');

    expect(found.map((entry) => entry.subject)).toEqual(['oc', 'boussole-getting-started']);
  });

  it('finds nothing for an empty query, and keeps to the limit', () => {
    expect(ids('  ')).toEqual([]);
    expect(searchSessions(SESSIONS, 's', 2)).toHaveLength(2);
  });

  it('folds accents and capitals', () => {
    expect(fold('Élagage Bêta')).toBe('elagage beta');
  });
});
