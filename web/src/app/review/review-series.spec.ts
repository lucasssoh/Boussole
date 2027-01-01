import { Review, ReviewQuestion } from '../core/api';
import { dayLabel, foundAgain, reviewMinutes, reviewState, tracksOf } from './review-series';

const question = (subject: string, minutes = 1): ReviewQuestion =>
  ({ subject, subjectName: subject.toUpperCase(), lang: 'fr', session: 's1', sessionTitle: 'Titre', id: `${subject}-1`, minutes, lastTime: false });
const review = (part: Partial<Review>): Review => ({ answered: [], left: [], another: false, returns: '2027-01-08', nextDay: null, tracks: [], ...part });
const answer = (verdict: 'correct' | 'partly' | 'wrong') => ({ question: question('ac'), verdict, stars: 0 });

describe('the review of the day', () => {
  it('begins, goes on, is done, waits for a day, or has nothing', () => {
    expect(reviewState(review({ left: [question('ac')] }))).toBe('begin');
    expect(reviewState(review({ left: [question('ac')], answered: [answer('wrong')] }))).toBe('goOn');
    expect(reviewState(review({ answered: [answer('correct')] }))).toBe('done');
    expect(reviewState(review({ nextDay: '2027-01-12' }))).toBe('later');
    expect(reviewState(review({}))).toBe('none');
  });

  it('stays in reach when every track is left out', () => {
    expect(reviewState(review({ tracks: [{ id: 'ac', name: 'AC', lang: 'fr', reviewed: false }] }))).toBe('later');
  });

  it('says its time, its tracks once each and what was found again', () => {
    expect(reviewMinutes([question('ac', 1.5), question('oc', 2)])).toBe(4);
    expect(tracksOf([question('ac'), question('oc'), question('ac')]).map((track) => track.id)).toEqual(['ac', 'oc']);
    expect(foundAgain([answer('correct'), answer('partly'), answer('wrong')])).toBe(1);
  });

  it('writes a day in the language of the interface', () => {
    expect(dayLabel('2027-01-08', 'fr')).toBe('8 janvier');
    expect(dayLabel('2027-01-08', 'en')).toBe('January 8');
  });
});
