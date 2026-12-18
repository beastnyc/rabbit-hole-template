import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The "Linked from" list stacks its links 6px apart, ~19px tall each on a
// phone. The phone layout spaces the rows and pads each link vertically
// (inline, so the underline and text stay put) to give a ~44px tap area
// that never overlaps the next row, with the same tint focus as body links.
const css = readFileSync(new URL('../theme/note.css', import.meta.url), 'utf8');
const start = css.indexOf('@media (max-width: 900px)');
const block = css.slice(start, css.indexOf('@media (prefers-reduced-motion', start));

test('phone layout spaces the Linked from rows', () => {
  const m = block.match(/\.note-body \.note-backlinks li\s*\{([^}]*)\}/);
  assert.ok(m, 'phone rule for .note-body .note-backlinks li');
  assert.match(m[1], /margin:\s*0\s*;/);
  assert.match(m[1], /padding:\s*\d+px\s+0\s*;/);
});

test('phone layout pads Linked from links without changing display', () => {
  const m = block.match(/\.note-body \.note-backlinks a\s*\{([^}]*)\}/);
  assert.ok(m, 'phone rule for .note-body .note-backlinks a');
  assert.match(m[1], /padding:\s*(?:0?\.\d+|\d+(?:\.\d+)?)(?:rem|px)\s+0\s*;/);
  assert.doesNotMatch(m[1], /display\s*:/);
});

test('their keyboard focus is a tint, not an outline across rows', () => {
  const m = block.match(/\.note-body \.note-backlinks a:focus-visible\s*\{([^}]*)\}/);
  assert.ok(m, 'phone focus-visible rule for Linked from links');
  assert.match(m[1], /outline:\s*0/);
  assert.match(m[1], /background-clip:\s*content-box/);
});
