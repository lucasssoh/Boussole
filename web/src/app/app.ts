import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LadderStep } from './core/api';
import { LanguageService } from './core/language.service';
import { ThemeService } from './core/theme.service';
import { RankPillComponent } from './shared/rank-pill.component';
import { PromotionComponent } from './shared/promotion.component';
import { formatPoints, roman } from './shared/ranks';
import { ServerSettingsService } from './core/server-settings.service';
import { StatsService } from './core/stats.service';
import { SettingsDrawerComponent } from './core/settings-drawer.component';
import { KeyHintsComponent } from './shared/key-hints.component';
import { ClockComponent } from './shared/clock.component';
import { IconComponent } from './shared/icon.component';
import { CapFacade } from './cap/cap.facade';
import { SessionSearchComponent } from './learn/session-search.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslocoPipe, SettingsDrawerComponent, ClockComponent, RankPillComponent, PromotionComponent, KeyHintsComponent, IconComponent, SessionSearchComponent],
  template: `
    <!-- Three islands that float over the page: Boussole and its places, the time, the learner. -->
    <header class="top-bar">
      <div class="top-island top-island-places">
      <a class="brand" routerLink="/">
        <img class="brand-logo" src="favicon.svg" alt="" width="32" height="32" />
        <span class="brand-name">Boussole</span>
      </a>
      <nav class="top-links">
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">{{ 'app.home' | transloco }}</a>
        <a routerLink="/cap" routerLinkActive="active" class="cap-link"><app-icon name="heading" />{{ 'cap.name' | transloco }}</a>
        <a routerLink="/ranks" routerLinkActive="active">{{ 'profile.ranks' | transloco }}</a>
      </nav>
      </div>
      <div class="top-island top-island-clock">
        <app-clock />
      </div>
      <div class="top-island top-island-player">
      @if (stats.stats(); as current) {
        @let rank = current.culture;
        <a class="player-stats" routerLink="/profile" [attr.aria-label]="'stats.label' | transloco: { rank: rankName(rank.tier, rank.division), level: rank.level, points: points(current.points), streakDays: current.streakDays }">
          <app-rank-pill [rank]="rank" [points]="current.points" [showGains]="true" />
          <span class="streak" [class.cold]="!current.studiedToday">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-8.5z"></path></svg>
            {{ current.streakDays }}
          </span>
        </a>
      }
      <div class="top-actions">
        <app-session-search />
        <app-settings-drawer />
      </div>
      </div>
    </header>
    <router-outlet />
    @if (stats.shownPromotion(); as promotion) {
      <app-promotion [from]="promotion.from" [to]="promotion.to" [next]="nextStep()" [rank]="stats.stats()?.culture ?? null" [points]="stats.stats()?.points ?? 0" (closed)="stats.closePromotion()" />
    }
    <app-key-hints />
  `,
})
export class App {
  protected readonly stats = inject(StatsService);
  protected readonly cap = inject(CapFacade);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);

  protected rankName(tier: string, division: number): string {
    const name = this.transloco.translate('rank.' + tier, {}, this.language.current());
    return division > 0 ? `${name} ${roman(division)}` : name;
  }

  protected points(points: number): string {
    return formatPoints(points, this.language.current());
  }

  /** The division after the learner's, from the route the stats bring. */
  protected nextStep(): LadderStep | null {
    const current = this.stats.stats();
    if (!current) {
      return null;
    }
    const here = current.route.findIndex((step) => step.tier === current.culture.tier && step.division === Math.max(current.culture.division, 0));
    return here >= 0 ? (current.route[here + 1] ?? null) : null;
  }

  constructor() {
    inject(ThemeService);
    inject(ServerSettingsService).load();
    this.stats.refresh();
    void this.cap.load().catch(() => undefined);
  }
}
