import { describe, expect, it } from 'vitest';
import { projectCommand } from './project-command';

describe('projectCommand', () => {
  it('names the track and the project', () => {
    expect(projectCommand('oc', 'atelier', 'fr', ['fr'])).toBe('boussole project oc atelier');
  });

  it('says which version when the track has several', () => {
    expect(projectCommand('boussole-course-format', 'quiz', 'fr', ['en', 'fr'])).toBe('boussole project boussole-course-format quiz --lang fr');
  });
});
