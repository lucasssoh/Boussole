import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { HeaderTools } from '../core/header-tools.service';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { IconComponent } from '../shared/icon.component';
import { typingIn } from './arrow-keys';
import { LearnFacade } from './learn.facade';
import { SearchableSession, searchSessions } from './session-search';
import { TrackColor } from '../shared/subject-color';

/**
 * The search of the header: a session found by its ID (s111, x151) or by words of its title,
 * across every track, and opened at once. `/` or Ctrl+K opens it from anywhere; the arrow keys
 * pick a result, Enter opens it, Escape closes. The sessions are read again at each opening, the
 * last ones known shown meanwhile.
 */
@Component({
  selector: 'app-session-search',
  imports: [IconComponent, RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'shortcut($event)' },
  template: `
    <button type="button" class="quiet search-trigger" [attr.aria-label]="'search.open' | transloco" [attr.aria-expanded]="open()" aria-haspopup="dialog" (click)="show()">
      <app-icon name="search" />
      <kbd class="search-key" aria-hidden="true">/</kbd>
    </button>
    @if (open()) {
      <div class="search-backdrop" aria-hidden="true"></div>
      <div class="session-search" role="dialog" aria-modal="true" [attr.aria-label]="'search.title' | transloco" (focusout)="left($event)">
        <div class="search-field">
          <app-icon name="search" />
          <input
            #field
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls="search-results"
            [attr.aria-activedescendant]="results().length > 0 ? 'search-result-' + active() : null"
            [attr.aria-label]="'search.title' | transloco"
            [placeholder]="'search.placeholder' | transloco"
            [value]="query()"
            (input)="type(field.value)"
            (keydown)="key($event)"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="go"
          />
          <button type="button" class="quiet search-close" [attr.aria-label]="'panel.close' | transloco" (mousedown)="$event.preventDefault()" (click)="close()">
            <app-icon name="close" />
          </button>
        </div>
        <div id="search-results" class="search-results" role="listbox" [attr.aria-label]="'search.results' | transloco">
          @for (result of results(); track result.subject + '/' + result.id; let index = $index) {
            <a
              [id]="'search-result-' + index"
              class="search-result"
              role="option"
              tabindex="-1"
              [class.active]="index === active()"
              [attr.aria-selected]="index === active()"
              [style.--subject]="color(result.subject).mark"
              [style.--subject-fill]="color(result.subject).fill"
              [routerLink]="['/subjects', result.subject, 'sessions', result.id]"
              (mousedown)="$event.preventDefault()"
              (mousemove)="active.set(index)"
              (click)="close()"
            >
              <span class="search-id">{{ result.id }}</span>
              <span class="search-text">
                <span class="search-session-title">{{ result.title }}</span>
                <span class="search-track">{{ result.subjectName }}</span>
              </span>
            </a>
          } @empty {
            <p class="search-note">
              @if (query().trim() === '') {
                {{ 'search.hint' | transloco }}
              } @else if (sessions() === null) {
                {{ 'app.loading' | transloco }}
              } @else {
                {{ 'search.none' | transloco }}
              }
            </p>
          }
        </div>
      </div>
    }
  `,
})
export class SessionSearchComponent {
  private readonly learn = inject(LearnFacade);
  private readonly router = inject(Router);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  protected readonly open = signal(false);

  constructor() {
    // Asked for from the bar of a session, where the header gives way.
    const tools = inject(HeaderTools);
    effect(() => {
      if (tools.searchAsked() > 0) {
        untracked(() => this.show());
      }
    });
  }
  protected readonly query = signal('');
  protected readonly active = signal(0);
  /** The sessions of every track, null until they are read once. */
  protected readonly sessions = signal<SearchableSession[] | null>(null);
  protected readonly results = computed(() => searchSessions(this.sessions() ?? [], this.query()));

  /** `/` outside a field, or Ctrl+K (Cmd+K) anywhere. */
  protected shortcut(event: KeyboardEvent): void {
    const slash = event.key === '/' && !event.ctrlKey && !event.altKey && !event.metaKey && !typingIn(event.target);
    const control = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';
    if (slash || control) {
      event.preventDefault();
      this.show();
    }
  }

  protected show(): void {
    this.open.set(true);
    this.active.set(0);
    setTimeout(() => this.field()?.nativeElement.select());
    this.learn.knowSubjects();
    void this.learn.searchableSessions().then(
      (sessions) => this.sessions.set(sessions),
      () => this.sessions.update((known) => known ?? []),
    );
  }

  protected close(): void {
    this.open.set(false);
  }

  protected type(query: string): void {
    this.query.set(query);
    this.active.set(0);
  }

  protected key(event: KeyboardEvent): void {
    const count = this.results().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (count > 0) {
        this.active.set((this.active() + (event.key === 'ArrowDown' ? 1 : count - 1)) % count);
        document.getElementById('search-result-' + this.active())?.scrollIntoView({ block: 'nearest' });
      }
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      const chosen = this.results()[this.active()];
      if (chosen) {
        this.close();
        void this.router.navigate(['/subjects', chosen.subject, 'sessions', chosen.id]);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  /**
   * Escape is taken by the keys of the buttons before the field hears it (KeyHintsComponent): it
   * leaves the field, and leaving the search closes it, as a tap beside it does. Not when the
   * whole window loses the focus.
   */
  protected left(event: FocusEvent): void {
    const next = event.relatedTarget;
    const dialog = event.currentTarget as HTMLElement;
    if (document.hasFocus() && !(next instanceof Node && dialog.contains(next))) {
      this.close();
    }
  }

  protected color(subject: string): TrackColor {
    return this.learn.colorOf(subject);
  }
}
