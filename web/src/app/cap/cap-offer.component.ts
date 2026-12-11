import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { CapFacade } from './cap.facade';
import { dayName, duration, midSentence, slotText, slotsOf } from './cap-format';

/**
 * When an essential session does not fit before its exam: the time to add that keeps it, as one
 * button. Pressing it adds the time to that day, beside its free time.
 */
@Component({
  selector: 'app-cap-offer',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cap-offer' },
  template: `
    @if (cap.cap()?.offer; as offer) {
      <p>{{ keep() }}</p>
      <button type="button" class="primary" [disabled]="busy()" (click)="add()"><app-icon name="plus" />{{ slot() }}</button>
    }
  `,
})
export class CapOfferComponent {
  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  protected readonly busy = signal(false);

  protected readonly keep = computed(() => {
    const offer = this.cap.cap()?.offer;
    if (!offer) {
      return '';
    }
    const lang = this.language.current();
    return this.transloco.translate('cap.notice.keep', {
      title: offer.session.title,
      time: duration(offer.session.minutes, lang),
      day: midSentence(dayName(offer.day, lang), lang),
    });
  });

  protected readonly slot = computed(() => {
    const offer = this.cap.cap()?.offer;
    const lang = this.language.current();
    return offer ? `${dayName(offer.day, lang)}, ${slotText(offer.slot, lang)}` : '';
  });

  protected async add(): Promise<void> {
    const cap = this.cap.cap();
    const offer = cap?.offer;
    if (!cap || !offer) {
      return;
    }
    this.busy.set(true);
    try {
      await this.cap.saveDay(offer.day, [...slotsOf(cap, offer.day), offer.slot].sort((a, b) => a.start.localeCompare(b.start)));
    } finally {
      this.busy.set(false);
    }
  }
}
