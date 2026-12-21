import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cardAfter } from '../src/card-policy.js';

test('re-forming the tree never brings the card up', () => {
  assert.equal(cardAfter('hidden', 'reshape'), 'hidden');
  assert.equal(cardAfter(undefined, 'reshape'), 'hidden');
  assert.equal(cardAfter('shown', 'reshape'), 'shown');
  // Burst, then gather back: still hidden. Heart, then back to tree: still hidden.
  let card = 'hidden';
  for (const step of ['reshape', 'reshape', 'reshape', 'reshape']) card = cardAfter(card, step);
  assert.equal(card, 'hidden');
  assert.equal(cardAfter(card, 'show'), 'shown');
  assert.equal(cardAfter('shown', 'hide'), 'hidden');
});

test('intro and replay always finish with the card hidden, while the editor shows the draft', () => {
  for (const card of ['shown', 'hidden', undefined]) {
    assert.equal(cardAfter(card, 'intro'), 'hidden');
    assert.equal(cardAfter(card, 'edit'), 'shown');
  }
});

test('only explicit requests start the pen, never the opening sequence or a reshape', () => {
  const source = readFileSync(new URL('../src/gift-view.js', import.meta.url), 'utf8');
  const setShape = source.slice(source.indexOf('function setShape('), source.indexOf('const diagnostics ='));
  assert.ok(setShape.length > 50);
  assert.doesNotMatch(setShape, /rewriteLetter|revealLetter|letter\.start/);
  assert.equal(source.match(/letter\.start\(\)/g).length, 1);
  assert.match(source.slice(source.indexOf('function revealLetter('), source.indexOf('let hintShown')), /letter\.start\(\)/);
  const intro = source.slice(source.indexOf('function replay('), source.indexOf('function changeShape('));
  assert.match(intro, /'intro'/);
  assert.doesNotMatch(intro, /revealLetter\(true\)|letter\.start\(\)/);
});

test('a card released while writing finishes, holds a second, then hides', async () => {
  const { CardRelease } = await import('../src/card-policy.js');
  const release = new CardRelease();
  assert.equal(release.request(true), false, 'fingers curl 2.3 s in, mid-writing');
  assert.equal(release.due(2300), false);
  assert.equal(release.due(60_000), false, 'never hides before the last character');
  release.written(6000);
  assert.equal(release.due(6900), false, 'the full card holds for about a second');
  assert.equal(release.due(7000), true);
  assert.equal(release.due(7100), false, 'hides once');
  assert.equal(release.request(false), true, 'a finished card hides at once');
  release.request(true);
  release.cancel(); // shown again by three fingers
  release.written(8000);
  assert.equal(release.due(20_000), false);
});
