import { describe, expect, it } from 'vitest';
import { subjectColor, subjectColors } from './subject-color';

describe('subjectColors', () => {
  it('gives each of the learner subjects a colour of its own', () => {
    const colors = subjectColors(['ac', 'acl', 'lmc', 'oc', 'reseaux']);
    expect(new Set(colors.values()).size).toBe(5);
  });

  it('lets the first by ID keep the colour several want', () => {
    expect(subjectColors(['lmc', 'acl', 'ac']).get('ac')).toBe(subjectColor('ac'));
    expect(subjectColors(['ac', 'oc']).get('oc')).toBe(subjectColor('oc'));
  });

  it('shares colours only past the size of the palette', () => {
    const ids = Array.from({ length: 10 }, (_, at) => `track-${at}`);
    expect(new Set(subjectColors(ids).values()).size).toBe(8);
    expect(subjectColors(ids).size).toBe(10);
  });
});

describe('subjectColor', () => {
  it('is the same alone and among the others when no one else wants it', () => {
    expect(subjectColor('reseaux', ['ac', 'oc'])).toBe(subjectColor('reseaux'));
  });

  it('moves a subject whose colour another one took first', () => {
    expect(subjectColor('acl', ['ac'])).not.toBe(subjectColor('ac', ['acl']));
  });

  it('gives the built-in tracks the colour of Boussole', () => {
    expect(subjectColor('boussole-guide', ['ac'])).toBe('#0b7a5f');
  });
});
