import { clampPanelWidth, PANEL_MIN } from './panel-width';

describe('clampPanelWidth', () => {
  it('keeps a width between the narrowest and seven tenths of the window', () => {
    expect(clampPanelWidth(500, 1600)).toBe(500);
    expect(clampPanelWidth(100, 1600)).toBe(PANEL_MIN);
    expect(clampPanelWidth(1500, 1600)).toBe(1120);
  });

  it('leaves the step its narrowest width beside the panel', () => {
    expect(clampPanelWidth(1000, 1600, 1200)).toBe(800);
  });

  it('never goes under the narrowest, even in a small window', () => {
    expect(clampPanelWidth(900, 400)).toBe(PANEL_MIN);
  });
});
