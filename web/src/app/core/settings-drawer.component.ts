import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { IconComponent } from '../shared/icon.component';
import { TranslocoPipe } from '@jsverse/transloco';
import { LANGUAGES, LanguageService } from './language.service';
import { THEME_CHOICES, ThemeService } from './theme.service';
import { KEY_HINTS_CHOICES, KeyHintsService } from './key-hints.service';
import { STEP_WIDTHS, StepWidthService } from './step-width.service';
import { PresentationService, SESSION_LAYOUTS, WALKTHROUGH_LAYOUTS } from './presentation.service';

/**
 * The gear of the header: a small panel pulled down under it, with the theme, the language, the
 * width of a step and the keys on the buttons.
 * Opening, the panel comes first and its contents pop in one after the other; closing, they go
 * in the reverse order (--o) and the panel last.
 */
@Component({
  selector: 'app-settings-drawer',
  imports: [IconComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button
      type="button"
      class="quiet gear"
      [attr.aria-label]="'settings.title' | transloco"
      [attr.aria-expanded]="open()"
      aria-controls="settings-drawer"
      (click)="open.set(!open())"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"></path>
      </svg>
    </button>
    @if (open()) {
      <button type="button" class="drawer-backdrop" tabindex="-1" [attr.aria-label]="'panel.close' | transloco" (click)="open.set(false)"></button>
      <aside id="settings-drawer" class="settings-drawer" animate.leave="leaving" role="dialog" [attr.aria-label]="'settings.title' | transloco">
        <div class="drawer-head pop" style="--i: 1; --o: 12">
          <h2>{{ 'settings.title' | transloco }}</h2>
          <button type="button" class="quiet" [attr.aria-label]="'panel.close' | transloco" (click)="open.set(false)"><app-icon name="close" /></button>
        </div>
        <fieldset>
          <legend class="pop" style="--i: 2; --o: 11">{{ 'settings.theme' | transloco }}</legend>
          <div class="choice-row">
            @for (choice of themes; track choice) {
              <button type="button" class="pop" [style.--i]="3 + $index" [style.--o]="10 - $index" [class.primary]="theme.choice() === choice" [attr.aria-pressed]="theme.choice() === choice" (click)="theme.set(choice)">
                {{ 'settings.themes.' + choice | transloco }}
              </button>
            }
          </div>
        </fieldset>
        <fieldset>
          <legend class="pop" style="--i: 6; --o: 7">{{ 'settings.language' | transloco }}</legend>
          <div class="choice-row">
            @for (code of languages; track code) {
              <button type="button" class="pop" [style.--i]="7 + $index" [style.--o]="6 - $index" [class.primary]="language.current() === code" [attr.aria-pressed]="language.current() === code" (click)="language.set(code)">
                {{ 'settings.languages.' + code | transloco }}
              </button>
            }
          </div>
        </fieldset>
        <fieldset>
          <legend class="pop" style="--i: 9; --o: 6">{{ 'settings.stepWidth' | transloco }}</legend>
          <div class="choice-row">
            @for (choice of stepWidths; track choice) {
              <button type="button" class="pop" [style.--i]="10 + $index" [style.--o]="5 - $index" [class.primary]="stepWidth.choice() === choice" [attr.aria-pressed]="stepWidth.choice() === choice" (click)="stepWidth.set(choice)">
                {{ 'settings.stepWidths.' + choice | transloco }}
              </button>
            }
          </div>
        </fieldset>
        <fieldset>
          <legend class="pop" style="--i: 13; --o: 5">{{ 'settings.sessionLayout' | transloco }}</legend>
          <div class="choice-row">
            @for (choice of sessionLayouts; track choice) {
              <button type="button" class="pop" [style.--i]="14 + $index" [style.--o]="5 - $index" [class.primary]="presentation.session() === choice" [attr.aria-pressed]="presentation.session() === choice" (click)="presentation.session.set(choice)">
                {{ 'settings.sessionLayouts.' + choice | transloco }}
              </button>
            }
          </div>
          <p class="key-hints-note pop" style="--i: 16; --o: 4">{{ 'settings.sessionLayoutNotes.' + presentation.session() | transloco }}</p>
        </fieldset>
        <fieldset>
          <legend class="pop" style="--i: 17; --o: 4">{{ 'settings.walkthroughLayout' | transloco }}</legend>
          <div class="choice-row">
            @for (choice of walkthroughLayouts; track choice) {
              <button type="button" class="pop" [style.--i]="18 + $index" [style.--o]="4 - $index" [class.primary]="presentation.walkthrough() === choice" [attr.aria-pressed]="presentation.walkthrough() === choice" (click)="presentation.walkthrough.set(choice)">
                {{ 'settings.walkthroughLayouts.' + choice | transloco }}
              </button>
            }
          </div>
          <p class="key-hints-note pop" style="--i: 20; --o: 3">{{ 'settings.walkthroughLayoutNotes.' + presentation.walkthrough() | transloco }}</p>
        </fieldset>
        <fieldset>
          <legend class="pop" style="--i: 21; --o: 3">{{ 'settings.keyHints' | transloco }}</legend>
          <div class="choice-row">
            @for (choice of keyHintChoices; track choice) {
              <button type="button" class="pop" [style.--i]="22 + $index" [style.--o]="2 - $index" [class.primary]="keyHints.choice() === choice" [attr.aria-pressed]="keyHints.choice() === choice" (click)="keyHints.set(choice)">
                {{ 'settings.keyHintChoices.' + choice | transloco }}
              </button>
            }
          </div>
          <p class="key-hints-note pop" style="--i: 24; --o: 0">
            {{ (keyHints.choice() === 'shown' ? 'settings.keyHintsShown' : 'settings.keyHintsHidden') | transloco }}
            {{ 'settings.keyHintsLeave' | transloco }}
          </p>
        </fieldset>
      </aside>
    }
  `,
})
export class SettingsDrawerComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly language = inject(LanguageService);
  protected readonly themes = THEME_CHOICES;
  protected readonly open = signal(false);
  protected readonly languages = LANGUAGES;
  protected readonly keyHints = inject(KeyHintsService);
  protected readonly keyHintChoices = KEY_HINTS_CHOICES;
  protected readonly stepWidth = inject(StepWidthService);
  protected readonly stepWidths = STEP_WIDTHS;
  protected readonly presentation = inject(PresentationService);
  protected readonly sessionLayouts = SESSION_LAYOUTS;
  protected readonly walkthroughLayouts = WALKTHROUGH_LAYOUTS;
}
