import { Injectable } from '@angular/core';
import MarkdownItCallable, { type MarkdownIt, type RendererRule, type StateInline } from 'markdown-it';
import katexPlugin from '@vscode/markdown-it-katex';
import { iconSvg } from './icon.component';
import { renderCodeFence } from './code-fence';

/** What a piece of Markdown is rendered against: the folder its relative links and images start from. */
export interface MarkdownContext {
  /** The URL of the folder of the session file, ending with a slash. */
  base: string;
  /** The statement of a fill exercise: its [[N]] are gaps, in the text and in code. Elsewhere they stay as written. */
  gaps?: boolean;
}

/** A label may hold maths: a ] inside $…$ does not end it. */
const DIRECTIVE = /^:(term|pdf|link|mark|role)\[((?:\$[^$\n]*\$|[^\]$\n]|\$(?![^$\n]*\$))*)\](?:\{([^}\n]*)\})?/;
/** What a :mark says about its text: the pivot, what leaves or is struck out, what enters or is new, where to look. */
const MARKS = ['pivot', 'out', 'in', 'focus'];
const GAP = /^\[\[(\d+)\]\]/;
const ATTRIBUTE = /([#.]?)([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g;

/**
 * Renders the prose of a session: Markdown, maths ($…$ and $$…$$ with KaTeX), the inline
 * directives of the format (:term, :pdf, :link, :mark and :role), the gaps of a fill exercise ([[N]]), code
 * blocks coloured by their language, and Mermaid diagrams. Raw HTML in the source is shown as
 * text, never run.
 */
@Injectable({ providedIn: 'root' })
export class MarkdownRenderer {
  private readonly markdown = createMarkdown();

  render(source: string, context: MarkdownContext): string {
    return this.markdown.render(displayMathsOnItsLine(source), { ...context });
  }

  /** One line of Markdown, without a paragraph around it: a title, a goal, a choice of an MCQ. */
  renderInline(source: string): string {
    return this.markdown.renderInline(source, {});
  }

  /** The :pdf and :link of a piece of Markdown, in reading order, as the renderer reads them (not those in code). */
  references(source: string): InlineReference[] {
    return this.markdown.parse(source, {})
      .flatMap((token) => token.children ?? [])
      .filter((token) => token.type === 'boussole_directive')
      .map((token) => token.meta as unknown as DirectiveMeta)
      .filter((meta): meta is InlineReference => meta.name === 'pdf' || meta.name === 'link');
  }
}

/** A document or a web page cited inside a sentence. */
export interface InlineReference {
  name: 'pdf' | 'link';
  text: string;
  attributes: Record<string, string>;
}

function createMarkdown(): MarkdownIt {
  const markdown: MarkdownIt = new MarkdownItCallable({ html: false, linkify: true });
  const katex = (katexPlugin as unknown as { default?: typeof katexPlugin }).default ?? katexPlugin;
  markdown.use(katex as never, { throwOnError: false });
  markdown.inline.ruler.before('link', 'boussole_directive', directiveRule);
  markdown.inline.ruler.before('link', 'boussole_gap', gapRule);
  markdown.renderer.rules['boussole_directive'] = (tokens, index) => renderDirective(tokens[index].meta as unknown as DirectiveMeta, markdown);
  markdown.renderer.rules['boussole_gap'] = (tokens, index) => `<span class="gap" data-gap="${Number(tokens[index].meta?.['number'])}"></span>`;
  resolveRelativeUrls(markdown);
  renderFences(markdown);
  gapsInCode(markdown);
  return markdown;
}

/**
 * A gap may sit in inline code too, to complete a command: `ip [[1]] show`. Code is rendered as it
 * is written, so its gaps become fields after the code is escaped. Code blocks place their gaps
 * themselves ({@link renderCodeFence}).
 */
function gapsInCode(markdown: MarkdownIt): void {
  const rule = markdown.renderer.rules['code_inline']!;
  markdown.renderer.rules['code_inline'] = (tokens, index, options, env, self) =>
    !(env as MarkdownContext | undefined)?.gaps ? rule(tokens, index, options, env, self) : rule(tokens, index, options, env, self).replace(/\[\[(\d+)\]\]/g, (_, number: string) => `<span class="gap" data-gap="${Number(number)}"></span>`);
}

function directiveRule(state: StateInline, silent: boolean): boolean {
  if (state.src.charCodeAt(state.pos) !== 0x3a /* : */) {
    return false;
  }
  const match = DIRECTIVE.exec(state.src.slice(state.pos));
  if (!match) {
    return false;
  }
  if (!silent) {
    const token = state.push('boussole_directive', '', 0);
    token.meta = { name: match[1], text: match[2], attributes: attributes(match[3] ?? '') };
  }
  state.pos += match[0].length;
  return true;
}

function gapRule(state: StateInline, silent: boolean): boolean {
  if (state.src.charCodeAt(state.pos) !== 0x5b /* [ */ || !(state.env as Partial<MarkdownContext> | undefined)?.gaps) {
    return false;
  }
  const match = GAP.exec(state.src.slice(state.pos));
  if (!match) {
    return false;
  }
  if (!silent) {
    state.push('boussole_gap', '', 0).meta = { number: Number(match[1]) };
  }
  state.pos += match[0].length;
  return true;
}

function attributes(text: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of text.matchAll(ATTRIBUTE)) {
    const key = match[1] === '#' ? 'id' : match[2];
    found[key] = match[1] === '#' ? match[2] : (match[3] ?? match[4] ?? match[5] ?? '');
  }
  return found;
}

interface DirectiveMeta {
  name: string;
  text: string;
  attributes: Record<string, string>;
}

function renderDirective(meta: DirectiveMeta, markdown: MarkdownIt): string {
  const escape = markdown.utils.escapeHtml;
  const text = markdown.renderInline(meta.text);
  if (meta.name === 'term') {
    return `<span class="term" tabindex="0" data-term-id="${escape(meta.attributes['id'] ?? '')}" data-term-text="${escape(meta.text)}">${text}</span>`;
  }
  if (meta.name === 'role') {
    // Coloured once on the page, by the code block before it that lists it (colourRoleReferences).
    return `<span class="role-ref" data-role="${escape(meta.text.trim())}">${text}</span>`;
  }
  if (meta.name === 'mark') {
    const kind = MARKS.includes(meta.attributes['as'] ?? '') ? meta.attributes['as'] : 'focus';
    return `<mark class="mark mark-${kind}">${text}</mark>`;
  }
  if (meta.name === 'link') {
    return `<button type="button" class="pdf-link web-link" data-link-url="${escape(meta.attributes['url'] ?? '')}">${iconSvg('globe', 16)}<span class="pdf-label">${text}</span></button>`;
  }
  return `<button type="button" class="pdf-link" data-pdf-src="${escape(meta.attributes['src'] ?? '')}" data-pdf-page="${escape(meta.attributes['page'] ?? '')}">${iconSvg('document', 16)}<span class="pdf-label">${text}</span></button>`;
}

/** Images and links relative to the session file, such as ../assets/figure.svg, resolve against its folder. */
function resolveRelativeUrls(markdown: MarkdownIt): void {
  const image = markdown.renderer.rules['image']!;
  const relativeImage: RendererRule = (tokens, index, options, env, self) => {
    const token = tokens[index];
    token.attrSet('src', resolved(String(token.attrGet('src') ?? ''), env as MarkdownContext | undefined));
    token.attrSet('loading', 'lazy');
    return image(tokens, index, options, env, self);
  };
  const linkOpen: RendererRule = (tokens, index, options, env, self) => {
    const token = tokens[index];
    const href = String(token.attrGet('href') ?? '');
    if (/^[a-z]+:/i.test(href)) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener');
    } else if (!href.startsWith('#')) {
      token.attrSet('href', resolved(href, env as MarkdownContext | undefined));
    }
    return self.renderToken(tokens, index, options);
  };
  markdown.renderer.rules['image'] = relativeImage;
  markdown.renderer.rules['link_open'] = linkOpen;
}

function resolved(url: string, context: MarkdownContext | undefined): string {
  if (/^([a-z]+:|\/|#)/i.test(url) || !context?.base) {
    return url;
  }
  const absolute = new URL(url, new URL(context.base, location.origin));
  return absolute.pathname + absolute.search + absolute.hash;
}

/** A Mermaid diagram is left for Mermaid to draw; any other fence is a code block. */
function renderFences(markdown: MarkdownIt): void {
  const fence: RendererRule = (tokens, index, _options, env) => {
    const token = tokens[index];
    return token.info.trim() === 'mermaid'
      ? `<pre class="mermaid">${markdown.utils.escapeHtml(token.content)}</pre>`
      : renderCodeFence(token.content, token.info, !!(env as MarkdownContext | undefined)?.gaps, markdown.utils.escapeHtml);
  };
  markdown.renderer.rules['fence'] = fence;
}

/**
 * A short text where `*` and `_` are characters, not emphasis: the choices of a list and the
 * expected value of a gap, which often hold a Kleene star or a pointer (`a*b(a+b+c)*`) and never
 * italics. Maths between dollars and code between backticks are left as they are.
 */
export function literalStars(source: string): string {
  return source.replace(/(\$\$[^$]*\$\$|\$[^$]*\$|`[^`]*`)|([*_])/g, (whole, kept: string | undefined, star: string | undefined) =>
    kept !== undefined ? kept : `\\${star}`);
}

/**
 * A line that starts with a display formula and goes on with text (`$$x$$ et comme…`): KaTeX
 * would read everything to the end of the text as the formula and show it in red. The text
 * after the formula moves to the next line, where it reads as it was meant.
 */
export function displayMathsOnItsLine(source: string): string {
  let fenced = false;
  return source.split('\n').map((line) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return line;
    }
    const found = fenced ? null : /^(\s*)(\$\$[^$]+\$\$)[ \t]*(\S.*)$/.exec(line);
    return found ? `${found[1]}${found[2]}\n${found[1]}${found[3]}` : line;
  }).join('\n');
}
