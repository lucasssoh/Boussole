import { Turn } from './assistant';
import { storedText, storeValue } from './local-preferences';

/** How many past conversations are kept for each session. */
export const PAST_LIMIT = 10;

/** A conversation of the Aside about one session. */
export interface Conversation {
  id: string;
  /** ISO date and time of its first message. */
  startedAt: string;
  turns: Turn[];
}

/** What is kept in this browser for a session: the conversation on, and the earlier ones, most recent first. */
export interface StoredConversations {
  current: Conversation | null;
  past: Conversation[];
}

export function newConversation(now: Date = new Date()): Conversation {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${now.getTime()}-${Math.random()}`;
  return { id, startedAt: now.toISOString(), turns: [] };
}

function storageKey(subject: string, session: string): string {
  return `aside.${subject}.${session}`;
}

function markerKey(subject: string, session: string): string {
  return `boussole.aside.live.${subject}.${session}`;
}

/** Whether the session is already open in this tab: true after a reload, false after a return. */
export function isLive(subject: string, session: string): boolean {
  try {
    return sessionStorage.getItem(markerKey(subject, session)) !== null;
  } catch {
    return false;
  }
}

export function setLive(subject: string, session: string, live: boolean): void {
  try {
    if (live) {
      sessionStorage.setItem(markerKey(subject, session), '1');
    } else {
      sessionStorage.removeItem(markerKey(subject, session));
    }
  } catch {
    // Without session storage, every return looks like a new visit.
  }
}

function isTurn(value: unknown): value is Turn {
  const turn = value as Partial<Turn> | null;
  if (typeof turn !== 'object' || turn === null || typeof turn.text !== 'string') {
    return false;
  }
  return turn.role === 'learner' || (turn.role === 'assistant' && Array.isArray((turn as { blocks?: unknown }).blocks));
}

function toConversation(value: unknown): Conversation | null {
  const found = value as Partial<Conversation> | null;
  if (typeof found !== 'object' || found === null || typeof found.id !== 'string' || typeof found.startedAt !== 'string' || !Array.isArray(found.turns)) {
    return null;
  }
  if (!found.turns.every(isTurn)) {
    return null;
  }
  const turns = found.turns.map((turn) => (turn.role === 'assistant' ? { ...turn, practice: turn.practice ?? null } : turn));
  return { id: found.id, startedAt: found.startedAt, turns };
}

/** Reads what is kept for a session; unreadable or old data counts as nothing. */
export function readStored(subject: string, session: string): StoredConversations {
  try {
    const parsed = JSON.parse(storedText(storageKey(subject, session)) || 'null') as { current?: unknown; past?: unknown } | null;
    const past = Array.isArray(parsed?.past) ? parsed.past.map(toConversation).filter((found) => found !== null) : [];
    return { current: toConversation(parsed?.current), past: past.slice(0, PAST_LIMIT) };
  } catch {
    return { current: null, past: [] };
  }
}

export function writeStored(subject: string, session: string, stored: StoredConversations): void {
  storeValue(storageKey(subject, session), JSON.stringify(stored));
}

/** A conversation with nothing in it is not worth keeping. */
export function isEmpty(conversation: Conversation | null): boolean {
  return conversation === null || conversation.turns.length === 0;
}

/** The past conversations with this one on top, at most {@link PAST_LIMIT}: the oldest go. An empty one is not kept. */
export function archive(past: readonly Conversation[], conversation: Conversation | null): Conversation[] {
  const others = past.filter((found) => found.id !== conversation?.id);
  return (isEmpty(conversation) ? others : [conversation!, ...others]).slice(0, PAST_LIMIT);
}

/**
 * What a session opening finds: after a reload ({@code live}) the conversation as it was; on a
 * return, the one kept moves to the past ones and a fresh one starts.
 */
export function openConversations(stored: StoredConversations, live: boolean, fresh: () => Conversation = newConversation): StoredConversations & { current: Conversation } {
  if (live && stored.current) {
    return { current: stored.current, past: stored.past };
  }
  return { current: fresh(), past: archive(stored.past, stored.current) };
}

/** The commands of the Aside field. */
export const COMMANDS = ['clear', 'resume', 'help'] as const;
export type CommandName = (typeof COMMANDS)[number];

/** What the field holds when it starts with a slash: a known command, or something that is not one. */
export type ParsedCommand = { kind: 'command'; name: CommandName } | { kind: 'unknown'; typed: string };

/** {@code null} when the text is a question for the model. Anything after the command's name is ignored. */
export function parseCommand(text: string): ParsedCommand | null {
  const match = /^\s*\/(\S*)/.exec(text);
  if (!match) {
    return null;
  }
  const typed = match[1].toLowerCase();
  const name = COMMANDS.find((command) => command === typed);
  return name ? { kind: 'command', name } : { kind: 'unknown', typed: match[1] };
}

/** The commands to suggest while the learner types the first word after a slash; none once a space follows. */
export function suggestCommands(draft: string): CommandName[] {
  const match = /^\/(\S*)$/.exec(draft);
  if (!match) {
    return [];
  }
  const typed = match[1].toLowerCase();
  return COMMANDS.filter((command) => command.startsWith(typed));
}

/** The first thing the learner asked, on one line, to tell a conversation from another. */
export function firstQuestion(conversation: Conversation): string {
  const turn = conversation.turns.find((found) => found.role === 'learner' && !found.hidden && found.text.trim() !== '');
  return (turn?.text ?? '').replace(/\s+/g, ' ').trim();
}
