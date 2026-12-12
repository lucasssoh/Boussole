import { describe, expect, it } from 'vitest';
import { zoneAfter, zoneMove, zoneOf } from './zones';

const key = (init: KeyboardEventInit & { altGraph?: boolean }) => {
  const event = new KeyboardEvent('keydown', init);
  if (init.altGraph) {
    Object.defineProperty(event, 'getModifierState', { value: (name: string) => name === 'AltGraph' });
  }
  return event;
};

describe('zoneMove', () => {
  it('moves to the step with Alt + Shift and H or the left arrow, to the panel with L or the right arrow', () => {
    expect(zoneMove(key({ key: 'H', code: 'KeyH', altKey: true, shiftKey: true }))).toBe('step');
    expect(zoneMove(key({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true, shiftKey: true }))).toBe('step');
    expect(zoneMove(key({ key: 'L', code: 'KeyL', altKey: true, shiftKey: true }))).toBe('panel');
    expect(zoneMove(key({ key: 'ArrowRight', code: 'ArrowRight', altKey: true, shiftKey: true }))).toBe('panel');
  });

  it('takes AltGr too, whatever character it types', () => {
    expect(zoneMove(key({ key: 'ħ', code: 'KeyH', altGraph: true }))).toBe('step');
    expect(zoneMove(key({ key: 'ł', code: 'KeyL', altGraph: true }))).toBe('panel');
  });

  it('takes AltGr held down even when the key pressed with it does not say so', () => {
    expect(zoneMove(key({ key: 'ð', code: 'KeyH' }), true)).toBe('step');
    expect(zoneMove(key({ key: 'ArrowRight', code: 'ArrowRight' }), true)).toBe('panel');
  });

  it('leaves the keys alone without both Alt and Shift', () => {
    expect(zoneMove(key({ key: 'l', code: 'KeyL' }))).toBeNull();
    expect(zoneMove(key({ key: 'L', code: 'KeyL', shiftKey: true }))).toBeNull();
    expect(zoneMove(key({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }))).toBeNull();
    expect(zoneMove(key({ key: 'J', code: 'KeyJ', altKey: true, shiftKey: true }))).toBeNull();
  });
});

describe('zoneAfter', () => {
  it('gives the keyboard to a panel opened, and back to the step once it closes', () => {
    expect(zoneAfter({ kind: 'assistant' }, 'step')).toBe('panel');
    expect(zoneAfter({ kind: 'documents' }, 'step')).toBe('panel');
    expect(zoneAfter(null, 'panel')).toBe('step');
  });

  it('leaves the keyboard where it was when the landmarks open', () => {
    expect(zoneAfter({ kind: 'landmarks' }, 'step')).toBe('step');
    expect(zoneAfter({ kind: 'landmarks' }, 'panel')).toBe('panel');
  });
});

describe('zoneOf', () => {
  it('finds the side of an element, and none for the bar above the step', () => {
    document.body.innerHTML = '<main class="session"><button id="a"></button></main><app-side-panel><textarea id="b"></textarea></app-side-panel><div class="screen-bar"><button id="c"></button></div>';
    expect(zoneOf(document.getElementById('a'))).toBe('step');
    expect(zoneOf(document.getElementById('b'))).toBe('panel');
    expect(zoneOf(document.getElementById('c'))).toBeNull();
  });
});
