import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { catalog } from '../registry/catalog.js';
import { validateDependencies } from '../registry/build-registry.js';
import accordion from '../blocks/accordion/accordion.js';
import tabs from '../blocks/tabs/tabs.js';
import cards from '../blocks/cards/cards.js';
import testimonials from '../blocks/testimonials/testimonials.js';
import { decorateBlock, discoverBlocks } from '../runtime/loader.js';
import { registerCleanup, destroyBlock } from '../runtime/lifecycle.js';

let window;
beforeEach(() => {
  window = new Window({ url: 'http://localhost/' });
  globalThis.document = window.document;
  globalThis.window = window;
  globalThis.CustomEvent = window.CustomEvent;
});
afterEach(() => window.happyDOM.cancelAsync());
function block(html) { const root = document.createElement('div'); root.innerHTML = html; document.body.append(root); return root.firstElementChild; }

test('accordion preserves authored rich content, malformed rows and repeat safety', () => {
  const element = block('<div class="accordion"><div><div>Question</div><div><a href="/answer">Answer</a></div></div><div>Incomplete</div></div>');
  accordion(element);
  accordion(element);
  assert.equal(element.querySelectorAll('details').length, 1);
  assert.equal(element.querySelector('summary').textContent, 'Question');
  assert.equal(element.querySelector('a').getAttribute('href'), '/answer');
  assert.match(element.textContent, /Incomplete/);
});
test('tabs connect roles and implement keyboard navigation across multiple instances', () => {
  const html = '<div class="tabs"><div><div>First</div><div><p>One</p></div></div><div><div>Second</div><div><p>Two</p></div></div></div>';
  const first = block(html);
  const second = block(html);
  const cleanup = tabs(first);
  tabs(second);
  tabs(first);
  const buttons = [...first.querySelectorAll('[role=tab]')];
  assert.equal(buttons.length, 2);
  assert.notEqual(buttons[0].id, second.querySelector('[role=tab]').id);
  assert.equal(first.querySelector('[role=tabpanel]').getAttribute('aria-labelledby'), buttons[0].id);
  buttons[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(buttons[1].getAttribute('aria-selected'), 'true');
  assert.equal(document.activeElement, buttons[1]);
  assert.equal(first.querySelectorAll('[role=tabpanel]')[0].hidden, true);
  buttons[1].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  assert.equal(buttons[0].getAttribute('aria-selected'), 'true');
  cleanup();
  assert.equal(first.querySelector('[role=tablist]'), null);
  assert.match(first.textContent, /FirstOneSecondTwo/);
});
test('cards and testimonials keep canonical semantic content and are repeat safe', () => {
  const element = block('<div class="cards"><div><div><h3>One</h3></div></div><div><div>Two</div></div></div>');
  cards(element);
  cards(element);
  assert.equal(element.querySelectorAll('ul > li').length, 2);
  const quotes = block('<div><div><div>A quote</div><div>An author</div></div></div>');
  testimonials(quotes);
  testimonials(quotes);
  assert.equal(quotes.querySelector('blockquote').textContent, 'A quote');
  assert.equal(quotes.querySelectorAll('figure').length, 1);
});
test('runtime discovers only registered names, including dynamically inserted roots', () => {
  const element = block('<section><div class="card">Not a block</div><div class="accordion bordered"></div><div data-block-name="tabs"></div><div data-block-name="../bad"></div></section>');
  const found = discoverBlocks(element);
  assert.equal(found.length, 2);
  assert.equal(decorateBlock(found[0]), 'accordion');
  assert.equal(found[0].dataset.blockStatus, 'initialized');
  assert.equal(discoverBlocks(found[0]).length, 1);
  assert.equal(decorateBlock(element.firstElementChild), null);
});
test('lifecycle cleanup runs once', () => {
  const element = document.createElement('div');
  let count = 0;
  registerCleanup(element, () => count++);
  element.dataset.blockStatus = 'loaded';
  destroyBlock(element);
  destroyBlock(element);
  assert.equal(count, 1);
  assert.equal(element.dataset.blockStatus, undefined);
});
test('all canonical examples enhance twice without losing authored text', async () => {
  for (const entry of catalog) {
    const html = await readFile(new URL(`../${entry.folder}/${entry.name}/${entry.name}.html`, import.meta.url), 'utf8');
    const element = block(html);
    const walker = document.createTreeWalker(element, window.NodeFilter.SHOW_TEXT);
    const words = [];
    while (walker.nextNode()) words.push(...walker.currentNode.textContent.split(/\s+/).filter(Boolean));
    let module;
    try { module = await import(`../${entry.folder}/${entry.name}/${entry.name}.js`); }
    catch (error) { if (entry.folder === 'components' && error.code === 'ERR_MODULE_NOT_FOUND') continue; throw error; }
    module.default(element);
    module.default(element);
    for (const word of words) assert.ok(element.textContent.includes(word), `${entry.name} lost ${word}`);
    element.remove();
  }
});
test('registry rejects missing, circular and duplicate dependencies', () => {
  assert.throws(() => validateDependencies([{ name: 'a', registryDependencies: ['missing'] }]), /Unknown/);
  assert.throws(() => validateDependencies([{ name: 'a', registryDependencies: ['b'] }, { name: 'b', registryDependencies: ['a'] }]), /Circular/);
  assert.throws(() => validateDependencies([{ name: 'a' }, { name: 'a' }]), /Duplicate/);
  validateDependencies([{ name: 'a' }, { name: 'b', registryDependencies: ['a'] }]);
});
