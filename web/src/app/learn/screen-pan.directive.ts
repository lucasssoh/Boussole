import { DestroyRef, Directive, ElementRef, effect, inject, input } from '@angular/core';
import { typingIn } from './arrow-keys';
import { clampPan, panRange, scrollsByItself, sideways, wheelPixels } from './screen-pan';

/**
 * The screen moves sideways as a whole, as a picture does in a drawing program, when a piece of it
 * is wider than the view: with the middle button held down (up and down too, the page scrolls),
 * or with a sideways move of two fingers on a trackpad, from anywhere on the page. The wheel
 * keeps scrolling up and down. Back in place at each new step.
 */
@Directive({ selector: '[appScreenPan]' })
export class ScreenPanDirective {
  /** The step shown: a new one starts unmoved. */
  readonly appScreenPan = input<number>(0);

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private offset = 0;

  constructor() {
    effect(() => {
      this.appScreenPan();
      this.move(0);
    });

    let drag: { x: number; y: number; moved: boolean; id: number } | null = null;

    const onWheel = (event: WheelEvent) => {
      if (!sideways(event)) {
        return;
      }
      const dx = wheelPixels(event.deltaX, event.deltaMode);
      if (scrollsByItself(event.target, document.documentElement, dx)) {
        return;
      }
      const range = this.range();
      if (range.min === 0 && range.max === 0) {
        return;
      }
      // Kept from the browser too, which would take a sideways swipe for Back.
      event.preventDefault();
      this.move(clampPan(this.offset - dx, range));
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 1 || event.pointerType !== 'mouse' || typingIn(event.target)) {
        return;
      }
      // No autoscroll of the browser: the screen follows the hand instead.
      event.preventDefault();
      drag = { x: event.clientX, y: event.clientY, moved: false, id: event.pointerId };
    };

    const onMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) {
        return;
      }
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) {
        return;
      }
      if (!drag.moved) {
        drag.moved = true;
        document.documentElement.classList.add('panning');
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
      this.move(clampPan(this.offset + dx, this.range()));
      scrollBy(0, -dy);
    };

    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) {
        return;
      }
      if (drag.moved) {
        // A drag is not a middle click: no link opens in a new tab at the end of it.
        addEventListener('auxclick', (click) => {
          click.preventDefault();
          click.stopPropagation();
        }, { capture: true, once: true });
        setTimeout(() => document.documentElement.classList.remove('panning'));
      }
      drag = null;
    };

    const onResize = () => this.move(0);

    this.host.addEventListener('pointerdown', onDown);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onUp);
    addEventListener('wheel', onWheel, { passive: false });
    addEventListener('resize', onResize);
    inject(DestroyRef).onDestroy(() => {
      this.host.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('wheel', onWheel);
      removeEventListener('resize', onResize);
      document.documentElement.classList.remove('panning');
    });
  }

  private screen(): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(':scope > .screen');
  }

  private range() {
    const screen = this.screen();
    if (!screen) {
      return { min: 0, max: 0 };
    }
    const box = this.host.getBoundingClientRect();
    const style = getComputedStyle(this.host);
    const view = new DOMRect(box.left + parseFloat(style.paddingLeft), box.top, box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), box.height);
    return panRange(screen, view, this.offset);
  }

  private move(offset: number): void {
    this.offset = Math.round(offset);
    const screen = this.screen();
    if (screen) {
      screen.style.translate = this.offset === 0 ? '' : `${this.offset}px 0`;
    }
  }
}
