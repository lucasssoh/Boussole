import { codeText, colourRoleReferences, colourRoles, parseFenceInfo, parseRoles, renderCodeFence, splitLines } from './code-fence';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

describe('parseFenceInfo', () => {
  it('reads the language, the numbers and the marked lines', () => {
    expect(parseFenceInfo('java')).toEqual({ language: 'java', numbered: false, marked: new Set(), roles: [] });
    expect(parseFenceInfo('Java {numbers}')).toEqual({ language: 'java', numbered: true, marked: new Set(), roles: [] });
    expect(parseFenceInfo('python {3,5-6}')).toEqual({ language: 'python', numbered: true, marked: new Set([3, 5, 6]), roles: [] });
    expect(parseFenceInfo('{2}')).toEqual({ language: '', numbered: true, marked: new Set([2]), roles: [] });
    expect(parseFenceInfo('')).toEqual({ language: '', numbered: false, marked: new Set(), roles: [] });
  });
});

describe('roles', () => {
  it('reads a quoted value beside the numbers and the marked lines', () => {
    const info = parseFenceInfo('java {numbers 2 roles="Contexte=Porte; État=Etat; État concret=Ouverte, Fermee"}');

    expect(info.numbered).toBe(true);
    expect(info.marked).toEqual(new Set([2]));
    expect(info.roles).toEqual([
      { name: 'Contexte', identifiers: ['Porte'] },
      { name: 'État', identifiers: ['Etat'] },
      { name: 'État concret', identifiers: ['Ouverte', 'Fermee'] },
    ]);
    expect(parseFenceInfo("java {roles='A=x' 3}").roles).toEqual([{ name: 'A', identifiers: ['x'] }]);
    expect(parseFenceInfo("java {roles='A=x' 3}").marked).toEqual(new Set([3]));
  });

  it('leaves out what cannot be read, and the roles past the six colours', () => {
    expect(parseRoles('Contexte; =Porte; A=x(), y; B=y, z; ')).toEqual([{ name: 'A', identifiers: ['y'] }, { name: 'B', identifiers: ['z'] }]);
    expect(parseRoles('A=a; B=b; C=c; D=d; E=e; F=f; G=g')).toHaveLength(6);
  });

  it('colours whole words, not inside strings, comments or other words', () => {
    const html = colourRoles('Etat etat = <span class="hljs-title class_">Etat</span>; EtatBis; <span class="hljs-string">&quot;Etat&quot;</span> <span class="hljs-comment">// Etat</span>',
      [{ name: 'État', identifiers: ['Etat', 'quot'] }]);

    expect(html).toBe('<span class="role role-1">Etat</span> etat = <span class="hljs-title class_"><span class="role role-1">Etat</span></span>; EtatBis; '
      + '<span class="hljs-string">&quot;Etat&quot;</span> <span class="hljs-comment">// Etat</span>');
  });

  it('shows the roles above the code, and colours them in it', () => {
    const html = renderCodeFence('class Porte {\n  Etat etat;\n}\n', 'java {roles="Contexte=Porte; État=Etat"}', false, escape);

    expect(html).toContain('<div class="code-roles"><span class="role-chip role-1">Contexte</span><span class="role-chip role-2">État</span></div>');
    expect(html).toContain('<div class="code-block" data-roles="Porte:1 Etat:2">');
    expect(html).toContain('<span class="role role-1">Porte</span>');
    expect(html).toContain('<span class="role role-2">Etat</span> etat;');
  });

  it('gives a :role of the text the colour of the nearest block before it that lists it', () => {
    const step = document.createElement('div');
    step.innerHTML = renderCodeFence('A B\n', 'java {roles="Un=A; Deux=B"}', false, escape)
      + '<p><span class="role-ref" data-role="B">B</span></p>'
      + renderCodeFence('B\n', 'java {roles="Seul=B"}', false, escape)
      + '<p><span class="role-ref" data-role="B">B</span> <span class="role-ref" data-role="A">A</span> <span class="role-ref" data-role="C">C</span></p>';

    colourRoleReferences(step, step);

    expect(Array.from(step.querySelectorAll('.role-ref'), (reference) => reference.className)).toEqual(
      ['role-ref role-2', 'role-ref role-1', 'role-ref role-1', 'role-ref']);
  });
});

describe('splitLines', () => {
  it('closes and reopens a span that runs over several lines', () => {
    expect(splitLines('a<span class="c">/* un\ndeux */</span>b')).toEqual(['a<span class="c">/* un</span>', '<span class="c">deux */</span>b']);
  });
});

describe('renderCodeFence', () => {
  it('colours a known language, one span per line, the marked line marked', () => {
    const html = renderCodeFence('int x = 1;\nreturn x;\n', 'java {2}', false, escape);

    expect(html).toContain('<pre class="code numbered hljs" data-language="java">');
    expect(html).toContain('<span class="hljs-type">int</span>');
    expect(html.match(/class="line/g)).toHaveLength(2);
    expect(html).toContain('<span class="line marked"><span class="hljs-keyword">return</span> x;</span>');
  });

  it('shows an unknown language as plain text, escaped', () => {
    const html = renderCodeFence('a < b\n', 'opl', false, escape);

    expect(html).toContain('<pre class="code" data-language="opl"><code><span class="line">a &lt; b</span></code></pre>');
  });

  it('keeps the gaps of a fill exercise inside coloured code', () => {
    const html = renderCodeFence('String s = "[[1]]";\nint n = [[2]];\n', 'java', true, escape);

    expect(html).toContain('<span class="gap" data-gap="1"></span>');
    expect(html).toContain('<span class="gap" data-gap="2"></span>');
    expect(html).not.toContain('[[');
  });

  it('copies the code as written, without numbers', () => {
    const block = document.createElement('div');
    block.innerHTML = renderCodeFence('a = 1\n\nb = 2\n', 'python {numbers}', false, escape);

    expect(codeText(block)).toBe('a = 1\n\nb = 2');
  });
});
