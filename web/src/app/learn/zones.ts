import type { SidePanel } from './learn.facade';

/**
 * The two sides of a session that can have the keyboard, as two windows side by side: the step on
 * the left (with the Trail), the side panel on the right (the Aside, the documents, the landmarks).
 * The side in focus takes the keys of the buttons and the scroll keys; it is framed.
 */
export type Zone = 'step' | 'panel';

/**
 * The side a key brings the focus to, or null: Alt + Shift, or AltGr, with H or the left arrow for
 * the step, with L or the right arrow for the panel, as in a window manager. `altGraphHeld` says
 * that AltGr is down: Chrome on Linux does not always say it on the key pressed with it.
 */
export function zoneMove(event: KeyboardEvent, altGraphHeld = false): Zone | null {
  const altShift = event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey;
  const altGraph = altGraphHeld || (event.getModifierState?.('AltGraph') ?? false);
  if (!altShift && !altGraph) {
    return null;
  }
  // The code of the key, not its letter: with AltGr, H types another character.
  if (event.code === 'KeyH' || event.key === 'ArrowLeft') {
    return 'step';
  }
  if (event.code === 'KeyL' || event.key === 'ArrowRight') {
    return 'panel';
  }
  return null;
}

/**
 * The side in focus once the panel changes: closed, the step; opened, the panel, as a new window
 * takes the focus. The landmarks are kept in view beside the step and open by themselves: they
 * leave the focus where it was.
 */
export function zoneAfter(panel: SidePanel | null, current: Zone): Zone {
  if (panel === null) {
    return 'step';
  }
  return panel.kind === 'landmarks' ? current : 'panel';
}

/** The side an element belongs to, or null for what is neither (the bar above the step, the header). */
export function zoneOf(target: EventTarget | null): Zone | null {
  if (!(target instanceof Element)) {
    return null;
  }
  if (target.closest('app-side-panel')) {
    return 'panel';
  }
  return target.closest('main.session, app-session-path') ? 'step' : null;
}
