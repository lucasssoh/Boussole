import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { CapSlot, CapTrackSettings, ExamImportance } from '../core/api';
import { LanguageService } from '../core/language.service';
import { IconComponent } from '../shared/icon.component';
import { LoadingComponent } from '../shared/loading.component';
import { ChoiceMenuComponent } from '../shared/choice-menu.component';
import { CapFacade } from './cap.facade';
import { dayName, fullDay, midSentence, paceText, slotText, weekday } from './cap-format';

/** The paces the learner can force, beside the one measured. */
const PACES = [0.75, 1, 1.25, 1.5, 2, 2.5];
const IMPORTANCE: ExamImportance[] = ['key', 'useful', 'none'];
/** Monday to Sunday, 2026-12-14 to 2026-12-20: a week to name its days. */
const WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];

/**
 * The settings of the Heading, in five groups folded with a summary each: the exams, the
 * confidence, the free time, the pace and what the exam asks. Only the exams are open at first.
 * Every change plans the Heading again.
 */
@Component({
  selector: 'app-cap-settings-page',
  imports: [ChoiceMenuComponent, IconComponent, LoadingComponent, RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page cap-page">
      @if (cap.cap(); as plan) {
        <div class="cap-head">
          <div>
            <h1>{{ 'cap.settingsLabel' | transloco }}</h1>
            <p>{{ 'cap.settingsPage.intro' | transloco }}</p>
          </div>
          <div class="cap-head-links">
            <a class="button quiet" routerLink="/cap"><app-icon name="heading" />{{ 'cap.name' | transloco }}</a>
          </div>
        </div>
        @if (cap.failed()) {
          <p class="frame warning">{{ 'cap.failed' | transloco }}</p>
        }
        <div class="cap-settings">
          <details open>
            <summary><h2>{{ 'cap.settingsPage.exams' | transloco }}</h2><span class="cap-sum">{{ examsSummary() }}</span><app-icon name="chevron-down" /></summary>
            <div class="cap-settings-body">
              @for (track of plan.settings; track track.subject) {
                <div class="cap-row" [style.--subject]="cap.color(track.subject).mark" [style.--subject-fill]="cap.color(track.subject).fill">
                  <span class="cap-row-label"><i class="cap-dot"></i>{{ track.name }}</span>
                  <span class="cap-fields">
                    @if (track.exam; as exam) {
                      <input type="date" [value]="exam.day" [attr.aria-label]="'cap.settingsPage.date' | transloco" (change)="exam.day = value($event); saveTrack(track)" />
                      <input type="time" [value]="exam.start" [attr.aria-label]="'cap.settingsPage.start' | transloco" (change)="exam.start = value($event); saveTrack(track)" />
                      <input type="time" [value]="exam.end" [attr.aria-label]="'cap.settingsPage.end' | transloco" (change)="exam.end = value($event); saveTrack(track)" />
                      <button type="button" class="quiet" [attr.aria-label]="'cap.settingsPage.removeExam' | transloco" [title]="'cap.settingsPage.removeExam' | transloco" (click)="track.exam = null; saveTrack(track)"><app-icon name="close" /></button>
                    } @else {
                      <button type="button" class="quiet" (click)="giveExam(track)"><app-icon name="plus" />{{ 'cap.settingsPage.addExam' | transloco }}</button>
                    }
                  </span>
                </div>
              }
            </div>
          </details>
          <details>
            <summary><h2>{{ 'cap.settingsPage.confidence' | transloco }}</h2><span class="cap-sum">{{ 'cap.settingsPage.confidenceSummary' | transloco }}</span><app-icon name="chevron-down" /></summary>
            <div class="cap-settings-body">
              @for (track of examined(); track track.subject) {
                <div class="cap-row" [style.--subject]="cap.color(track.subject).mark" [style.--subject-fill]="cap.color(track.subject).fill">
                  <label class="cap-row-label" [for]="'confidence-' + track.subject"><i class="cap-dot"></i>{{ track.name }}</label>
                  <span class="cap-confidence">
                    <input type="range" min="0" max="100" step="5" [id]="'confidence-' + track.subject" [value]="track.confidence" (input)="output.value = value($event)" (change)="track.confidence = number($event); saveTrack(track)" />
                    <output #output>{{ track.confidence }}</output>
                  </span>
                </div>
              }
            </div>
          </details>
          <details>
            <summary><h2>{{ 'cap.settingsPage.free' | transloco }}</h2><span class="cap-sum">{{ 'cap.settingsPage.freeSummary' | transloco }}</span><app-icon name="chevron-down" /></summary>
            <div class="cap-settings-body">
              @for (entry of plan.week; track entry.weekday) {
                <div class="cap-row">
                  <span class="cap-row-label">{{ weekdayName(entry.weekday) }}</span>
                  <span class="cap-fields">
                    @for (slot of entry.slots; track $index) {
                      <span class="cap-chip">
                        <input type="time" [value]="slot.start" [attr.aria-label]="'cap.settingsPage.start' | transloco" (change)="slot.start = value($event); saveWeek()" />
                        <span aria-hidden="true">–</span>
                        <input type="time" [value]="slot.end" [attr.aria-label]="'cap.settingsPage.end' | transloco" (change)="slot.end = value($event); saveWeek()" />
                        <button type="button" class="quiet" [attr.aria-label]="'cap.settingsPage.removeSlot' | transloco: { slot: slotText(slot) }" (click)="entry.slots.splice($index, 1); saveWeek()"><app-icon name="close" [size]="14" /></button>
                      </span>
                    } @empty {
                      <span class="cap-muted">{{ 'cap.day.noTime' | transloco }}</span>
                    }
                    <button type="button" class="quiet" [attr.aria-label]="'cap.day.addSlot' | transloco" [title]="'cap.day.addSlot' | transloco" (click)="entry.slots.push(newSlot(entry.slots)); saveWeek()"><app-icon name="plus" /></button>
                  </span>
                </div>
              }
              <h3>{{ 'cap.settingsPage.exceptions' | transloco }}</h3>
              @for (exception of plan.exceptions; track exception.day) {
                <div class="cap-row">
                  <span class="cap-row-label">{{ dayLabel(exception.day) }}</span>
                  <span class="cap-fields">
                    @for (slot of exception.slots; track $index) {
                      <span class="cap-chip">
                        <input type="time" [value]="slot.start" [attr.aria-label]="'cap.settingsPage.start' | transloco" (change)="slot.start = value($event); saveDay(exception.day, exception.slots)" />
                        <span aria-hidden="true">–</span>
                        <input type="time" [value]="slot.end" [attr.aria-label]="'cap.settingsPage.end' | transloco" (change)="slot.end = value($event); saveDay(exception.day, exception.slots)" />
                        <button type="button" class="quiet" [attr.aria-label]="'cap.settingsPage.removeSlot' | transloco: { slot: slotText(slot) }" (click)="exception.slots.splice($index, 1); saveDay(exception.day, exception.slots)"><app-icon name="close" [size]="14" /></button>
                      </span>
                    } @empty {
                      <span class="cap-muted">{{ 'cap.day.noTime' | transloco }}</span>
                    }
                    <button type="button" class="quiet" [attr.aria-label]="'cap.day.addSlot' | transloco" [title]="'cap.day.addSlot' | transloco" (click)="exception.slots.push(newSlot(exception.slots)); saveDay(exception.day, exception.slots)"><app-icon name="plus" /></button>
                    <button type="button" class="quiet" (click)="saveDay(exception.day, null)">{{ 'cap.settingsPage.backToWeek' | transloco }}</button>
                  </span>
                </div>
              }
              <div class="cap-row">
                <span></span>
                <span class="cap-fields">
                  <input #newDay type="date" [min]="plan.today" [value]="plan.today" [attr.aria-label]="'cap.settingsPage.date' | transloco" />
                  <button type="button" class="quiet" (click)="addException(newDay.value)"><app-icon name="plus" />{{ 'cap.settingsPage.addException' | transloco }}</button>
                </span>
              </div>
            </div>
          </details>
          <details>
            <summary><h2>{{ 'cap.settingsPage.pace' | transloco }}</h2><span class="cap-sum">{{ 'cap.settingsPage.paceSummary' | transloco }}</span><app-icon name="chevron-down" /></summary>
            <div class="cap-settings-body">
              @for (track of examined(); track track.subject) {
                <div class="cap-row" [style.--subject]="cap.color(track.subject).mark" [style.--subject-fill]="cap.color(track.subject).fill">
                  <span class="cap-row-label"><i class="cap-dot"></i>{{ track.name }}</span>
                  <span class="cap-fields">
                    <b>{{ pace(track.pace.factor) }}</b>
                    <span class="cap-muted">{{ measured(track) }}</span>
                    <app-choice-menu [options]="paceOptions()" [value]="paceValue(track)" [label]="'cap.settingsPage.paceLabel' | transloco: { track: track.name }" (picked)="choosePace(track, $event)" />
                  </span>
                </div>
              }
            </div>
          </details>
          <details>
            <summary><h2>{{ 'cap.settingsPage.forExam' | transloco }}</h2><span class="cap-sum">{{ 'cap.settingsPage.forExamSummary' | transloco }}</span><app-icon name="chevron-down" /></summary>
            <div class="cap-settings-body">
              <div class="cap-row">
                <span class="cap-row-label">{{ 'cap.settingsPage.track' | transloco }}</span>
                <span class="cap-fields">
                  <app-choice-menu [options]="trackNames()" [value]="chosenTrack()?.name ?? ''" [label]="'cap.settingsPage.track' | transloco" (picked)="chooseTrack($event)" />
                </span>
              </div>
              @if (chosenTrack(); as track) {
                @for (chapter of track.chapters; track chapter.id) {
                  <div class="cap-row">
                    <span class="cap-row-label" [attr.lang]="track.lang">{{ chapter.title }}</span>
                    <span class="cap-fields">
                      <span class="cap-pick" role="group" [attr.aria-label]="chapter.title">
                        @for (choice of importance; track choice) {
                          <button type="button" [attr.aria-pressed]="(chapter.learner ?? chapter.planned) === choice" (click)="chooseImportance(track, chapter.id, chapter.planned, choice)">
                            {{ 'cap.settingsPage.importance.' + choice | transloco }}
                          </button>
                        }
                      </span>
                    </span>
                  </div>
                }
              }
            </div>
          </details>
        </div>
      } @else {
        <app-loading />
      }
    </main>
  `,
})
export class CapSettingsPageComponent {
  protected readonly cap = inject(CapFacade);
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);
  protected readonly paces = PACES;
  protected readonly importance = IMPORTANCE;
  protected readonly chosen = signal<string | null>(null);

  /** The tracks that have an exam; all of them while none has. */
  protected readonly examined = computed(() => {
    const settings = this.cap.cap()?.settings ?? [];
    const examined = settings.filter((track) => track.exam !== null);
    return examined.length > 0 ? examined : settings;
  });

  protected readonly chosenTrack = computed<CapTrackSettings | undefined>(() => {
    const tracks = this.examined();
    return tracks.find((track) => track.subject === this.chosen()) ?? tracks[0];
  });

  protected readonly examsSummary = computed(() => {
    const lang = this.language.current();
    const days = (this.cap.cap()?.settings ?? []).flatMap((track) => (track.exam ? [track.exam.day] : [])).sort();
    if (days.length === 0) {
      return this.transloco.translate('cap.settingsPage.examsNone');
    }
    if (days.length === 1) {
      return this.transloco.translate('cap.settingsPage.examsOne', { day: midSentence(fullDay(days[0], lang), lang) });
    }
    return this.transloco.translate('cap.settingsPage.examsSome', {
      count: days.length,
      from: midSentence(dayName(days[0], lang), lang),
      to: midSentence(fullDay(days[days.length - 1], lang), lang),
    });
  });

  constructor() {
    void this.cap.load().catch(() => undefined);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected number(event: Event): number {
    return Number(this.value(event));
  }

  protected saveTrack(track: CapTrackSettings): void {
    void this.cap.saveTrack(track.subject, track.exam, track.confidence, track.pace.forced ? track.pace.factor : null).catch(() => this.reload());
  }

  /** A first date a week from today, from 8 to 10: the learner corrects it in place. */
  protected giveExam(track: CapTrackSettings): void {
    const today = this.cap.cap()?.today ?? new Date().toISOString().slice(0, 10);
    const [year, month, day] = today.split('-').map(Number);
    const inAWeek = new Date(year, month - 1, day + 7);
    const text = `${inAWeek.getFullYear()}-${String(inAWeek.getMonth() + 1).padStart(2, '0')}-${String(inAWeek.getDate()).padStart(2, '0')}`;
    track.exam = { day: text, start: '08:00', end: '10:00' };
    this.saveTrack(track);
  }

  /** Automatic first, then each pace the learner can force. */
  protected readonly paceOptions = computed(() => {
    const lang = this.language.current();
    return [this.transloco.translate('cap.settingsPage.automatic'), ...PACES.map((choice) => paceText(choice, lang))];
  });

  protected readonly trackNames = computed(() => this.examined().map((track) => track.name));

  protected paceValue(track: CapTrackSettings): string {
    return track.pace.forced ? paceText(track.pace.factor, this.language.current()) : this.paceOptions()[0];
  }

  protected choosePace(track: CapTrackSettings, choice: string): void {
    const index = this.paceOptions().indexOf(choice);
    const pace = index <= 0 ? null : PACES[index - 1];
    void this.cap.saveTrack(track.subject, track.exam, track.confidence, pace).catch(() => this.reload());
  }

  protected chooseTrack(name: string): void {
    this.chosen.set(this.examined().find((track) => track.name === name)?.subject ?? null);
  }

  /** The value the plan gives goes back to the plan; another one is the learner's. */
  protected chooseImportance(track: CapTrackSettings, chapter: string, planned: ExamImportance, choice: ExamImportance): void {
    void this.cap.saveImportance(track.subject, chapter, choice === planned ? null : choice).catch(() => this.reload());
  }

  protected saveWeek(): void {
    const week = this.cap.cap()?.week ?? [];
    void this.cap.saveWeek(week.map((entry) => ({ weekday: entry.weekday, slots: sorted(entry.slots) }))).catch(() => this.reload());
  }

  protected saveDay(day: string, slots: CapSlot[] | null): void {
    void this.cap.saveDay(day, slots === null ? null : sorted(slots)).catch(() => this.reload());
  }

  /** A day that differs starts from the free time of its day of the week. */
  protected addException(day: string): void {
    const cap = this.cap.cap();
    if (!cap || day === '' || cap.exceptions.some((exception) => exception.day === day)) {
      return;
    }
    const slots = cap.week.find((entry) => entry.weekday === weekday(day))?.slots ?? [];
    this.saveDay(day, slots.map((slot) => ({ ...slot })));
  }

  /** Two hours after the last stretch of the day, else in the evening. */
  protected newSlot(slots: CapSlot[]): CapSlot {
    const last = slots[slots.length - 1];
    if (!last || last.end > '21:00') {
      return last ? { start: '09:00', end: '11:00' } : { start: '19:30', end: '21:30' };
    }
    const [hours, minutes] = last.end.split(':').map(Number);
    const start = `${String(hours + 1).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    const end = `${String(Math.min(hours + 3, 23)).padStart(2, '0')}:${String(hours + 3 > 23 ? 0 : minutes).padStart(2, '0')}`;
    return { start, end };
  }

  protected weekdayName(day: number): string {
    const lang = this.language.current();
    return dayName(WEEK[day - 1], lang).replace(/\s*\d+$/, '');
  }

  protected dayLabel(day: string): string {
    return fullDay(day, this.language.current());
  }

  protected slotText(slot: CapSlot): string {
    return slotText(slot, this.language.current());
  }

  protected pace(factor: number): string {
    return paceText(factor, this.language.current());
  }

  protected measured(track: CapTrackSettings): string {
    const count = track.pace.measured;
    if (track.pace.forced) {
      return '';
    }
    if (count < 3) {
      return this.transloco.translate('cap.settingsPage.cautious');
    }
    return this.transloco.translate('cap.settingsPage.measuredSome', { count });
  }

  private reload(): void {
    void this.cap.load().catch(() => undefined);
  }
}

function sorted(slots: CapSlot[]): CapSlot[] {
  return [...slots].sort((a, b) => a.start.localeCompare(b.start));
}
