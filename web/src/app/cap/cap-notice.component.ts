import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { CapNotice } from '../core/api';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { RichTextComponent } from '../shared/rich-text.component';
import { CapFacade } from './cap.facade';
import { dayName, midSentence } from './cap-format';
import { CapOfferComponent } from './cap-offer.component';
import { NgTemplateOutlet } from '@angular/common';

/** How many changes show before the rest folds away. */
const SHOWN = 3;

/**
 * The panel of the day after a day passed without a session: what moved, what went to later, and
 * the one action that keeps a session left out, by adding time ({@link CapOfferComponent}). It shows until the learner closes
 * it or finishes a session.
 */
@Component({
  selector: 'app-cap-notice',
  imports: [IconComponent, NgTemplateOutlet, TranslocoPipe, RichTextComponent, CapOfferComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cap.cap()?.notice; as notice) {
      <section class="cap-notice">
        <div class="cap-notice-head">
          <div>
            <h1>{{ title(notice) }}</h1>
            <p class="cap-muted">{{ 'cap.notice.planned' | transloco }}</p>
          </div>
          <button type="button" class="quiet" [attr.aria-label]="'cap.notice.close' | transloco" [title]="'cap.notice.close' | transloco" (click)="close()">
            <app-icon name="close" />
          </button>
        </div>
        <ul class="cap-lines">
          @for (change of notice.changes.slice(0, shown()); track change.session.subject + change.session.id) {
            <ng-container *ngTemplateOutlet="line; context: { $implicit: change }" />
          }
        </ul>
        @if (notice.changes.length > shown()) {
          <details class="cap-more">
            <summary><app-icon name="chevron-down" />{{ 'cap.notice.others' | transloco: { count: notice.changes.length - shown() } }}</summary>
            <ul class="cap-lines">
              @for (change of notice.changes.slice(shown()); track change.session.subject + change.session.id) {
                <ng-container *ngTemplateOutlet="line; context: { $implicit: change }" />
              }
            </ul>
          </details>
        }
        @if (cap.cap()?.offer) {
          <app-cap-offer />
        }
      </section>
    }
    <ng-template #line let-change>
      <li class="cap-change">
        <span class="cap-change-icon" [class.later]="change.to === null"><app-icon [name]="change.to === null ? 'later' : 'arrow-right'" /></span>
        <span class="cap-line-title"><app-rich-text [text]="change.session.title" /></span>
        <span class="cap-change-to">{{ to(change.to) }}</span>
      </li>
    </ng-template>
  `,
})
export class CapNoticeComponent {
  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  /** Three changes show, or all of them when one only would fold away. */
  protected readonly shown = computed(() => {
    const changes = this.cap.cap()?.notice?.changes.length ?? 0;
    return changes <= SHOWN + 1 ? changes : SHOWN;
  });

  protected title(notice: CapNotice): string {
    const lang = this.language.current();
    return notice.missed.length === 1
      ? this.transloco.translate('cap.notice.oneDay', { day: dayName(notice.missed[0], lang) })
      : this.transloco.translate('cap.notice.days', { count: notice.missed.length });
  }

  protected to(day: string | null): string {
    const cap = this.cap.cap();
    if (day === null) {
      return this.transloco.translate('cap.notice.later');
    }
    if (cap && day === cap.today) {
      const today = cap.days[0];
      const evening = today && today.free.length > 0 && today.free[0].start >= '17:00';
      return this.transloco.translate(evening ? 'cap.notice.tonight' : 'cap.notice.today');
    }
    const lang = this.language.current();
    return midSentence(dayName(day, lang), lang);
  }

  protected close(): void {
    void this.cap.closeNotice();
  }
}
