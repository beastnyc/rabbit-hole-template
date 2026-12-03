import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The search dropdown could only be closed by clicking elsewhere, and screen
// readers were never told how many notes matched. Run the builder's search
// script against a tiny fake page and check both.
const build = readFileSync(new URL('../_site/build.js', import.meta.url), 'utf8');
const start = build.indexOf("(function() {\n            const input = document.getElementById('searchInput')");
const end = build.indexOf('})();', start) + 5;
const source = new Function('return `' + build.slice(start, end) + '`')();

function el(id) {
  const handlers = {}, cls = new Set();
  return {
    id, handlers, innerHTML: '', textContent: '', focused: false,
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) },
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    fire(type, ev = {}) { (handlers[type] || []).forEach(fn => fn({ target: this, preventDefault() {}, ...ev })); },
    contains: () => false, focus() { this.focused = true; },
  };
}

async function boot(notes) {
  const ids = { searchInput: el('searchInput'), searchResults: el('searchResults'), searchStatus: el('searchStatus') };
  const document = { getElementById: id => ids[id] || null, addEventListener() {} };
  const fetch = async () => ({ json: async () => notes });
  new Function('document', 'fetch', source)(document, fetch);
  await new Promise(r => setTimeout(r, 0));
  return ids;
}

const notes = [
  { title: 'Deep Work', url: '/notes/a.html', tags: ['focus'] },
  { title: 'Rabbit Holes', url: '/notes/b.html', tags: ['focus'] },
];

test('Escape closes the search results and keeps focus in the box', async () => {
  const { searchInput: input, searchResults: results } = await boot(notes);
  input.fire('input', { target: { value: 'focus' } });
  assert.ok(results.classList.contains('active'));
  results.fire('keydown', { key: 'Escape' });
  assert.ok(!results.classList.contains('active'), 'Escape from a result closes the list');
  assert.ok(input.focused, 'focus goes back to the search box');
  input.fire('input', { target: { value: 'focus' } });
  input.fire('keydown', { key: 'Escape' });
  assert.ok(!results.classList.contains('active'), 'Escape from the box closes the list');
});

test('the number of matches is announced', async () => {
  const { searchInput: input, searchStatus: status } = await boot(notes);
  input.fire('input', { target: { value: 'focus' } });
  assert.equal(status.textContent, '2 notes found');
  input.fire('input', { target: { value: 'deep' } });
  assert.equal(status.textContent, '1 note found');
  input.fire('input', { target: { value: 'zzz' } });
  assert.equal(status.textContent, 'No matching notes');
  input.fire('input', { target: { value: '' } });
  assert.equal(status.textContent, '');
});

test('the page has a polite status region for search', () => {
  assert.match(build, /<p[^>]*id="searchStatus"[^>]*role="status"[^>]*>/);
});

test('the status line is hidden visually but kept for screen readers', () => {
  const css = readFileSync(new URL('../theme/note.css', import.meta.url), 'utf8');
  const m = css.match(/\.sr-only\s*\{([^}]*)\}/);
  assert.ok(m, '.sr-only rule exists');
  assert.match(m[1], /position:\s*absolute/);
  assert.match(m[1], /clip:\s*rect\(0,? ?0,? ?0,? ?0\)/);
});
