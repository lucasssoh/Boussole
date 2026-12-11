/**
 * The maths of a model's answer, written the way models write it, turned into the maths of the
 * course format before it is rendered. A model of the Aside does not always follow the format:
 * it writes `\(…\)` and `\[…\]`, puts a formula in backticks, or glues a word to a closing
 * dollar. Sessions are checked by the validator and never pass through here.
 *
 * What changes, outside code fences only:
 * - `\(x\)` becomes `$x$`; `\[x\]` on one line, or `\[` and `\]` each alone on a line, become `$$`.
 * - Inline code that is clearly a formula becomes maths ({@link formulaOf} says when).
 * - In maths: `1..n` becomes `1, \dots, n`; in a table row, a `|` becomes `\vert` (and `\|`
 *   becomes `\Vert`), since a bare `|` would cut the cell.
 * - A closing dollar followed by a letter (`$n$ième`) gets an invisible space after it, so that it
 *   still closes the formula.
 * Applying it twice changes nothing more.
 */
export function looseMaths(source: string): string {
  let fenced = false;
  return source.split('\n').map((line) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return line;
    }
    if (fenced) {
      return line;
    }
    const alone = /^(\s*)\\([[\]])\s*$/.exec(line);
    if (alone) {
      return `${alone[1]}$$`;
    }
    return looseLine(line);
  }).join('\n');
}

/** Code spans, display and inline maths, and the LaTeX delimiters models use, in reading order. */
const SPAN = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|\$\$([^$]+)\$\$|\$([^$\n]+)\$|\\\((.+?)\\\)|\\\[(.+?)\\\]/g;

function looseLine(line: string): string {
  const tableRow = /^\s*\|/.test(line);
  const span = new RegExp(SPAN.source, 'g');
  let out = '';
  let last = 0;
  for (let match = span.exec(line); match !== null; match = span.exec(line)) {
    const at = match.index;
    const [whole, ticks, code, display, inline, paren, bracket] = match;
    if ((display !== undefined || inline !== undefined) && /[\p{L}\p{N}\\]/u.test(line[at - 1] ?? '')) {
      // Not an opening dollar: an escaped one, or a price (5$). Read on from the next character.
      span.lastIndex = at + 1;
      continue;
    }
    out += line.slice(last, at);
    last = at + whole.length;
    let maths = true;
    if (ticks !== undefined) {
      const formula = ticks.length === 1 ? formulaOf(code) : null;
      maths = formula !== null;
      out += formula === null ? whole : formula.dollars ? formula.text : `$${tidy(formula.text, tableRow)}$`;
    } else if (display !== undefined) {
      out += `$$${tidy(display, tableRow)}$$`;
    } else if (bracket !== undefined) {
      out += `$$${tidy(bracket.trim(), tableRow)}$$`;
    } else {
      out += `$${tidy(inline ?? paren!.trim(), tableRow)}$`;
    }
    // A letter right after the closing dollar would stop it from closing the formula.
    if (maths && /^\p{L}/u.test(line.slice(last))) {
      out += '​';
    }
  }
  return out + line.slice(last);
}

/** The maths inside dollars, made safe: ranges written with two dots, and bars inside a table cell. */
function tidy(maths: string, tableRow: boolean): string {
  let text = maths.replace(/([\p{L}\p{N})}])\s*\.\.\s*(?=[\p{L}\p{N}({\\])/gu, '$1, \\dots, ');
  if (tableRow) {
    text = text.replace(/\\\|/g, '\\Vert ').replace(/(?<!\\)\|/g, '\\vert ');
  }
  return text;
}

/** The functions a formula may name: they are written in upright letters. */
const FUNCTIONS: Record<string, string> = {
  max: '\\max', min: '\\min', log: '\\log', ln: '\\ln', exp: '\\exp', sin: '\\sin', cos: '\\cos', tan: '\\tan',
  gcd: '\\gcd', det: '\\det', lim: '\\lim', sup: '\\sup', inf: '\\inf', mod: '\\bmod',
  argmax: '\\operatorname{argmax}', argmin: '\\operatorname{argmin}',
};

/** What only code writes: comparisons and assignments of programs, increments, member access, arrows. */
const CODE_ONLY = /==|!=|&&|\|\||\+\+|--|[+\-*/%]=|\*\*|\/\/|::|->|=>|(?<!\.)\.(?=[A-Za-z_])/;
/** The characters of a formula; anything else (quotes, semicolons, braces, #, %, :) is code. */
const FORMULA_CHARACTERS = /^[\p{L}\p{N}\s+\-*/=<>^_()[\],.|!'≤≥≠∈∉⊂⊆∪∩→←⇒⇔∀∃∑∏∞·×−]+$/u;
/** Something a formula does: an operator, an index, a subscript, a bracket, a range. */
const FORMULA_SIGN = /[=<>≤≥≠+\-*/^_[(|∈∉⊂⊆∪∩→⇒⇔·×−]|\.\./;

/**
 * Inline code that is clearly maths, as maths; null when it may be code. Code that holds
 * maths between dollars (`$\hat 0$`) loses its backticks ({@code dollars}). Code with a LaTeX
 * command (`\hat 0`), and no quote nor semicolon, is maths as written. Otherwise the code is a
 * formula when all of these hold:
 * - it uses only letters, digits, spaces, operators, brackets, commas, dots, bars, primes and the
 *   usual signs of logic and sets (no quote, semicolon, brace, colon, #, %, $, backslash);
 * - nothing in it is only written in programs: `==`, `!=`, `&&`, `||`, `++`, `--`, `+=`, `**`,
 *   `//`, `::`, `->`, `=>`, a dot before a name (`a.b`);
 * - each name is one letter, possibly followed by digits (`K`, `x1`), a function of maths followed
 *   by a parenthesis (`max(`, `log(`), or a short subscript or exponent after `_` or `^` (`c_max`);
 *   so `dp[i]`, `len(s)` or `OPT(i)` stay code;
 * - a prime follows a letter, a digit or a parenthesis and comes before no letter (`f'(x)`, not `'a'`);
 * - it does something: an operator, an index, a subscript, a bracket or a range (`x` alone stays code).
 */
export function formulaOf(code: string): { text: string; dollars: boolean } | null {
  const content = code.trim();
  if (content === '') {
    return null;
  }
  if (content.includes('$')) {
    return /^\$[^$]+\$$|^\$\$[^$]+\$\$$/.test(content) ? { text: content, dollars: true } : null;
  }
  if (/\\[A-Za-z]{2,}/.test(content)) {
    return /["`;]/.test(content) ? null : { text: content, dollars: false };
  }
  if (!FORMULA_CHARACTERS.test(content) || CODE_ONLY.test(content) || !FORMULA_SIGN.test(content)) {
    return null;
  }
  if (/(^|[^\p{L}\p{N})'])'|'(?=\p{L})/u.test(content)) {
    return null;
  }
  for (const name of content.matchAll(/\p{L}[\p{L}\p{N}]*/gu)) {
    const word = name[0];
    const before = content[name.index - 1];
    const after = content.slice(name.index + word.length);
    const single = /^\p{L}\p{N}*$/u.test(word);
    const script = (before === '_' || before === '^') && word.length <= 3;
    const fn = word in FUNCTIONS && /^\s*\(/.test(after);
    if (!single && !script && !fn) {
      return null;
    }
  }
  return { text: latex(content), dollars: false };
}

/** A formula written as code, in LaTeX. */
function latex(formula: string): string {
  return formula
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ')
    .replace(/\*/g, '\\cdot ')
    .replace(/([_^])\(([^()]*)\)/g, '$1{$2}')
    .replace(/([_^])([\p{L}\p{N}]{2,})/gu, '$1{$2}')
    .replace(/(?<![\p{L}\\{])(argmax|argmin|max|min|log|ln|exp|sin|cos|tan|gcd|det|lim|sup|inf|mod)(?=\s*\()/gu, (word) => FUNCTIONS[word]);
}
