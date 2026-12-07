import { beforeEach, describe, expect, it } from 'vitest';
import { Conversation, PAST_LIMIT, archive, firstQuestion, isLive, openConversations, parseCommand, readStored, setLive, suggestCommands, writeStored } from './assistant-history';

function conversation(id: string, question = `q${id}`): Conversation {
  return { id, startedAt: '2026-12-07T10:00:00.000Z', turns: [{ role: 'learner', text: question }, { role: 'assistant', text: 'raw', blocks: [], practice: null }] };
}

const empty = (): Conversation => ({ id: 'fresh', startedAt: '2026-12-07T11:00:00.000Z', turns: [] });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('what is kept for a session', () => {
  it('comes back as it was written, hidden turns and practice questions included', () => {
    const practice = { question: { statement: 's', choices: ['a', 'b'], correct: [0], explanation: 'e' }, picked: [1], checked: true, closed: false };
    const current: Conversation = {
      id: 'c', startedAt: '2026-12-07T10:00:00.000Z',
      turns: [{ role: 'learner', text: '', hidden: true }, { role: 'assistant', text: 'raw', blocks: [], practice }],
    };
    writeStored('s', 'x', { current, past: [conversation('p')] });
    expect(readStored('s', 'x')).toEqual({ current, past: [conversation('p')] });
  });

  it('is empty when nothing is kept, or when it cannot be read', () => {
    expect(readStored('s', 'x')).toEqual({ current: null, past: [] });
    for (const bad of ['not json', '42', '{"current":{"id":1},"past":"no"}', '{"current":{"id":"a","startedAt":"d","turns":[{"role":"robot"}]}}']) {
      localStorage.setItem('boussole.aside.s.x', bad);
      expect(readStored('s', 'x')).toEqual({ current: null, past: [] });
    }
  });

  it('keeps the readable past conversations and drops the others', () => {
    localStorage.setItem('boussole.aside.s.x', JSON.stringify({ current: null, past: [conversation('a'), { id: 3 }] }));
    expect(readStored('s', 'x').past.map((found) => found.id)).toEqual(['a']);
  });
});

describe('a reload and a return', () => {
  it('a reload finds the conversation as it was', () => {
    setLive('s', 'x', true);
    expect(isLive('s', 'x')).toBe(true);
    const opened = openConversations({ current: conversation('a'), past: [conversation('p')] }, isLive('s', 'x'));
    expect(opened.current.id).toBe('a');
    expect(opened.past.map((found) => found.id)).toEqual(['p']);
  });

  it('a return archives the conversation and starts a new one', () => {
    expect(isLive('s', 'x')).toBe(false);
    const opened = openConversations({ current: conversation('a'), past: [conversation('p')] }, false, empty);
    expect(opened.current.id).toBe('fresh');
    expect(opened.past.map((found) => found.id)).toEqual(['a', 'p']);
  });

  it('a return with an empty conversation archives nothing', () => {
    expect(openConversations({ current: empty(), past: [] }, false, empty).past).toEqual([]);
  });

  it('leaving the session removes the marker', () => {
    setLive('s', 'x', true);
    setLive('s', 'x', false);
    expect(isLive('s', 'x')).toBe(false);
  });
});

describe('the past conversations', () => {
  it('keep ten, the oldest dropped, the newest first', () => {
    let past: Conversation[] = [];
    for (let n = 0; n < PAST_LIMIT + 3; n++) {
      past = archive(past, conversation(`c${n}`));
    }
    expect(past).toHaveLength(PAST_LIMIT);
    expect(past[0].id).toBe('c12');
    expect(past.at(-1)?.id).toBe('c3');
  });

  it('name a conversation by its first question, on one line', () => {
    expect(firstQuestion(conversation('a', 'why\n  this?'))).toBe('why this?');
  });
});

describe('the commands', () => {
  it('are told from questions', () => {
    expect(parseCommand('/clear')).toEqual({ kind: 'command', name: 'clear' });
    expect(parseCommand('  /Resume now')).toEqual({ kind: 'command', name: 'resume' });
    expect(parseCommand('/nope')).toEqual({ kind: 'unknown', typed: 'nope' });
    expect(parseCommand('why / this?')).toBeNull();
    expect(parseCommand('/ alone')).toEqual({ kind: 'unknown', typed: '' });
  });

  it('are suggested from what follows the slash', () => {
    expect(suggestCommands('/')).toEqual(['clear', 'resume', 'help']);
    expect(suggestCommands('/c')).toEqual(['clear']);
    expect(suggestCommands('/RE')).toEqual(['resume']);
    expect(suggestCommands('/x')).toEqual([]);
    expect(suggestCommands('/clear now')).toEqual([]);
    expect(suggestCommands('hello /c')).toEqual([]);
  });
});
