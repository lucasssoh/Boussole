import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { AssistantStep, ServerEventReader, readAnswerStream, waitCounts } from './assistant-stream';

/** A body that gives these pieces one read after the other, cut wherever the test cuts them. */
function body(...pieces: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      pieces.forEach((piece) => controller.enqueue(encoder.encode(piece)));
      controller.close();
    },
  });
}

const ANSWER = '{"blocks":[],"rawText":"Bonjour","practice":null,"usage":{"input":1,"output":2,"usedToday":3,"dailyLimit":4},"limitReached":false}';

describe('the reader of server-sent events', () => {
  it('reads events cut across pieces, lines included', () => {
    const reader = new ServerEventReader();
    expect(reader.push('event:pha')).toEqual([]);
    expect(reader.push('se\ndata:{"phase":')).toEqual([]);
    expect(reader.push('"reading"}\n')).toEqual([]);
    expect(reader.push('\nevent: progress\r\ndata: {"tokens":12}\r\n\r\n')).toEqual([
      { name: 'phase', data: '{"phase":"reading"}' },
      { name: 'progress', data: '{"tokens":12}' },
    ]);
  });

  it('joins the data lines of one event and leaves out comments', () => {
    const reader = new ServerEventReader();
    expect(reader.push(': keep-alive\n\ndata:first\ndata: second\n\n')).toEqual([{ name: 'message', data: 'first\nsecond' }]);
  });

  it('gives the last event when the stream ends without a blank line', () => {
    const reader = new ServerEventReader();
    expect(reader.push('event:answer\ndata:{}')).toEqual([]);
    expect(reader.end()).toEqual([{ name: 'answer', data: '{}' }]);
  });
});

describe('a streamed answer of the Aside', () => {
  it('tells each phase and token count, then gives the answer', async () => {
    const steps: AssistantStep[] = [];
    const answer = await readAnswerStream(
      body('event:phase\ndata:{"phase":"reading"}\n\nevent:phase\nda', 'ta:{"phase":"writing"}\n\nevent:progress\ndata:{"tokens":340}\n\n',
        `event:phase\ndata:{"phase":"checking"}\n\nevent:answer\ndata:${ANSWER.slice(0, 20)}`, `${ANSWER.slice(20)}\n\n`),
      (step) => steps.push(step));
    expect(steps).toEqual([{ phase: 'reading' }, { phase: 'writing' }, { tokens: 340 }, { phase: 'checking' }]);
    expect(answer.rawText).toBe('Bonjour');
    expect(answer.usage.usedToday).toBe(3);
  });

  it('throws an error event as the answer not streamed would fail', async () => {
    const failed = readAnswerStream(body('event:error\ndata:{"error":"provider","message":"HTTP 500: overloaded"}\n\n'), () => {});
    await expect(failed).rejects.toBeInstanceOf(HttpErrorResponse);
    await failed.catch((error: HttpErrorResponse) => {
      expect(error.status).toBe(502);
      expect(error.error).toEqual({ error: 'provider', message: 'HTTP 500: overloaded' });
    });
    const notConfigured = await readAnswerStream(body('event:error\ndata:{"error":"not_configured","message":"no model"}\n\n'), () => {})
      .catch((error: HttpErrorResponse) => error);
    expect((notConfigured as HttpErrorResponse).status).toBe(409);
  });

  it('fails when the stream ends before its answer', async () => {
    await expect(readAnswerStream(body('event:phase\ndata:{"phase":"writing"}\n\n'), () => {})).rejects.toBeInstanceOf(HttpErrorResponse);
  });
});

describe('the counts of the waiting line', () => {
  it('shows whole seconds, and the tokens once there are some, in the way of the language', () => {
    expect(waitCounts(12_900, null, 'en')).toEqual({ seconds: '12', tokens: null });
    expect(waitCounts(3_000, 0, 'en')).toEqual({ seconds: '3', tokens: null });
    expect(waitCounts(12_000, 1340, 'en')).toEqual({ seconds: '12', tokens: '1,340' });
    expect(waitCounts(12_000, 1340, 'fr').tokens?.replace(/\s/g, ' ')).toBe('1 340');
    expect(waitCounts(-50, null, 'en').seconds).toBe('0');
  });
});
