import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { KeyHintsService } from '../core/key-hints.service';
import { typingIn } from '../learn/arrow-keys';
import { SHOW_KEY, activate, assignKeys, hintStep, inView, insidePlace, keepFocus, labelPlace, shownLabel, visibleTargets } from './key-hints';

interface Hint {
  element: HTMLElement;
  label: string;
  /** Waiting (Next before the answer): its key shows, dimmed, and does nothing yet. */
  off: boolean;
  /** A step by step to bring the focus to, rather than a control to press. */
  focus: boolean;
  left: number;
  top: number;
}

/**
 * A key on every button, link, choice and field of the step in sight: typing it presses the
 * button, opens the list or puts the cursor in the field, so that a whole session can be gone
 * through from the keyboard. The keys are those of the role of each control (key-hints.ts), the
 * same on every step. Never while the learner types in a field: the letters go to the answer, and
 * Escape leaves the field. Hidden in the settings, `f` shows them once.
 */
@Component({
  selector: 'app-key-hints',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'key-hints', 'aria-hidden': 'true' },
  template: `
    @for (hint of shownHints(); track hint.element) {
      @if (hint.label.startsWith(typed())) {
        <span class="key-hint" [class.key-hint-off]="hint.off" [style.left.px]="hint.left" [style.top.px]="hint.top"
          ><span class="key-hint-typed">{{ shown(typed()) }}</span>{{ shown(hint.label.slice(typed().length)) }}</span
        >
      }
    }
  `,
})
export class KeyHintsComponent {
  private readonly setting = inject(KeyHintsService);
  protected readonly hints = signal<Hint[]>([]);
  protected readonly typed = signal('');
  /** Shown by `f` while the learner has hidden the letters, until a pick or Escape. */
  private readonly once = signal(false);
  private readonly typing = signal(typingIn(document.activeElement));
  /** The keys work: always, but while the learner types in a field or has hidden them. */
  private readonly wanted = computed(() => (this.setting.choice() !== 'hidden' && !this.typing()) || this.once());
  /** Since the last key typed, and until the mouse or a finger is used. */
  private readonly keyboard = signal(false);
  /** The keys show: always, or once the keyboard is used, as the learner chose. */
  private readonly visible = computed(() => this.wanted() && (this.setting.choice() === 'shown' || this.once() || this.keyboard()));
  protected readonly shownHints = computed(() => (this.visible() ? this.hints() : []));
  private frame = 0;
  private moving = false;
  /** The step by step whose controls have keys, when the step has several. */
  private focused: HTMLElement | null = null;

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const onKey = (event: KeyboardEvent) => this.onKey(event);
    const onPointer = () => this.keyboard.set(false);
    const later = () => this.later();
    // The keys step aside while the page scrolls, and come back once it rests: placing them all
    // again at each frame would make a long page jerk.
    let pause: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      this.moving = true;
      host.classList.add('moving');
      clearTimeout(pause);
      pause = setTimeout(() => {
        this.moving = false;
        this.place();
        host.classList.remove('moving');
      }, 120);
    };
    const onFocus = () => {
      this.typing.set(typingIn(document.activeElement));
      if (this.typing()) {
        this.once.set(false);
      }
      this.later();
    };
    // Changes of the page move the targets; those of the labels themselves do not count.
    const watcher = new MutationObserver((records) => {
      if (records.some((record) => !host.contains(record.target))) {
        this.later();
      }
    });
    watcher.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    addEventListener('keydown', onKey, true);
    addEventListener('pointerdown', onPointer, true);
    addEventListener('scroll', onScroll, { capture: true, passive: true });
    addEventListener('resize', later);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onFocus);
    document.addEventListener('transitionend', later, true);
    document.addEventListener('animationend', later, true);
    // Shown or hidden from the settings, a field entered or left: placed again.
    effect(() => {
      this.wanted();
      this.later();
    });
    // While they show, the choices of a question keep room at their right end for their key.
    effect(() => document.documentElement.classList.toggle('key-hints-shown', this.shownHints().length > 0));
    inject(DestroyRef).onDestroy(() => {
      watcher.disconnect();
      cancelAnimationFrame(this.frame);
      removeEventListener('keydown', onKey, true);
      removeEventListener('pointerdown', onPointer, true);
      removeEventListener('scroll', onScroll, { capture: true });
      clearTimeout(pause);
      removeEventListener('resize', later);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onFocus);
      document.removeEventListener('transitionend', later, true);
      document.removeEventListener('animationend', later, true);
    });
  }

  /** Places the labels again at the next frame, once for many changes. */
  private later(): void {
    if (this.frame === 0 && !this.moving) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.place();
      });
    }
  }

  private place(): void {
    if (!this.wanted()) {
      this.hints.set([]);
      this.typed.set('');
      this.mark([]);
      return;
    }
    // The bar above the step, and the side that has the keyboard: the step, or the side panel
    // (Alt + Shift + H or L); never the header nor the Trail.
    const bar = document.querySelector('.player > .screen-bar');
    const panel = document.querySelector('.player.zone-panel app-side-panel');
    const step = panel ? null : document.querySelector('main.session');
    const walkthroughs = step ? inView(step) : [];
    this.focused = keepFocus(this.focused, walkthroughs);
    this.mark(walkthroughs);
    // What has scrolled under the bar of the step is hidden by it.
    const under = bar ? bar.getBoundingClientRect().bottom : 0;
    const side = panel ? visibleTargets(panel) : step ? visibleTargets(step, this.focused, under) : [];
    const targets = [...(bar ? visibleTargets(bar) : []), ...side];
    const labels = assignKeys(targets.map((target) => target.kind));
    const hints = targets.flatMap((target, index) => labels[index] === '' ? [] : [{
      element: target.element,
      label: labels[index],
      off: target.off,
      focus: target.kind.kind === 'focus',
      // The key of a step by step sits just left of its title, not on its first letter; that of a
      // choice inside it, at its right end.
      ...(target.inside
        ? insidePlace(target.right, target.middle, shownLabel(labels[index]).length)
        : labelPlace(target.kind.kind === 'focus' ? target.x - 18 : target.x, target.y, shownLabel(labels[index]).length)),
    }]);
    const before = this.hints();
    const same = before.length === hints.length && before.every((hint, index) => hint.element === hints[index].element && hint.label === hints[index].label);
    if (!same) {
      this.typed.set('');
    }
    this.hints.set(hints);
  }

  protected shown(label: string): string {
    return shownLabel(label);
  }

  private onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) {
      return;
    }
    if (!typingIn(event.target) && !['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) {
      this.keyboard.set(true);
    }
    if (typingIn(event.target)) {
      // Escape leaves the field, so that the letters come back.
      if (event.key === 'Escape' && event.target instanceof HTMLElement && event.target === document.activeElement) {
        event.target.blur();
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    const hints = this.hints();
    if (hints.length === 0 || !this.wanted()) {
      if (event.key.toLowerCase() === SHOW_KEY && !event.repeat && this.setting.choice() === 'hidden') {
        this.once.set(true);
        this.place();
        this.swallow(event);
      }
      return;
    }
    const step = hintStep(hints.map((hint) => hint.label), this.typed(), event.key);
    if (step.kind === 'pass') {
      if (event.key === 'Escape' && this.once()) {
        this.once.set(false);
        this.place();
        this.swallow(event);
      }
      return;
    }
    this.swallow(event);
    if (step.kind === 'typed') {
      this.typed.set(step.typed);
      return;
    }
    const { element, off, focus } = hints[step.index];
    this.typed.set('');
    if (off) {
      return;
    }
    if (focus) {
      // The first of the two keys: the step by step takes the focus, the keys stay shown.
      this.focused = element;
      this.place();
      return;
    }
    this.once.set(false);
    activate(element);
    this.later();
  }

  /** Frames the step by step in focus when there are several, so that the eye finds what B and A move. */
  private mark(walkthroughs: readonly HTMLElement[]): void {
    for (const walkthrough of Array.from(document.querySelectorAll<HTMLElement>('.walkthrough'))) {
      const marked = walkthroughs.length > 1 && walkthrough === this.focused;
      // Touched only when it changes: a class written again would wake the observer for nothing.
      if (walkthrough.classList.contains('key-focus') !== marked) {
        walkthrough.classList.toggle('key-focus', marked);
      }
    }
  }

  /** The key is the labels': the arrow keys of the steps and the handlers of the page do not see it. */
  private swallow(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
