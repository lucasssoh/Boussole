import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AssistantStep, readAnswerStream } from './assistant-stream';
import {
  AchievementProgress,
  AssistantAnswer,
  AssistantRequest,
  AssistantSettings,
  AssistantSettingsUpdate,
  AttemptRequest,
  AttemptResult,
  Cap,
  CapExam,
  CapSlot,
  Course,
  CourseSummary,
  Ladders,
  PagePreview,
  PairingDevice,
  PairingRequestMade,
  PairingStatus,
  RevealedHint,
  Review,
  RevealedSolution,
  ServerInfo,
  Session,
  StudyStats,
} from './api';

/** The calls to the local server. Answers only come with an attempt or a solution asked for. */
@Injectable({ providedIn: 'root' })
export class BoussoleApi {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router, { optional: true });

  server(): Promise<ServerInfo> {
    return this.get('/api/server');
  }

  /** The access a pairing code gives, before pairing; a wrong code counts against it. */
  previewPairing(code: string): Promise<PairingDevice> {
    return this.post('/api/pairing/preview', { code });
  }

  /** Pairs this device; its key comes back in a cookie the page never sees. */
  claimPairing(code: string): Promise<PairingDevice> {
    return this.post('/api/pairing/claim', { code });
  }

  requestPairing(): Promise<PairingRequestMade> {
    return this.post('/api/pairing/requests', {});
  }

  pairingStatus(id: string): Promise<PairingStatus> {
    return this.get(`/api/pairing/requests/${enc(id)}`);
  }

  /** {@code lang}: the language to show each track in, when it exists in it. */
  /** Another colour of the palette for a track, kept from then on. */
  chooseColor(subject: string, color: number): Promise<void> {
    return firstValueFrom(this.http.put<void>(`/api/subjects/${enc(subject)}/color`, { color }));
  }

  subjects(lang: string | null = null): Promise<CourseSummary[]> {
    return this.get(`/api/subjects${query({ lang })}`);
  }

  course(subject: string, lang: string | null = null): Promise<Course> {
    return this.get(`/api/subjects/${enc(subject)}${query({ lang })}`);
  }

  session(subject: string, session: string, lang: string | null = null): Promise<Session> {
    return this.get(`/api/subjects/${enc(subject)}/sessions/${enc(session)}${query({ lang })}`);
  }

  stats(): Promise<StudyStats> {
    return this.get('/api/stats');
  }

  achievements(): Promise<AchievementProgress[]> {
    return this.get('/api/achievements');
  }

  ranks(): Promise<Ladders> {
    return this.get('/api/ranks');
  }

  finishSession(subject: string, session: string, spentSeconds: number): Promise<{ bonus: number }> {
    return this.post(`/api/subjects/${enc(subject)}/sessions/${enc(session)}/finish`, { spentSeconds });
  }

  /**
   * {@code session}: the session the learner answers in, so that the subject resumes there;
   * {@code lang}: the version of the track the question was read in, whose answer is checked;
   * {@code replay}: a finished session played again, whose answers earn nothing.
   */
  attempt(subject: string, exercise: string, request: AttemptRequest, session: string | null, lang: string | null = null, replay = false): Promise<AttemptResult> {
    return this.post(`${exercisePath(subject, exercise)}/attempts${query({ session, lang, replay: replay ? 'true' : null })}`, request);
  }

  /** The learner no longer knows the answer, in the review: it comes back with the correction, counted as wrong. */
  forgotten(subject: string, exercise: string, lang: string | null = null): Promise<AttemptResult> {
    return this.post(`${exercisePath(subject, exercise)}/forgotten${query({ lang })}`, {});
  }

  /** The questions to ask again today; {@code another}: one more series, once that of the day is done. */
  review(lang: string | null = null, another = false): Promise<Review> {
    return this.get(`/api/review${query({ lang, another: another ? 'true' : null })}`);
  }

  /** Takes a track out of the review, or puts it back. */
  reviewTrack(subject: string, reviewed: boolean, lang: string | null = null): Promise<Review> {
    return this.put(`/api/review/tracks/${enc(subject)}${query({ lang })}`, { reviewed });
  }

  nextHint(subject: string, exercise: string, lang: string | null = null): Promise<RevealedHint> {
    return this.post(`${exercisePath(subject, exercise)}/hints${query({ lang })}`, {});
  }

  solution(subject: string, exercise: string, lang: string | null = null): Promise<RevealedSolution> {
    return this.get(`${exercisePath(subject, exercise)}/solution${query({ lang })}`);
  }

  /** How the Aside is set up and what it spent today. */
  assistant(): Promise<AssistantSettings> {
    return this.get('/api/assistant');
  }

  saveAssistant(settings: AssistantSettingsUpdate): Promise<AssistantSettings> {
    return firstValueFrom(this.http.put<AssistantSettings>('/api/assistant/settings', settings));
  }

  /** A question of the learner about a step of the session, answered in blocks. */
  askAssistant(subject: string, session: string, request: AssistantRequest, lang: string | null = null): Promise<AssistantAnswer> {
    return this.post(`/api/subjects/${enc(subject)}/sessions/${enc(session)}/assistant${query({ lang })}`, request);
  }

  /**
   * The same question, answered as server-sent events: {@code onStep} hears each phase the server
   * goes through and the tokens written so far, then the promise gives the answer. It fails as
   * {@link askAssistant} does (409 not_configured, 502 provider), or with an AbortError when
   * {@code signal} aborts. Written with fetch, which reads a body as it comes: the headers the
   * interceptors add to the other calls are added here, and the device key goes in its cookie.
   */
  async askAssistantStreamed(subject: string, session: string, request: AssistantRequest, lang: string | null, onStep: (step: AssistantStep) => void,
    signal: AbortSignal): Promise<AssistantAnswer> {
    const url = `/api/subjects/${enc(subject)}/sessions/${enc(session)}/assistant${query({ lang })}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', 'X-Boussole': '1' },
      body: JSON.stringify(request),
      credentials: 'same-origin',
      signal,
    });
    const type = response.headers.get('Content-Type') ?? '';
    if (!response.ok || !type.startsWith('text/event-stream') || !response.body) {
      const text = await response.text();
      if (response.status === 401 && this.router && !this.router.url.startsWith('/pair')) {
        void this.router.navigate(['/pair']);
      }
      throw new HttpErrorResponse({ status: response.status, statusText: response.statusText, url, error: parsed(text) });
    }
    return readAnswerStream(response.body, onStep);
  }

  /** The Heading: the sessions of each day until the exams, and its settings. Each change answers with the Heading made again. */
  cap(lang: string | null = null): Promise<Cap> {
    return this.get(`/api/cap${query({ lang })}`);
  }

  /** {@code exam} null removes it; {@code pace} null goes back to the pace measured. */
  saveCapTrack(subject: string, exam: CapExam | null, confidence: number, pace: number | null, lang: string | null = null): Promise<Cap> {
    return this.put(`/api/cap/tracks/${enc(subject)}${query({ lang })}`, { exam, confidence, pace });
  }

  /** {@code days}: the free time of each day of the week, 1 Monday to 7 Sunday. */
  saveCapWeek(days: { weekday: number; slots: CapSlot[] }[], lang: string | null = null): Promise<Cap> {
    return this.put(`/api/cap/week${query({ lang })}`, { days });
  }

  /** The free time of one day in place of its day of the week; null gives it back to the week. */
  saveCapDay(day: string, slots: CapSlot[] | null, lang: string | null = null): Promise<Cap> {
    const path = `/api/cap/days/${enc(day)}${query({ lang })}`;
    return slots === null ? firstValueFrom(this.http.delete<Cap>(path)) : this.put(path, { slots });
  }

  /** What the exam asks of a chapter, as the learner says it; null goes back to the plan. */
  saveExamImportance(subject: string, chapter: string, importance: string | null, lang: string | null = null): Promise<Cap> {
    return this.put(`/api/cap/importance/${enc(subject)}/${enc(chapter)}${query({ lang })}`, { importance });
  }

  closeCapNotice(lang: string | null = null): Promise<Cap> {
    return this.post(`/api/cap/notice/close${query({ lang })}`, {});
  }

  /** Whether a web page cited by a course can show beside the text. */
  previewPage(url: string): Promise<PagePreview> {
    return this.get(`/api/references/preview?url=${enc(url)}`);
  }

  /**
   * The URL of a file of the subject folder, from its path relative to that folder, in the version
   * {@code lang} of the track. The language goes in the path, so that relative links still resolve.
   */
  fileUrl(subject: string, path: string, lang: string | null = null): string {
    const version = lang ? `/lang/${enc(lang)}` : '';
    return `/api/subjects/${enc(subject)}${version}/files/${path.split('/').map(enc).join('/')}`;
  }

  fileText(url: string): Promise<string> {
    return firstValueFrom(this.http.get(url, { responseType: 'text' }));
  }

  private get<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(url));
  }

  private put<T>(url: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(url, body));
  }

  private post<T>(url: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(url, body));
  }
}

/** A body read as JSON when it is, as text otherwise, like the error of an HttpClient call. */
function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function enc(part: string): string {
  return encodeURIComponent(part);
}

function exercisePath(subject: string, exercise: string): string {
  return `/api/subjects/${enc(subject)}/exercises/${enc(exercise)}`;
}

/** A query string of the values given, empty when none is. */
function query(values: Record<string, string | null>): string {
  const given = Object.entries(values).filter((entry): entry is [string, string] => entry[1] !== null && entry[1] !== '');
  return given.length === 0 ? '' : '?' + given.map(([key, value]) => `${key}=${enc(value)}`).join('&');
}
