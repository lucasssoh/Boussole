import { describe, expect, it } from 'vitest';
import { BlockView, SessionPart } from '../core/api';
import { sessionPlan } from './session-screens';
import { foundations, sessionOutline } from './session-outline';

const prose = (minutes: number): BlockView => ({ type: 'prose', markdown: 'x'.repeat(400), minutes } as unknown as BlockView);
const mcq = (id: string, minutes = 1): BlockView => ({ type: 'mcq', id, minutes } as unknown as BlockView);
const part = (kind: string, blocks: BlockView[], title: string | null = null): SessionPart => ({ kind, id: null, title, blocks } as unknown as SessionPart);

const plan = sessionPlan([
  part('warmup', [mcq('w1'), mcq('w2'), mcq('w3')]),
  part('notion', [prose(4), mcq('a1', 2)], 'Architecture'),
]);

describe('sessionOutline', () => {
  it('gives each part its explanations, questions and minutes', () => {
    const outline = sessionOutline(plan, () => false);
    expect(outline.parts.map((found) => [found.explanations, found.questions, found.minutes])).toEqual([[0, 3, 3], [1, 1, 6]]);
    expect(outline.questions).toBe(4);
    expect(outline.minutes).toBe(9);
    expect(outline.resumeAt).toBeNull();
  });

  it('resumes after the last question answered, with the minutes left', () => {
    const outline = sessionOutline(plan, (screen) => ['w1', 'w2'].includes(screen.question!.id));
    expect(outline.answered).toBe(2);
    expect(plan.screens[outline.resumeAt!].question?.id).toBe('w3');
    expect(outline.minutesLeft).toBe(7);
  });

  it('has nothing to resume once the last question is answered', () => {
    expect(sessionOutline(plan, () => true).resumeAt).toBeNull();
  });
});

describe('foundations', () => {
  const titles = (subject: string, session: string) => (subject === 'lmc' && session === 's16' ? 'Fonctions calculables' : undefined);

  it('says which prerequisites are finished, with their titles', () => {
    const found = foundations(['lmc.ch01.s16', 'lmc.ch02.s21'], [{ subject: 'lmc', session: 's21', title: 'Bande doublement infinie' }], titles);
    expect(found).toEqual([
      { subject: 'lmc', session: 's16', title: 'Fonctions calculables', finished: true },
      { subject: 'lmc', session: 's21', title: 'Bande doublement infinie', finished: false },
    ]);
  });

  it('adds first the sessions of the chapters its chapter waits for', () => {
    expect(foundations([], [{ subject: 'lmc', session: 's31', title: 'λ-calcul' }], titles)).toEqual([
      { subject: 'lmc', session: 's31', title: 'λ-calcul', finished: false },
    ]);
  });
});
