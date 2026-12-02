import { clampPan, panRange, sideways, wheelPixels } from './screen-pan';

describe('moving the screen sideways', () => {
  it('stays within the range that shows every wide piece', () => {
    expect(clampPan(-500, { min: -120, max: 0 })).toBe(-120);
    expect(clampPan(40, { min: -120, max: 0 })).toBe(0);
    expect(clampPan(-60, { min: -120, max: 30 })).toBe(-60);
  });

  it('takes a mostly sideways wheel, never a zoom', () => {
    expect(sideways(new WheelEvent('wheel', { deltaX: 30, deltaY: 4 }))).toBe(true);
    expect(sideways(new WheelEvent('wheel', { deltaX: 3, deltaY: 40 }))).toBe(false);
    expect(sideways(new WheelEvent('wheel', { deltaX: 30, ctrlKey: true }))).toBe(false);
  });

  it('counts lines and pages in pixels', () => {
    expect(wheelPixels(3, 0)).toBe(3);
    expect(wheelPixels(3, 1)).toBe(48);
    expect(wheelPixels(1, 2)).toBe(400);
  });

  it('has nothing to move when nothing is wider than the view', () => {
    const screen = document.createElement('div');
    screen.innerHTML = '<p>text</p>';
    expect(panRange(screen, new DOMRect(0, 0, 800, 600), 0)).toEqual({ min: 0, max: 0 });
  });
});
