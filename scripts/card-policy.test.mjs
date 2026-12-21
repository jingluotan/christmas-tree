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

test('curling the fingers fades the card out at once, even mid-writing, and three fingers rewrites it', () => {
  const source = readFileSync(new URL('../src/gift-view.js', import.meta.url), 'utf8');
  const hide = source.slice(source.indexOf('function requestCardHide('), source.indexOf('function revealLetter('));
  assert.ok(hide.length > 50);
  assert.doesNotMatch(hide, /writingStart/, 'never waits for the last character');
  assert.match(hide, /revealLetter\(false\)/);
  assert.match(hide, /cardExit = 'slow'/);
  assert.doesNotMatch(source, /CardRelease|hide-after-writing/);
  const reveal = source.slice(source.indexOf('function revealLetter('), source.indexOf('let hintShown'));
  assert.match(reveal, /letter\.start\(\)/, 'showing again starts the pen from the first character');
  assert.match(reveal, /delete root\.dataset\.cardExit/);
  const release = source.slice(source.indexOf('onRelease(pose)'), source.indexOf('onPinch('));
  assert.match(release, /requestCardHide\(\)/);
  const css = readFileSync(new URL('../src/gift.css', import.meta.url), 'utf8');
  const slow = css.match(/\[data-card-exit="slow"\] \.letter-slot \{ transition: opacity ([\d.]+)s/);
  assert.ok(slow, 'slow fade rule exists');
  const seconds = Number(slow[1]);
  assert.ok(seconds >= 0.8 && seconds <= 1.0, `fade lasts about 0.8-1.0 s, got ${seconds}`);
});
