import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CapSession } from '../core/api';
import { LanguageService } from '../core/language.service';
import { RichTextComponent } from '../shared/rich-text.component';
import { CapFacade } from './cap.facade';
import { duration } from './cap-format';

/** One session of the Heading on one line: the dot of its track, its title, its kind unless a lesson, its time at the learner's pace. */
@Component({
  selector: 'app-cap-session-line',
  imports: [TranslocoPipe, RichTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cap-line', '[class.moved]': 'moved()', '[style.--subject]': 'color().mark', '[style.--subject-fill]': 'color().fill' },
  template: `
    <i class="cap-dot" aria-hidden="true"></i>
    <span class="cap-line-title" [attr.lang]="cap.langs().get(session().subject)"><app-rich-text [text]="session().title" /></span>
    @if (session().kind !== 'lesson') {
      <span class="cap-line-kind">{{ 'kind.' + session().kind | transloco }}</span>
    }
    <span class="cap-line-time">{{ time() }}</span>
  `,
})
export class CapSessionLineComponent {
  readonly session = input.required<CapSession>();
  readonly moved = input(false);

  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);
  protected readonly color = computed(() => this.cap.color(this.session().subject));
  protected readonly time = computed(() => duration(this.session().minutes, this.language.current()));
}
