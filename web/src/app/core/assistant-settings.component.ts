import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { AssistantPreset, AssistantSettingsUpdate } from './api';
import { AssistantService } from './assistant.service';
import { formatTokens, usageShare } from './assistant';
import { LanguageService } from './language.service';

/** The presets that run on this computer: nothing leaves it, so they need no notice about data. */
const LOCAL_PRESETS: readonly string[] = ['ollama', 'lmstudio'];

/** What the model costs a day when the learner has not chosen: a start the learner changes. */
const DEFAULT_DAILY_LIMIT = 100_000;

/** A model to start with, shown as an example in the empty field: a free one where there is one. */
const EXAMPLE_MODELS: Readonly<Record<string, string>> = {
  openrouter: 'nvidia/nemotron-3-ultra-550b-a55b:free',
  ollama: 'qwen3:8b',
};

/**
 * The settings of the Aside: who answers (a preset), the key, the two models, the limit of tokens
 * per day. Saved together. The key is never shown: once saved, the field says so, and typing in it
 * replaces the key.
 */
@Component({
  selector: 'app-assistant-settings',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (aside.settings(); as settings) {
      <div class="aside-settings">
        <div class="aside-presets" role="radiogroup" [attr.aria-label]="'assistant.who' | transloco">
          <span class="aside-settings-heading">{{ 'assistant.who' | transloco }}</span>
          @for (preset of settings.presets; track preset.id) {
            <button type="button" role="radio" class="aside-preset" [class.on]="provider() === preset.id" [attr.aria-checked]="provider() === preset.id"
                    (click)="choose(preset)">
              <strong>{{ 'assistant.presets.' + preset.id + '.name' | transloco }}</strong>
              <span>{{ 'assistant.presets.' + preset.id + '.description' | transloco }}</span>
            </button>
          }
        </div>

        @if (provider() === 'custom') {
          <label class="aside-setting">
            <span>{{ 'assistant.baseUrl' | transloco }}</span>
            <input type="url" inputmode="url" autocomplete="off" placeholder="https://" [value]="baseUrl()" (input)="baseUrl.set($any($event.target).value); touch()" />
          </label>
        }

        @if (needsKey()) {
          <label class="aside-setting">
            <span>{{ 'assistant.apiKey' | transloco }}</span>
            <input type="password" autocomplete="off" spellcheck="false"
                   [placeholder]="(keyKept() ? 'assistant.keySet' : 'assistant.keyEmpty') | transloco"
                   [value]="apiKey()" (input)="apiKey.set($any($event.target).value); removeKey.set(false); touch()" />
          </label>
          @if (keyKept()) {
            <button type="button" class="quiet aside-remove-key" (click)="removeKey.set(true); apiKey.set(''); touch()">{{ 'assistant.removeKey' | transloco }}</button>
          } @else if (removeKey()) {
            <p class="aside-note">{{ 'assistant.keyWillGo' | transloco }}</p>
          }
        }

        <label class="aside-setting">
          <span>{{ 'assistant.quickModel' | transloco }}</span>
          <input type="text" autocomplete="off" spellcheck="false" [placeholder]="example() ? ('assistant.modelExample' | transloco: { model: example() }) : ''"
                 [value]="model()" (input)="model.set($any($event.target).value); touch()" />
        </label>
        <label class="aside-setting">
          <span>{{ 'assistant.strongModel' | transloco }}</span>
          <input type="text" autocomplete="off" spellcheck="false" [value]="strongModel()" (input)="strongModel.set($any($event.target).value); touch()" />
        </label>
        <label class="aside-setting">
          <span>{{ 'assistant.dailyLimit' | transloco }}</span>
          <input type="number" min="0" step="1000" inputmode="numeric" [value]="dailyLimit()" (input)="dailyLimit.set(+$any($event.target).value); touch()" />
          <small>{{ 'assistant.dailyLimitHelp' | transloco }}</small>
        </label>
        @if (aside.dailyLimit() > 0) {
          <div class="aside-today">
            <span class="aside-usage">{{ 'assistant.usage' | transloco: { used: tokens(aside.usedToday()), limit: tokens(aside.dailyLimit()) } }}</span>
            <span class="aside-gauge" role="progressbar" [attr.aria-valuemin]="0" [attr.aria-valuemax]="aside.dailyLimit()" [attr.aria-valuenow]="aside.usedToday()"
                  [attr.aria-label]="'assistant.gauge' | transloco"><span [style.width.%]="share() * 100"></span></span>
          </div>
        }

        <label class="aside-loop"><input type="checkbox" [checked]="aside.keepAtIt()" (change)="aside.keepAtIt.set(!aside.keepAtIt())" /> {{ 'assistant.keepAtIt' | transloco }}</label>

        @if (remote()) {
          <p class="aside-notice">
            <strong>{{ 'assistant.dataTitle' | transloco }}</strong>
            {{ 'assistant.dataNotice' | transloco: { provider: ('assistant.presets.' + provider() + '.name' | transloco) } }}
          </p>
        }

        @if (failed()) {
          <p class="aside-note aside-failed" role="alert">{{ 'assistant.saveFailed' | transloco }}</p>
        }
        @if (model().trim() === '') {
          <p class="aside-note">{{ 'assistant.modelMissing' | transloco }}</p>
        }
        <button type="button" class="primary" [disabled]="!canSave()" (click)="save()">{{ 'assistant.save' | transloco }}</button>
      </div>
    } @else {
      <p class="aside-note">{{ (aside.problem() ? 'assistant.unreachable' : 'assistant.loading') | transloco }}</p>
    }
  `,
})
export class AssistantSettingsComponent {
  protected readonly aside = inject(AssistantService);
  private readonly language = inject(LanguageService);
  protected readonly share = computed(() => usageShare(this.aside.usedToday(), this.aside.dailyLimit()));

  protected readonly provider = signal('');
  protected readonly baseUrl = signal('');
  protected readonly apiKey = signal('');
  protected readonly removeKey = signal(false);
  protected readonly model = signal('');
  protected readonly strongModel = signal('');
  protected readonly dailyLimit = signal(DEFAULT_DAILY_LIMIT);
  protected readonly failed = signal(false);
  protected readonly dirty = signal(false);

  protected readonly example = computed(() => EXAMPLE_MODELS[this.provider()] ?? '');
  private readonly preset = computed<AssistantPreset | undefined>(() => this.aside.settings()?.presets.find((found) => found.id === this.provider()));
  protected readonly needsKey = computed(() => this.preset()?.needsKey === true || this.provider() === 'custom');
  protected readonly remote = computed(() => this.provider() !== '' && !LOCAL_PRESETS.includes(this.provider()));
  /** A key is saved and the field has not been touched: it stays. */
  protected readonly keyKept = computed(() => this.aside.settings()?.hasKey === true && this.aside.settings()?.provider === this.provider() && !this.removeKey() && this.apiKey() === '');
  protected readonly canSave = computed(() => this.dirty() && this.provider() !== '' && this.model().trim() !== ''
    && (this.provider() !== 'custom' || this.baseUrl().trim() !== '') && this.dailyLimit() >= 0);

  constructor() {
    if (this.aside.settings() === null) {
      void this.aside.load();
    }
    effect(() => {
      const settings = this.aside.settings();
      if (settings) {
        untracked(() => this.fill(settings.provider, settings.baseUrl, settings.model, settings.strongModel, settings.dailyLimit));
      }
    });
  }

  protected touch(): void {
    this.dirty.set(true);
    this.failed.set(false);
  }

  protected choose(preset: AssistantPreset): void {
    this.provider.set(preset.id);
    this.baseUrl.set(preset.baseUrl ?? '');
    this.apiKey.set('');
    this.removeKey.set(false);
    this.touch();
  }

  protected tokens(count: number): string {
    return formatTokens(count, this.language.current());
  }

  protected async save(): Promise<void> {
    const preset = this.preset();
    const update: AssistantSettingsUpdate = {
      provider: this.provider(),
      baseUrl: this.provider() === 'custom' ? this.baseUrl().trim() : (preset?.baseUrl ?? null),
      model: this.model().trim(),
      strongModel: this.strongModel().trim() || null,
      dailyLimit: Math.max(0, Math.round(this.dailyLimit())),
      apiKey: this.removeKey() ? '' : this.apiKey() === '' ? null : this.apiKey(),
    };
    try {
      await this.aside.save(update);
      this.dirty.set(false);
      if (this.aside.configured()) {
        this.aside.settingsShown.set(false);
      }
    } catch {
      this.failed.set(true);
    }
  }

  private fill(provider: string, baseUrl: string | null, model: string | null, strongModel: string | null, dailyLimit: number): void {
    this.provider.set(provider);
    this.baseUrl.set(baseUrl ?? '');
    this.apiKey.set('');
    this.removeKey.set(false);
    this.model.set(model ?? '');
    this.strongModel.set(strongModel ?? '');
    this.dailyLimit.set(dailyLimit > 0 ? dailyLimit : DEFAULT_DAILY_LIMIT);
    this.dirty.set(false);
    this.failed.set(false);
  }
}
