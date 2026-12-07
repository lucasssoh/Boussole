import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { IconComponent } from './icon.component';
import { RichTextComponent } from './rich-text.component';

let nextId = 0;

/**
 * A drop-down list drawn by the interface rather than by the browser, whose open list follows
 * neither the theme nor the font: a button in relief, and under it the choices. Used from the keyboard as a select is: arrows, Home and End, Enter or Space, Escape.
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
      <ul class="choice-list" role="listbox" [id]="id + '-list'" [attr.aria-label]="label()" [class.above]="above()" [style.translate]="shift() ? shift() + 'px 0' : null">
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
  /** How far the open list moves left so as to stay in the window, and whether it opens upwards. */
  protected readonly shift = signal(0);
  protected readonly above = signal(false);
  private readonly chosenIndex = computed(() => this.options().indexOf(this.value()));
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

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
    this.shift.set(0);
    this.above.set(false);
    this.open.set(true);
    afterNextRender(() => this.keepInWindow(), { injector: this.injector });
  }

  /** A list longer than the room to the right moves left; one with no room below opens above. */
  private keepInWindow(): void {
    const list = (this.host.nativeElement as HTMLElement).querySelector('.choice-list');
    if (!list) {
      return;
    }
    const margin = 8;
    const box = list.getBoundingClientRect();
    const overflow = box.right - (document.documentElement.clientWidth - margin);
    if (overflow > 0) {
      this.shift.set(-Math.min(overflow, box.left - margin));
    }
    const trigger = (this.host.nativeElement as HTMLElement).getBoundingClientRect();
    if (box.bottom > window.innerHeight - margin && trigger.top - box.height - margin > 0) {
      this.above.set(true);
    }
  }
}
