import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Note links inside a sentence are ~19px tall on a phone, easy to miss with a
// thumb. The phone layout pads them vertically (inline, so no line moves) and
// swaps the focus outline for a tint, so the bigger box doesn't draw a ring
// across the lines above and below.
const css = readFileSync(new URL('../theme/note.css', import.meta.url), 'utf8');
const start = css.indexOf('@media (max-width: 900px)');
const block = css.slice(start, css.indexOf('@media (prefers-reduced-motion', start));

test('phone layout pads in-sentence note links vertically without changing display', () => {
  const m = block.match(/\.note-body p a,\s*\.note-body > :is\(ul, ol\) a\s*\{([^}]*)\}/);
  assert.ok(m, 'phone rule for .note-body p a and the note’s own lists (not the Linked from list)');
  assert.match(m[1], /padding:\s*(?:0?\.\d+|\d+(?:\.\d+)?)(?:rem|px)\s+0\s*;/);
  assert.doesNotMatch(m[1], /display\s*:/);
});

test('their keyboard focus is a tint inside the text box, not an outline', () => {
  const m = block.match(/\.note-body p a:focus-visible,\s*\.note-body > :is\(ul, ol\) a:focus-visible\s*\{([^}]*)\}/);
  assert.ok(m, 'phone focus-visible rule');
  assert.match(m[1], /outline:\s*0/);
  assert.match(m[1], /background-clip:\s*content-box/);
});
