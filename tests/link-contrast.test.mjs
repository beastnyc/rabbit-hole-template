import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Link and active-chip text must stay readable: WCAG AA asks for 4.5:1 on
// normal-size text. The orange accent (#ff6b35) is only 2.84:1 on white, so
// text uses --accent-text; the bright accent stays for borders and bars.
const repo = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(join(repo, 'theme', 'note.css'), 'utf8');
const notFound = readFileSync(join(repo, '404.html'), 'utf8');

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const block = (src, selector) => {
  const i = src.indexOf(selector + ' {');
  assert.ok(i >= 0, `missing rule ${selector}`);
  return src.slice(i, src.indexOf('}', i));
};
const vars = (body) => Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const light = vars(block(css, ':root'));
const dark = { ...light, ...vars(block(css, '[data-theme="dark"]')) };

const colorOf = (selector, theme) => {
  const m = block(css, selector).match(/(?:^|[\s;{])color:\s*([^;]+);/);
  assert.ok(m, `${selector} sets no color`);
  const v = m[1].trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  return ref ? theme[ref[1]] : v;
};

// Light text sits on panels from white down to --bg-secondary (#e9ecef);
// dark text on the panel colour (#1e232a).
const textRules = ['.note-content a', '.note-content a:hover', '.note-link', '.trail-chip.active'];

for (const sel of textRules) {
  test(`${sel} text is 4.5:1 or better in the light theme`, () => {
    const c = colorOf(sel, light);
    for (const bg of ['#ffffff', '#f8f9fa', '#e9ecef']) {
      assert.ok(ratio(c, bg) >= 4.5, `${sel} ${c} on ${bg} = ${ratio(c, bg).toFixed(2)}:1`);
    }
  });
  test(`${sel} text is 4.5:1 or better in the dark theme`, () => {
    const c = colorOf(sel, dark);
    assert.ok(ratio(c, '#1e232a') >= 4.5, `${sel} ${c} on #1e232a = ${ratio(c, '#1e232a').toFixed(2)}:1`);
  });
}

test('404 page heading and link are 4.5:1 or better on its light background', () => {
  const v = vars(block(notFound, ':root'));
  const c = v['--accent-text'];
  assert.ok(c, '404.html has no --accent-text');
  assert.ok(ratio(c, v['--bg-primary']) >= 4.5, `${c} on ${v['--bg-primary']} = ${ratio(c, v['--bg-primary']).toFixed(2)}:1`);
  assert.doesNotMatch(notFound, /\n\s*color: var\(--accent-primary\);/, '404 text still uses the bright accent');
});

test('the bright accent is still the theme colour for borders and bars', () => {
  assert.equal(light['--accent-primary'], '#ff6b35');
  assert.match(css, /border-left: 3px solid var\(--accent-primary\)/);
});
