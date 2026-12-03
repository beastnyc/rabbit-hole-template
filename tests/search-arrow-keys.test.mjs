import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Search results could only be reached with Tab. Down from the box now moves to
// the first result, Up/Down step through results, and Up from the first result
// goes back to the box. Runs the builder's search script against a fake page.
const build = readFileSync(new URL('../_site/build.js', import.meta.url), 'utf8');
const start = build.indexOf("(function() {\n            const input = document.getElementById('searchInput')");
const end = build.indexOf('})();', start) + 5;
const source = new Function('return `' + build.slice(start, end) + '`')();

const document = { activeElement: null, addEventListener() {} };

function el(id) {
  const handlers = {}, cls = new Set();
  return {
    id, handlers, innerHTML: '', textContent: '', links: [],
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) },
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    fire(type, ev = {}) {
      let prevented = false;
      (handlers[type] || []).forEach(fn => fn({ target: this, preventDefault() { prevented = true; }, ...ev }));
      return prevented;
    },
    querySelectorAll() { return this.links; },
    contains: () => false, focus() { document.activeElement = this; },
  };
}

async function boot(notes) {
  const ids = { searchInput: el('searchInput'), searchResults: el('searchResults'), searchStatus: el('searchStatus') };
  document.getElementById = id => ids[id] || null;
  const fetch = async () => ({ json: async () => notes });
  new Function('document', 'fetch', source)(document, fetch);
  await new Promise(r => setTimeout(r, 0));
  // stand-ins for the rendered <a class="search-result"> links
  ids.searchResults.links = notes.map(n => el(n.url));
  return ids;
}

const notes = [
  { title: 'Deep Work', url: '/notes/a.html', tags: ['focus'] },
  { title: 'Rabbit Holes', url: '/notes/b.html', tags: ['focus'] },
];

test('Down from the box moves to the first result, without scrolling the page', async () => {
  const { searchInput: input, searchResults: results } = await boot(notes);
  input.fire('input', { target: { value: 'focus' } });
  input.focus();
  const prevented = input.fire('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, results.links[0]);
  assert.ok(prevented, 'the arrow key does not also scroll the page');
});

test('Up and Down step through results; Up from the first goes back to the box', async () => {
  const { searchInput: input, searchResults: results } = await boot(notes);
  input.fire('input', { target: { value: 'focus' } });
  results.links[0].focus();
  results.fire('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, results.links[1]);
  results.fire('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, results.links[1], 'Down on the last result stays put');
  results.fire('keydown', { key: 'ArrowUp' });
  assert.equal(document.activeElement, results.links[0]);
  results.fire('keydown', { key: 'ArrowUp' });
  assert.equal(document.activeElement, input);
});

test('arrows do nothing while the list is closed', async () => {
  const { searchInput: input } = await boot(notes);
  input.focus();
  const prevented = input.fire('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, input);
  assert.ok(!prevented, 'normal caret movement is left alone');
});

test('Enter in the box opens the top result, the same as clicking it', async () => {
  const { searchInput: input, searchResults: results } = await boot(notes);
  let clicked = null;
  results.links.forEach(link => { link.click = () => { clicked = link.id; }; });
  input.fire('input', { target: { value: 'focus' } });
  input.focus();
  const prevented = input.fire('keydown', { key: 'Enter' });
  assert.equal(clicked, '/notes/a.html');
  assert.ok(prevented);
});

test('Enter does nothing when nothing matches or the list is closed', async () => {
  const { searchInput: input, searchResults: results } = await boot(notes);
  let clicked = 0;
  results.links.forEach(link => { link.click = () => { clicked++; }; });
  input.fire('keydown', { key: 'Enter' });
  input.fire('input', { target: { value: 'zzz' } });
  results.links = [];
  input.fire('keydown', { key: 'Enter' });
  assert.equal(clicked, 0);
});

test('"/" anywhere on the page jumps to the search box, but not while typing in a field', async () => {
  const docHandlers = {};
  document.addEventListener = (type, fn) => { (docHandlers[type] ||= []).push(fn); };
  const { searchInput: input } = await boot(notes);
  document.addEventListener = () => {};
  const press = target => {
    let prevented = false;
    (docHandlers.keydown || []).forEach(fn => fn({ key: '/', target, preventDefault() { prevented = true; } }));
    return prevented;
  };
  document.activeElement = null;
  assert.ok(press({ tagName: 'BODY' }), 'the "/" is not typed anywhere');
  assert.equal(document.activeElement, input);
  document.activeElement = null;
  assert.ok(!press({ tagName: 'TEXTAREA' }), 'typing "/" in a field still types it');
  assert.ok(!press(input), 'typing "/" in the search box still types it');
  assert.equal(document.activeElement, null);
});
