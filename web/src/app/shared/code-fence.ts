import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import ocaml from 'highlight.js/lib/languages/ocaml';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('ocaml', ocaml);
hljs.registerLanguage('python', python);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('yaml', yaml);

/** A role of a code block: its name, and the identifiers that play it. */
export interface CodeRole {
  name: string;
  identifiers: string[];
}

/** The colours of the roles: a block gives its roles a colour each, in order. */
export const ROLE_COLOURS = 6;

/**
 * What the info string of a fence asks for: ```` ```java {numbers} ````, ```` ```java {3,5-6} ````,
 * ```` ```java {roles="Contexte=Porte; État=Etat, Ouverte"} ````.
 */
export interface FenceInfo {
  /** The language, in lower case; empty when none is given. */
  language: string;
  /** Numbered lines: asked with `numbers`, or by marking lines, since a marked line is pointed at by its number. */
  numbered: boolean;
  /** The lines to mark, counted from 1. */
  marked: Set<number>;
  /** The roles of its identifiers, each with a colour of its own; none when it gives no `roles`. */
  roles: CodeRole[];
}

const INFO = /^([^\s{]*)\s*(?:\{([^}]*)\})?/;
const ROLES = /(^|[\s,])roles\s*=\s*(?:"([^"]*)"|'([^']*)')/;
const IDENTIFIER = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;

export function parseFenceInfo(info: string): FenceInfo {
  const match = INFO.exec(info.trim());
  const language = (match?.[1] ?? '').toLowerCase();
  const braces = match?.[2] ?? '';
  const quoted = ROLES.exec(braces);
  const roles = quoted ? parseRoles(quoted[2] ?? quoted[3] ?? '') : [];
  const options = (quoted ? braces.replace(quoted[0], quoted[1]) : braces).split(/[\s,]+/).filter((option) => option !== '');
  const marked = new Set<number>();
  for (const option of options) {
    const range = /^(\d+)(?:-(\d+))?$/.exec(option);
    if (range) {
      const from = Number(range[1]);
      const to = Number(range[2] ?? range[1]);
      for (let line = from; line <= to && line - from < 1000; line++) {
        marked.add(line);
      }
    }
  }
  return { language, numbered: options.includes('numbers') || marked.size > 0, marked, roles };
}

/**
 * The roles of `Contexte=Porte; État=Etat; État concret=Ouverte, Fermee`: groups separated by `;`,
 * a name then its identifiers. What cannot be read is left out (the validator says so), and an
 * identifier keeps its first role. Past the colours there are, roles are left out too.
 */
export function parseRoles(value: string): CodeRole[] {
  const roles: CodeRole[] = [];
  const seen = new Set<string>();
  for (const group of value.split(';')) {
    const equals = group.indexOf('=');
    const name = group.slice(0, equals).trim();
    if (equals < 0 || name === '') {
      continue;
    }
    const identifiers = group.slice(equals + 1).split(',').map((word) => word.trim())
      .filter((word) => IDENTIFIER.test(word) && !seen.has(word));
    identifiers.forEach((word) => seen.add(word));
    if (identifiers.length > 0 && roles.length < ROLE_COLOURS) {
      roles.push({ name, identifiers });
    }
  }
  return roles;
}

/** Spans whose text is not code that a role names: a string, a comment. */
const NOT_NAMES = /hljs-(string|comment|quote|doctag|regexp|char)/;
const WORD_OR_ENTITY = /&#?\w+;|[\p{L}\p{N}_$]+/gu;

/**
 * Colours, in highlighted HTML, every whole word a role lists, with the class `role role-N` (N
 * from 1): class names, variables and methods alike, but not inside a string or a comment.
 */
export function colourRoles(html: string, roles: CodeRole[]): string {
  const roleOf = new Map<string, number>();
  roles.forEach((role, index) => role.identifiers.forEach((identifier) => roleOf.set(identifier, index + 1)));
  if (roleOf.size === 0) {
    return html;
  }
  const open: boolean[] = [];
  return html.replace(/<span([^>]*)>|<\/span>|[^<]+/g, (piece, attributes: string | undefined) => {
    if (attributes !== undefined) {
      open.push(NOT_NAMES.test(attributes));
      return piece;
    }
    if (piece === '</span>') {
      open.pop();
      return piece;
    }
    if (open.includes(true)) {
      return piece;
    }
    return piece.replace(WORD_OR_ENTITY, (word) => {
      const role = word.startsWith('&') ? undefined : roleOf.get(word);
      return role === undefined ? word : `<span class="role role-${role}">${word}</span>`;
    });
  });
}

/** The roles of a block, shown above it: each name in the colour of its role. */
function roleLegend(roles: CodeRole[], escape: (text: string) => string): string {
  const chips = roles.map((role, index) => `<span class="role-chip role-${index + 1}">${escape(role.name)}</span>`).join('');
  return `<div class="code-roles">${chips}</div>`;
}

/** The identifiers of the roles and their colour, `Porte:1 Etat:2`, for the :role of the text. */
function roleIndex(roles: CodeRole[]): string {
  return roles.flatMap((role, index) => role.identifiers.map((identifier) => `${identifier}:${index + 1}`)).join(' ');
}

/**
 * The colour of a :role of the text: that of the role listing its identifier in the nearest code
 * block before it, among {@code blocks} in the order of the page. Undefined when none lists it.
 */
export function roleColour(identifier: string, reference: Element, blocks: Element[]): number | undefined {
  const before = blocks.filter((block) => (block.compareDocumentPosition(reference) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  for (const block of before.reverse()) {
    for (const entry of (block.getAttribute('data-roles') ?? '').split(' ')) {
      const colon = entry.lastIndexOf(':');
      if (entry.slice(0, colon) === identifier) {
        return Number(entry.slice(colon + 1));
      }
    }
  }
  return undefined;
}

/** Gives each :role of {@code text} the colour of its role, from the code blocks of {@code scope} (the step). */
export function colourRoleReferences(text: Element, scope: Element): void {
  const blocks = Array.from(scope.querySelectorAll('.code-block[data-roles]'));
  for (const reference of Array.from(text.querySelectorAll<HTMLElement>('.role-ref'))) {
    const colour = roleColour(reference.dataset['role'] ?? '', reference, blocks);
    reference.classList.remove(...Array.from({ length: ROLE_COLOURS }, (_, index) => `role-${index + 1}`));
    if (colour !== undefined) {
      reference.classList.add(`role-${colour}`);
    }
  }
}

/** A language the code blocks colour; any other shows as plain text. */
export function knownLanguage(language: string): boolean {
  return language !== '' && hljs.getLanguage(language) !== undefined;
}

/**
 * Cuts highlighted HTML into its lines, closing at the end of a line the spans still open and
 * opening them again on the next, so that a comment over several lines keeps its colour.
 */
export function splitLines(html: string): string[] {
  const lines: string[] = [];
  const open: string[] = [];
  let current = '';
  for (const [piece] of html.matchAll(/<span[^>]*>|<\/span>|\n|[^<\n]+|</g)) {
    if (piece === '\n') {
      lines.push(current + '</span>'.repeat(open.length));
      current = open.join('');
    } else if (piece.startsWith('<span')) {
      open.push(piece);
      current += piece;
    } else if (piece === '</span>') {
      open.pop();
      current += piece;
    } else {
      current += piece;
    }
  }
  lines.push(current);
  return lines;
}

/** Stands for the gap N while the code is coloured: characters no language colours or cuts. */
const GAP_OPEN = '';
const GAP_CLOSE = '';

/**
 * A code block: coloured when its language is known, one span per line (numbered and marked as the
 * info string asks), the gaps of a fill exercise as fields when {@code gaps} is true.
 */
export function renderCodeFence(content: string, info: string, gaps: boolean, escape: (text: string) => string): string {
  const fence = parseFenceInfo(info);
  const source = (gaps ? content.replace(/\[\[(\d+)\]\]/g, (_, number: string) => `${GAP_OPEN}${number}${GAP_CLOSE}`) : content).replace(/\n$/, '');
  const coloured = knownLanguage(fence.language);
  const html = colourRoles(coloured ? hljs.highlight(source, { language: fence.language, ignoreIllegals: true }).value : escape(source), fence.roles);
  const lines = splitLines(html).map((line, index) => {
    // A language may colour the number of a gap: the span it puts around it goes with the gap.
    const withGaps = line.replace(new RegExp(`${GAP_OPEN}(?:<span[^>]*>)?(\\d+)(?:</span>)?${GAP_CLOSE}`, 'g'), (_, number: string) => `<span class="gap" data-gap="${Number(number)}"></span>`);
    return `<span class="line${fence.marked.has(index + 1) ? ' marked' : ''}">${withGaps === '' ? '​' : withGaps}</span>`;
  });
  const classes = ['code', fence.numbered ? 'numbered' : '', coloured ? 'hljs' : ''].filter((name) => name !== '').join(' ');
  const language = fence.language === '' ? '' : ` data-language="${escape(fence.language)}"`;
  const roles = fence.roles.length === 0 ? '' : ` data-roles="${escape(roleIndex(fence.roles))}"`;
  const legend = fence.roles.length === 0 ? '' : roleLegend(fence.roles, escape);
  return `${legend}<div class="code-block"${roles}><pre class="${classes}"${language}><code>${lines.join('')}</code></pre></div>\n`;
}

/** The text of a code block as written, line by line, without its numbers. */
export function codeText(block: Element): string {
  return Array.from(block.querySelectorAll('.line'), (line) => (line.textContent ?? '').replace(/​/g, '')).join('\n');
}
