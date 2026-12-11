import { Injectable, computed, inject, signal } from '@angular/core';
import { BoussoleApi } from '../core/boussole-api';
import { Cap, CapExam, CapSlot } from '../core/api';
import { LanguageService } from '../core/language.service';
import { LearnFacade } from '../learn/learn.facade';
import { subjectColor } from '../shared/subject-color';

/** The Heading for the pages that show it: read once, made again after each change. */
@Injectable({ providedIn: 'root' })
export class CapFacade {
  private readonly api = inject(BoussoleApi);
  private readonly language = inject(LanguageService);
  private readonly learn = inject(LearnFacade);

  readonly cap = signal<Cap | null>(null);
  /** Whether the Heading plans: an exam date is ahead. Without one, nothing of it shows outside its settings. */
  readonly active = computed(() => this.cap()?.active ?? false);
  readonly failed = signal(false);
  /** The name of each track of the learner, in the language it is shown in. */
  readonly names = computed(() => new Map((this.cap()?.settings ?? []).map((track) => [track.subject, track.name])));
  readonly langs = computed(() => new Map((this.cap()?.settings ?? []).map((track) => [track.subject, track.lang])));

  async load(): Promise<void> {
    this.learn.knowSubjects();
    await this.take(this.api.cap(this.lang()));
  }

  /** The colour of a track, the one it wears everywhere else. */
  color(subject: string): string {
    return subjectColor(subject, this.learn.subjectIds());
  }

  name(subject: string): string {
    return this.names().get(subject) ?? subject;
  }

  saveTrack(subject: string, exam: CapExam | null, confidence: number, pace: number | null): Promise<void> {
    return this.take(this.api.saveCapTrack(subject, exam, confidence, pace, this.lang()));
  }

  saveWeek(days: { weekday: number; slots: CapSlot[] }[]): Promise<void> {
    return this.take(this.api.saveCapWeek(days, this.lang()));
  }

  saveDay(day: string, slots: CapSlot[] | null): Promise<void> {
    return this.take(this.api.saveCapDay(day, slots, this.lang()));
  }

  saveImportance(subject: string, chapter: string, importance: string | null): Promise<void> {
    return this.take(this.api.saveExamImportance(subject, chapter, importance, this.lang()));
  }

  closeNotice(): Promise<void> {
    return this.take(this.api.closeCapNotice(this.lang()));
  }

  private lang(): string {
    return this.language.current();
  }

  private async take(answer: Promise<Cap>): Promise<void> {
    try {
      this.cap.set(await answer);
      this.failed.set(false);
    } catch (error) {
      this.failed.set(true);
      throw error;
    }
  }
}
