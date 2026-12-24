import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal } from '@angular/core';
import { IconComponent } from './icon.component';
import { RichTextComponent } from './rich-text.component';

let nextId = 0;

/**
 * A drop-down list drawn by the interface rather than by the browser, whose open list follows
 * neither the theme nor the font: a button in relief, and under it the choices. The open list is a
 * popover, above the whole page: a block that scrolls, such as code with gaps, cannot cut it. Used from the keyboard as a select is: arrows, Home and End, Enter or Space, Escape.
 */
@Component({
  selector: 'app-choice-menu',
  imports: [IconComponent, RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'choice-menu', '[class.open]': 'open()', '(focusout)': 'leave($event)' },
  template: `
    <button
      type="button"
      class="choice-trigger"
      data-key="part"
      role="combobox"
      aria-haspopup="listbox"
      [attr.aria-label]="label()"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="id + '-list'"
      [attr.aria-activedescendant]="open() && active() >= 0 ? id + '-' + active() : null"
      [class.empty]="!value()"
      [disabled]="disabled()"
      (click)="toggle()"
      (keydown)="key($event)"
    >
      @if (value(); as chosen) {
        <app-rich-text [text]="chosen" [literal]="true" />
      } @else {
        <span>{{ placeholder() }}</span>
      }
      <app-icon name="chevron-down" [size]="16" />
    </button>
    @if (open()) {
      <ul class="choice-list" role="listbox" [id]="id + '-list'" [attr.aria-label]="label()" popover="manual">
        @for (option of options(); track option; let index = $index) {
          <li
            role="option"
            [id]="id + '-' + index"
            [attr.aria-selected]="option === value()"
            [class.active]="index === active()"
            (mousedown)="$event.preventDefault()"
            (mouseenter)="active.set(index)"
            (click)="pick(option)"
          >
            <app-rich-text [text]="option" [literal]="true" />
            @if (option === value()) {
              <app-icon name="check" [size]="16" />
            }
          </li>
        }
      </ul>
    }
  `,
})
export class ChoiceMenuComponent {
  readonly options = input.required<readonly string[]>();
  readonly value = input('');
  readonly label = input('');
  readonly placeholder = input('…');
  readonly disabled = input(false);
  readonly picked = output<string>();

  protected readonly id = `choice-menu-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  private readonly chosenIndex = computed(() => this.options().indexOf(this.value()));
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  private readonly place = (): void => this.placeList();

  constructor() {
    // The list does not move with the page by itself: it follows its button while it is open.
    effect((onCleanup) => {
      if (this.open()) {
        window.addEventListener('scroll', this.place, { capture: true, passive: true });
        window.addEventListener('resize', this.place);
        onCleanup(() => this.stopFollowing());
      }
    });
    inject(DestroyRef).onDestroy(() => this.stopFollowing());
  }

  protected toggle(): void {
    if (this.open()) {
      this.open.set(false);
    } else {
      this.show();
    }
  }

  protected pick(option: string): void {
    this.open.set(false);
    if (option !== this.value()) {
      this.picked.emit(option);
    }
  }

  protected key(event: KeyboardEvent): void {
    const last = this.options().length - 1;
    if (!this.open()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        this.show();
      }
      return;
    }
    const moves: Record<string, number> = {
      ArrowDown: Math.min(this.active() + 1, last),
      ArrowUp: Math.max(this.active() - 1, 0),
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      this.active.set(moves[event.key]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = this.options()[this.active()];
      if (option !== undefined) {
        this.pick(option);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.open.set(false);
    } else if (event.key === 'Tab') {
      this.open.set(false);
    }
  }

  /** Focus leaving the list, by a click elsewhere or by Tab, closes it. */
  protected leave(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) {
      this.open.set(false);
    }
  }

  private show(): void {
    this.active.set(Math.max(this.chosenIndex(), 0));
    this.open.set(true);
    afterNextRender(() => this.placeList(), { injector: this.injector });
  }

  private stopFollowing(): void {
    window.removeEventListener('scroll', this.place, { capture: true });
    window.removeEventListener('resize', this.place);
  }

  /** Under the button; moved left when the room to the right is short, above when none is left below. */
  private placeList(): void {
    const host = this.host.nativeElement as HTMLElement;
    const list = host.querySelector<HTMLElement>('.choice-list');
    if (!list) {
      return;
    }
    if (list.showPopover && !list.matches(':popover-open')) {
      list.showPopover();
    }
    const margin = 8;
    const gap = 6;
    const trigger = host.getBoundingClientRect();
    list.style.minWidth = `${trigger.width}px`;
    const { offsetWidth: width, offsetHeight: height } = list;
    const left = Math.min(trigger.left, document.documentElement.clientWidth - margin - width);
    const below = trigger.bottom + gap;
    const above = trigger.top - gap - height;
    const opensAbove = below + height > window.innerHeight - margin && above > margin;
    list.style.left = `${Math.max(left, margin)}px`;
    list.style.top = `${opensAbove ? above : below}px`;
  }
}
