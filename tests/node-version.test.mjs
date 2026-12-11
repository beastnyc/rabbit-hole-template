// The template must not promise a Node version its build tool refuses.
// Vite (and @vitejs/plugin-react) declare their own engines range; package.json
// and the README's Quick Start have to say the same thing, or a new user on an
// older Node gets a confusing build failure on their first `npm run build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const readme = read('README.md');

// What the installed build tooling actually needs (falls back to the range
// Vite 8 publishes, so the test still runs before `npm install`).
const VITE_RANGE = '^20.19.0 || >=22.12.0';
const vitePkg = new URL('../node_modules/vite/package.json', import.meta.url);
const viteNeeds = existsSync(vitePkg) ? JSON.parse(readFileSync(vitePkg, 'utf8')).engines.node : VITE_RANGE;

test('package.json engines matches what Vite requires', () => {
  assert.equal(pkg.engines.node, viteNeeds);
});

test('README Quick Start names the Node version before the install step', () => {
  const quick = readme.indexOf('## Quick Start');
  const install = readme.indexOf('npm install', quick);
  const note = readme.slice(quick, install);
  assert.match(note, /Node\.js 20\.19\+? or 22\.12\+?/);
});
