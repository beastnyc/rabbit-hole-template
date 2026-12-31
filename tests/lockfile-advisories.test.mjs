/**
 * Packages in package-lock.json must sit above the versions named in known
 * security advisories (2026-12-29 audit: vite 8.3.0 - 8.3.6, critical). People
 * who start from this template install from this lockfile, so a stale entry
 * hands every new project the vulnerable package. Checks nested copies too.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8')).packages;

const cmp = (a, b) => {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
};

// package: list of [major, first safe version in that major]
const floors = {
  'js-yaml': [[3, '3.15.3'], [4, '4.3.3']],
  vite: [[8, '8.3.7']],
};

for (const [name, ranges] of Object.entries(floors)) {
  test(`${name} is locked at a patched version`, () => {
    const entries = Object.entries(lock).filter(([k]) => k === `node_modules/${name}` || k.endsWith(`/node_modules/${name}`));
    assert.ok(entries.length > 0, `${name} not found in package-lock.json`);
    for (const [k, v] of entries) {
      const floor = ranges.find(([major]) => Number(v.version.split('.')[0]) === major);
      if (floor) assert.ok(cmp(v.version, floor[1]) >= 0, `${k} is ${v.version}, needs >= ${floor[1]}`);
    }
  });
}

test('lockfile keeps the Linux build binaries Vercel needs', () => {
  for (const k of ['node_modules/@rolldown/binding-linux-x64-gnu', 'node_modules/lightningcss-linux-x64-gnu']) assert.ok(lock[k], `${k} missing`);
});
