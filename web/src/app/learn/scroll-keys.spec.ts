import { SCROLL_KEYS, scrollDirection, scrollStep } from './scroll-keys';

describe('scroll keys', () => {
  function press(key: string, init: KeyboardEventInit = {}, target: Element = document.body): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, ...init });
    Object.defineProperty(event, 'target', { value: target });
    return event;
  }

  it('scroll as in vim: j down, k up, h left, l right', () => {
    expect(scrollDirection(press('j'))).toEqual([0, 1]);
    expect(scrollDirection(press('k'))).toEqual([0, -1]);
    expect(scrollDirection(press('h'))).toEqual([-1, 0]);
    expect(scrollDirection(press('l'))).toEqual([1, 0]);
    expect(Object.keys(SCROLL_KEYS)).toEqual(['j', 'k', 'h', 'l']);
  });

  it('leave the keys to a field the learner types in, and to shortcuts', () => {
    expect(scrollDirection(press('j', {}, document.createElement('input')))).toBeNull();
    expect(scrollDirection(press('j', {}, document.createElement('textarea')))).toBeNull();
    expect(scrollDirection(press('j', { ctrlKey: true }))).toBeNull();
    expect(scrollDirection(press('l', { metaKey: true }))).toBeNull();
    expect(scrollDirection(press('J', { shiftKey: true }))).toBeNull();
    expect(scrollDirection(press('n'))).toBeNull();
  });

  it('go a third of what is seen, a little at each repeat', () => {
    expect(scrollStep(900, false)).toBe(300);
    expect(scrollStep(900, true)).toBe(60);
  });
});
