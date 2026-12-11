import { formulaOf, looseMaths } from './loose-maths';
import { MarkdownRenderer } from './markdown-renderer';

/** The forms models of the Aside really write, and what they become. */
describe('looseMaths', () => {
  const render = (source: string) => new MarkdownRenderer().render(looseMaths(source), { base: '/' });
  const katex = (html: string) => (html.match(/class="katex"/g) ?? []).length;

  it('turns a formula in backticks into maths, its functions upright', () => {
    expect(looseMaths('Le sous-problème `K[i][c] = max( K[i-1][c] , v_i + K[i-1][c - w_i] )` dit'))
      .toBe('Le sous-problème $K[i][c] = \\max( K[i-1][c] , v_i + K[i-1][c - w_i] )$ dit');
    expect(looseMaths('chaque état `(i, c)` est')).toBe('chaque état $(i, c)$ est');
    const html = render('`K[i][c] = max( K[i-1][c] , v_i + K[i-1][c - w_i] )`');
    expect(html).not.toContain('<code>');
    expect(katex(html)).toBe(1);
  });

  it('reads \\( \\) and \\[ \\] as maths', () => {
    expect(looseMaths('on a \\( x^2 \\) ici')).toBe('on a $x^2$ ici');
    expect(looseMaths('\\[ K[i][c] = 0 \\]')).toBe('$$K[i][c] = 0$$');
    expect(looseMaths('Donc :\n\\[\nx = 1\n\\]\nfin')).toBe('Donc :\n$$\nx = 1\n$$\nfin');
    expect(render('Donc :\n\n\\[\nx = 1\n\\]\n\nfin')).toContain('katex-display');
  });

  it('keeps a dollar followed by a letter closing its formula', () => {
    expect(katex(render('le $n$ième objet'))).toBe(1);
    expect(katex(render('les $a_i*b_i*c$ et $x$s'))).toBe(2);
  });

  it('writes a range with two dots as a range', () => {
    expect(looseMaths('les objets `1..i-1`')).toBe('les objets $1, \\dots, i-1$');
    expect(looseMaths('$\\{1..n\\}$')).toBe('$\\{1, \\dots, n\\}$');
  });

  it('keeps the bars of maths inside the cell of a table', () => {
    const html = render('| a | $|x|$ |\n|---|---|\n| b | $P(A|B)$ et $\\|u\\|$ |');
    expect(html).toContain('<table>');
    expect(katex(html)).toBe(3);
  });

  it('takes the backticks off maths written between dollars in code', () => {
    expect(looseMaths('la tête `$\\hat 0$` lit')).toBe('la tête $\\hat 0$ lit');
    expect(looseMaths('la tête `\\hat{0}\\,1` lit')).toBe('la tête $\\hat{0}\\,1$ lit');
  });

  it('protects subscripts from emphasis once the formula is maths', () => {
    expect(render('`v_i * x_i * w_i`')).not.toContain('<em>');
  });

  it('leaves code fences, double backticks and real code alone', () => {
    const fence = '```python\nK[i][c] = max(K[i-1][c], 0)\n```';
    expect(looseMaths(fence)).toBe(fence);
    expect(looseMaths('``a = b``')).toBe('``a = b``');
    for (const code of ['dp[i][c]', 'len(s) - 1', 'x == y', 'i++', 'a.b + 1', 'print(x)', 'x = "a"', 'OPT(i)', 'x', 'p->x', 'max_weight = 3', 'k += 1', "f('a')", 'a: int']) {
      expect(formulaOf(code), code).toBeNull();
    }
  });

  it('accepts the usual shapes of a formula', () => {
    expect(formulaOf('w_i <= c')?.text).toBe('w_i \\le  c');
    expect(formulaOf("f'(x) = 2x")?.text).toBe("f'(x) = 2x");
    expect(formulaOf('x_(i-1) + c_max')?.text).toBe('x_{i-1} + c_{max}');
    expect(formulaOf('2^n')?.text).toBe('2^n');
  });

  it('leaves prices and escaped dollars alone', () => {
    expect(looseMaths('coûte 5$ ou 6$')).toBe('coûte 5$ ou 6$');
    expect(looseMaths('un \\$ seul')).toBe('un \\$ seul');
  });

  it('changes nothing more the second time', () => {
    const source = 'le $n$ième, `K[i][c] = max(a, b)` et \\(x\\), | $|x|$ |';
    expect(looseMaths(looseMaths(source))).toBe(looseMaths(source));
  });
});
