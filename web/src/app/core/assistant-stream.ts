import { HttpErrorResponse } from '@angular/common/http';
import { AssistantAnswer } from './api';
import { formatTokens } from './assistant';

/** What the server is doing with a question, as it says it: never guessed here. */
export type AssistantPhase = 'reading' | 'writing' | 'checking' | 'fixing';

/** What the server tells while it answers: a new phase, or the tokens written so far. */
export type AssistantStep = { phase: AssistantPhase } | { tokens: number };

/** One server-sent event: its name ({@code message} when it has none) and its data, lines joined. */
export interface ServerEvent {
  name: string;
  data: string;
}

/**
 * Reads server-sent events from the pieces of a stream as they come, whatever their cut: a line,
 * or an event, may arrive in several pieces. An event ends at a blank line; its data lines are
 * joined with line breaks; a line starting with a colon is a comment.
 */
export class ServerEventReader {
  private buffer = '';
  private name = '';
  private data: string[] = [];

  /** The events a piece completes. */
  push(piece: string): ServerEvent[] {
    this.buffer += piece;
    const events: ServerEvent[] = [];
    let end: number;
    while ((end = this.buffer.search(/\r\n|\r|\n/)) >= 0) {
      const line = this.buffer.slice(0, end);
      const breakLength = this.buffer.startsWith('\r\n', end) ? 2 : 1;
      // A lone \r at the very end may be the first half of \r\n: wait for the next piece.
      if (breakLength === 1 && this.buffer[end] === '\r' && end === this.buffer.length - 1) {
        break;
      }
      this.buffer = this.buffer.slice(end + breakLength);
      const event = this.line(line);
      if (event) {
        events.push(event);
      }
    }
    return events;
  }

  /** The event left when the stream ends without a blank line after it. */
  end(): ServerEvent[] {
    const events = this.buffer === '' ? [] : this.push('\n');
    const last = this.line('');
    return last ? [...events, last] : events;
  }

  private line(line: string): ServerEvent | null {
    if (line === '') {
      if (this.data.length === 0) {
        this.name = '';
        return null;
      }
      const event = { name: this.name || 'message', data: this.data.join('\n') };
      this.name = '';
      this.data = [];
      return event;
    }
    if (line.startsWith(':')) {
      return null;
    }
    const colon = line.indexOf(':');
    const field = colon < 0 ? line : line.slice(0, colon);
    let value = colon < 0 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    if (field === 'event') {
      this.name = value;
    } else if (field === 'data') {
      this.data.push(value);
    }
    return null;
  }
}

/** The HTTP status the answer not streamed has for each error code, so that one handling serves both. */
const STATUS_OF: Record<string, number> = { not_configured: 409, refused: 409, not_found: 404, provider: 502 };

/**
 * Reads the events of a streamed answer of the Aside: tells each phase and token count to
 * {@code onStep}, and returns the answer. An {@code error} event, or a stream that ends without an
 * answer, is thrown as the {@link HttpErrorResponse} the answer not streamed would have given.
 */
export async function readAnswerStream(body: ReadableStream<Uint8Array>, onStep: (step: AssistantStep) => void): Promise<AssistantAnswer> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const events = new ServerEventReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      const found = done ? events.push(decoder.decode()).concat(events.end()) : events.push(decoder.decode(value, { stream: true }));
      for (const event of found) {
        const answer = handle(event, onStep);
        if (answer) {
          return answer;
        }
      }
      if (done) {
        throw new HttpErrorResponse({ status: 0, statusText: 'the answer stopped before its end' });
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function handle(event: ServerEvent, onStep: (step: AssistantStep) => void): AssistantAnswer | null {
  const data = JSON.parse(event.data);
  switch (event.name) {
    case 'phase':
      onStep({ phase: data.phase });
      return null;
    case 'progress':
      onStep({ tokens: data.tokens });
      return null;
    case 'answer':
      return data as AssistantAnswer;
    case 'error':
      throw new HttpErrorResponse({ status: STATUS_OF[data.error] ?? 500, error: data });
    default:
      return null;
  }
}

/** What follows the verb of the waiting line: the seconds elapsed, and the tokens written once there are some. */
export function waitCounts(elapsedMs: number, tokens: number | null, language: string): { seconds: string; tokens: string | null } {
  const seconds = new Intl.NumberFormat(language).format(Math.max(0, Math.floor(elapsedMs / 1000)));
  return { seconds, tokens: tokens !== null && tokens > 0 ? formatTokens(tokens, language) : null };
}
