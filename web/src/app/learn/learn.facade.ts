import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { BoussoleApi } from '../core/boussole-api';
import { Course, CourseSummary, LexiconTerm, Session } from '../core/api';
import { LanguageService } from '../core/language.service';
import { storeValue, storedText } from '../core/local-preferences';
import { SearchableSession } from './session-search';
import { Zone, zoneAfter } from './zones';
import { TrackColor, readPlaces, trackColor } from '../shared/subject-color';

/**
 * What opens beside the text: a YouTube video, a video file of the sources, a document or a web
 * page, the list of everything the session cites, the landmarks kept in view, or the Aside, the
 * chat about the step. Only one is open at a time: the single {@code panel} signal holds it.
 */
export type SidePanel =
  | { kind: 'documents' }
  | { kind: 'landmarks' }
  | { kind: 'assistant' }
  | { kind: 'web'; label: string; url: string }
  | { kind: 'video'; label: string; youtubeId: string; start: number | null; end: number | null }
  | { kind: 'localVideo'; label: string; path: string; start: number | null; end: number | null }
  | { kind: 'markdown'; label: string; path: string }
  | { kind: 'pdf'; label: string; path: string; page: number | null };

/** The state of studying: the subjects, the course and the session open, and the side panel. */
@Injectable({ providedIn: 'root' })
export class LearnFacade {
  private readonly api = inject(BoussoleApi);
  private readonly interfaceLanguage = inject(LanguageService);

  readonly subjects = signal<CourseSummary[] | null>(null);
  readonly course = signal<Course | null>(null);
  readonly session = signal<Session | null>(null);
  readonly panel = signal<SidePanel | null>(null);
  /** The side of the session that has the keyboard: the step, or the panel beside it (zones.ts). */
  readonly zone = signal<Zone>('step');
  /** The last document, page or video shown beside the text in this session, marked in the list. */
  readonly lastShown = signal<SidePanel | null>(null);
  readonly unreachable = signal(false);
  /** The learner closed the landmarks in this track: they no longer open by themselves. */
  readonly landmarksClosed = signal(false);

  readonly lexicon = computed(() => this.course()?.lexicon ?? []);

  constructor() {
    effect(() => {
      const subject = this.session()?.subject;
      const closed = this.landmarksClosed();
      if (subject) {
        untracked(() => storeValue(`landmarks-closed.${subject}`, String(closed)));
      }
    });
    effect(() => {
      const panel = this.panel();
      if (panel && panel.kind !== 'documents' && panel.kind !== 'landmarks' && panel.kind !== 'assistant') {
        untracked(() => this.lastShown.set(panel));
      }
    });
    effect(() => {
      const subjects = this.subjects();
      if (subjects) {
        storeValue('track-places', JSON.stringify(Object.fromEntries(subjects.map((found) => [found.id, found.color]))));
      }
    });
    effect(() => {
      const panel = this.panel();
      untracked(() => this.zone.set(zoneAfter(panel, this.zone())));
    });
  }

  /** The places of the last visit, until the tracks are listed. */
  private readonly lastPlaces = readPlaces(storedText('track-places'));

  /** The colour of a track, at the place of the palette the server gave it. */
  colorOf(subject: string): TrackColor {
    return trackColor(subject, this.subjects()?.find((found) => found.id === subject)?.color ?? this.lastPlaces[subject]);
  }

  /** Gives a track another colour of the palette, kept from then on. */
  async chooseColor(subject: string, color: number): Promise<void> {
    await this.api.chooseColor(subject, color);
    this.subjects.update((subjects) => subjects?.map((found) => (found.id === subject ? { ...found, color } : found)) ?? null);
  }

  async loadSubjects(): Promise<void> {
    this.subjects.set(await this.reach(this.api.subjects(this.interfaceLanguage.current())));
  }

  /** The subjects, once: a page opened directly needs them for the colours. */
  knowSubjects(): void {
    if (this.subjects() === null) {
      void this.loadSubjects().catch(() => undefined);
    }
  }

  /**
   * Every written session of every track, for the search: the tracks, then each of them in the
   * language the learner follows it in, all at once. A track that fails to load is left out.
   */
  async searchableSessions(): Promise<SearchableSession[]> {
    const subjects = await this.api.subjects(this.interfaceLanguage.current());
    const courses = await Promise.all(subjects.map((subject) => this.api.course(subject.id, this.trackLanguage(subject.id)).catch(() => null)));
    return courses.flatMap((course, index) => course === null ? [] : course.chapters.flatMap((chapter) => chapter.sessions
      .filter((entry) => entry.written)
      .map((entry) => ({ subject: course.id, subjectName: course.name, builtIn: subjects[index].builtIn, id: entry.id, title: entry.title }))));
  }

  async openCourse(subject: string): Promise<void> {
    this.course.set(await this.reach(this.api.course(subject, this.trackLanguage(subject))));
  }

  /** A session read ahead of its opening, so that it shows at once: one at a time, used once. */
  private ahead: { key: string; read: Promise<[Course, Session]> } | null = null;

  /** Reads a session the learner is about to open. */
  readAhead(subject: string, session: string): void {
    const key = this.sessionKey(subject, session);
    if (this.ahead?.key !== key) {
      const read = this.readSession(subject, session);
      read.catch(() => undefined);
      this.ahead = { key, read };
    }
  }

  async openSession(subject: string, session: string): Promise<void> {
    this.session.set(null);
    this.panel.set(null);
    this.lastShown.set(null);
    const ahead = this.ahead?.key === this.sessionKey(subject, session) ? this.ahead.read.catch(() => this.readSession(subject, session)) : null;
    this.ahead = null;
    const [course, opened] = await this.reach(ahead ?? this.readSession(subject, session));
    this.course.set(course);
    this.landmarksClosed.set(storedText(`landmarks-closed.${subject}`) === 'true');
    this.session.set(opened);
  }

  private readSession(subject: string, session: string): Promise<[Course, Session]> {
    const lang = this.trackLanguage(subject);
    return Promise.all([this.api.course(subject, lang), this.api.session(subject, session, lang)]);
  }

  private sessionKey(subject: string, session: string): string {
    return `${subject}/${session}/${this.trackLanguage(subject)}`;
  }

  /**
   * The language a track is followed in: the learner's choice for it in this browser, else the
   * language of the interface; the server falls back on the track's first language.
   */
  trackLanguage(subject: string): string {
    return storedText(`track-language.${subject}`) || this.interfaceLanguage.current();
  }

  /** Follows a track in another language from now on; progress is the same in every language. */
  chooseTrackLanguage(subject: string, language: string): void {
    storeValue(`track-language.${subject}`, language);
  }

  /** The finished mark of a session shows in the course at once. */
  /** Returns the bonus earned by finishing without a mistake, 0 otherwise. */
  async finishSession(spentSeconds: number): Promise<number> {
    const session = this.session();
    if (!session) {
      return 0;
    }
    const finished = await this.api.finishSession(session.subject, session.id, spentSeconds);
    await this.openCourse(session.subject);
    return finished.bonus;
  }

  /** The term a :term directive names: by its ID, else by its text, ignoring case. */
  term(id: string, text: string): LexiconTerm | undefined {
    const wanted = normalise(text);
    return this.lexicon().find((term) => id
      ? term.id === id
      : normalise(term.term) === wanted || term.aliases.some((alias) => normalise(alias) === wanted));
  }

  fileUrl(path: string): string {
    return this.api.fileUrl(this.course()?.id ?? this.session()?.subject ?? '', path, this.session()?.lang ?? this.course()?.lang ?? null);
  }

  /** The folder of the open session file, for the relative links and images of its Markdown. */
  sessionBase(): string {
    const session = this.session();
    if (!session) {
      return '';
    }
    const folder = session.file.substring(0, session.file.lastIndexOf('/') + 1);
    return this.api.fileUrl(session.subject, folder, session.lang);
  }

  /** A :pdf directive names a file of the sources folder. */
  sourcePath(file: string): string {
    const folder = this.course()?.sourcesDir ?? '.';
    if (folder.startsWith('..')) {
      // A sources folder outside the subject's (SourcePaths.SOURCES on the server).
      return `@sources/${file}`;
    }
    return folder === '.' || folder === '' ? file : `${folder.replace(/\/$/, '')}/${file}`;
  }

  private async reach<T>(call: Promise<T>): Promise<T> {
    try {
      const result = await call;
      this.unreachable.set(false);
      return result;
    } catch (error) {
      this.unreachable.set(true);
      throw error;
    }
  }
}

function normalise(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}
