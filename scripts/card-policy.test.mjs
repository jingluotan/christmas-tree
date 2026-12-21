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

test('the gift view only rewrites the letter from the three-finger path', () => {
  const source = readFileSync(new URL('../src/gift-view.js', import.meta.url), 'utf8');
  const setShape = source.slice(source.indexOf('function setShape('), source.indexOf('function highlight('));
  assert.ok(setShape.length > 50);
  assert.doesNotMatch(setShape, /rewriteLetter|revealLetter|letter\.start/);
  const calls = [...source.matchAll(/(?<!function )rewriteLetter\(\)/g)].length;
  assert.equal(calls, 1, 'only showCardByHand calls rewriteLetter');
  assert.match(source.slice(source.indexOf('function showCardByHand('), source.indexOf('function setShape(')), /rewriteLetter\(\)/);
});
