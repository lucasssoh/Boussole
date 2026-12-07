import { TestBed } from '@angular/core/testing';
import { displayMathsOnItsLine, MarkdownRenderer, literalStars } from './markdown-renderer';

describe('MarkdownRenderer', () => {
  const context = { base: '/api/subjects/oc/files/cursus/03-dualite/' };
  let renderer: MarkdownRenderer;

  beforeEach(() => (renderer = TestBed.inject(MarkdownRenderer)));

  it('renders maths with KaTeX', () => {
    expect(renderer.render('Soit $u = c^I$.', context)).toContain('class="katex"');
  });

  it('turns a :term into a span the lexicon fills', () => {
    const html = renderer.render(':term[dualité faible]{id=dualite-faible} borne', context);
    expect(html).toContain('class="term"');
    expect(html).toContain('data-term-id="dualite-faible"');
  });

  it('turns a :pdf into a button naming the file and the page', () => {
    const html = renderer.render('Voir :pdf[le transparent]{src=oc08.pdf page=4}.', context);
    expect(html).toContain('data-pdf-src="oc08.pdf"');
    expect(html).toContain('data-pdf-page="4"');
  });

  it('colours a :mark by what it marks, maths included', () => {
    const html = renderer.render('| $T^1$ |\n|---|\n| :mark[$\\tfrac12$]{as=pivot} |\n\nLa colonne :mark[$T^y$]{as=out} part.', context);
    expect(html).toContain('<mark class="mark mark-pivot"><span class="katex">');
    expect(html).toContain('<mark class="mark mark-out">');
  });

  it('keeps a ] inside the maths of a label', () => {
    const html = renderer.render('Voir :pdf[le cas $[0, 1]$]{src=oc08.pdf page=4}.', context);
    expect(html).toContain('data-pdf-src="oc08.pdf"');
    expect(html).toMatch(/<span class="pdf-label">le cas <span class="katex">/);
  });

  it('marks the gaps of a fill exercise', () => {
    expect(renderer.render('La contrainte [[1]] est lâche.', { ...context, gaps: true })).toContain('<span class="gap" data-gap="1"></span>');
  });

  it('marks the gaps written in code, inline or in a block', () => {
    const html = renderer.render('Complète `for i in [[1]](10):`\n\n```python\nprint([[2]])\n```', { ...context, gaps: true });

    expect(html).toContain('<code>for i in <span class="gap" data-gap="1"></span>(10):</code>');
    expect(html).toContain('<span class="hljs-built_in">print</span>(<span class="gap" data-gap="2"></span>)');
  });

  it('leaves [[N]] as written outside a fill exercise, to show the syntax', () => {
    expect(renderer.render('Un trou s’écrit `[[1]]`, ou [[1]].', context)).toContain('<code>[[1]]</code>, ou [[1]].');
  });

  it('resolves an image against the folder of the session file', () => {
    expect(renderer.render('![figure](../assets/coupe.svg)', context)).toContain('src="/api/subjects/oc/files/cursus/assets/coupe.svg"');
  });

  it('shows raw HTML as text', () => {
    expect(renderer.render('<script>alert(1)</script>', context)).not.toContain('<script>');
  });

  it('keeps a Mermaid diagram for Mermaid to draw', () => {
    expect(renderer.render('```mermaid\ngraph TD; A-->B\n```', context)).toContain('<pre class="mermaid">');
  });

  it('renders Markdown tables', () => {
    const html = renderer.render('| Ville | Coût |\n| --- | ---: |\n| Paris | $42$ |', context);

    expect(html).toContain('<table>');
    expect(html).toContain('<th>Ville</th>');
    expect(html).toContain('<td>Paris</td>');
    expect(html).toContain('class="katex"');
  });
});

describe('literalStars', () => {
  it('keeps stars and underscores as characters', () => {
    expect(literalStars('a*b(a+b+c)*')).toBe('a\\*b(a+b+c)\\*');
    expect(literalStars('x_1')).toBe('x\\_1');
  });

  it('leaves maths and code as they are', () => {
    expect(literalStars('$a^*b$ or `p*q` or a*')).toBe('$a^*b$ or `p*q` or a\\*');
  });

  it('renders a display formula followed by text on the same line, and the text after it', () => {
    const html = new MarkdownRenderer().render('Du coup :\n\n$$C \\le \\frac{L}{m}$$ et comme $p \\le 1$, fin.', {} as never);
    expect(html).not.toContain('katex-error');
    expect(html).toContain('et comme');
  });

  it('leaves a code fence as written', () => {
    expect(displayMathsOnItsLine('```\n$$a$$ b\n```')).toBe('```\n$$a$$ b\n```');
  });
});
