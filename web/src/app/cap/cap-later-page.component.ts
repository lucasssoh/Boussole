import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { CapLater } from '../core/api';
import { IconComponent } from '../shared/icon.component';
import { LoadingComponent } from '../shared/loading.component';
import { CapFacade } from './cap.facade';
import { CapSessionLineComponent } from './cap-session-line.component';

/**
 * What did not fit before the exams, per track: the session that comes back first when the learner
 * is ahead, the others folded away, the chapters the exam does not ask, and a session that waits
 * for others left aside.
 */
@Component({
  selector: 'app-cap-later-page',
  imports: [IconComponent, LoadingComponent, RouterLink, TranslocoPipe, CapSessionLineComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page cap-page">
      @if (cap.cap(); as plan) {
        <div class="cap-head">
          <div>
            <h1>{{ 'cap.laterPage.title' | transloco }}</h1>
            <p>{{ 'cap.laterPage.intro' | transloco }}</p>
          </div>
          <div class="cap-head-links">
            <a class="button quiet" routerLink="/cap"><app-icon name="heading" />{{ 'cap.name' | transloco }}</a>
          </div>
        </div>
        @for (track of plan.later; track track.subject) {
          <section class="cap-later" [style.--subject]="cap.color(track.subject).mark" [style.--subject-fill]="cap.color(track.subject).fill">
            <h2><i class="cap-dot"></i>{{ cap.name(track.subject) }}</h2>
            @if (track.sessions.length > 0) {
              <div class="cap-later-first"><app-icon name="later" /><app-cap-session-line [session]="track.sessions[0]" /></div>
            }
            @if (track.sessions.length > 1 || track.outOfExam.length > 0) {
              <details class="cap-more">
                <summary><app-icon name="chevron-down" />{{ others(track) }}</summary>
                <ul class="cap-lines">
                  @for (session of track.sessions.slice(1); track session.id) {
                    <li><app-cap-session-line [session]="session" /></li>
                  }
                  @for (out of track.outOfExam; track out.chapter) {
                    <li class="cap-muted">{{ 'cap.laterPage.out' | transloco: { chapter: out.chapter } }}</li>
                  }
                </ul>
              </details>
            }
            @if (track.waiting; as waiting) {
              <p class="cap-wait"><app-icon name="lock" />{{ 'cap.laterPage.waiting' | transloco: { title: waiting.title, count: waiting.missing } }}</p>
            }
          </section>
        } @empty {
          <p class="cap-muted">{{ 'cap.laterPage.empty' | transloco }}</p>
        }
      } @else {
        <app-loading />
      }
    </main>
  `,
})
export class CapLaterPageComponent {
  protected readonly cap = inject(CapFacade);
  private readonly transloco = inject(TranslocoService);

  constructor() {
    void this.cap.load().catch(() => undefined);
  }

  protected others(track: CapLater): string {
    const out = track.outOfExam.reduce((sum, chapter) => sum + chapter.sessions, 0);
    const count = Math.max(track.sessions.length - 1, 0);
    return out > 0
      ? this.transloco.translate('cap.laterPage.othersOut', { count, out })
      : this.transloco.translate('cap.laterPage.others', { count });
  }
}
