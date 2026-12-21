import assert from 'node:assert/strict';
import test from 'node:test';
import { clampCaption, cleanCaption, giftData, letterContent, MAX_CAPTION } from '../src/gift-data.js';

test('starting an already completed card hides every line not yet reached by the pen', async () => {
  // The layout canvas is unused when advancing an already measured line.
  globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
  const { InkLetter } = await import('../src/ink.js').finally(() => { delete globalThis.document; });
  const attrs = new Map();
  const label = {
    hasAttribute: key => attrs.has(key), setAttribute: (key, value) => attrs.set(key, value),
    removeAttribute: key => attrs.delete(key),
  };
  const line = { label, letters: [{ from: 1000, duration: 80 }], visible: -1, end: 1080,
    completed: { setAttribute() {} }, animated: { replaceChildren() {} } };
  const letter = Object.assign(Object.create(InkLetter.prototype), { lines: [line] });
  letter.setElapsed(Infinity);
  letter.setElapsed(0);
  assert.equal(attrs.get('visibility'), 'hidden');
  letter.setElapsed(Infinity);
  assert.equal(attrs.has('visibility'), false);
});

test('an older letter preference preserves the complete message in a floating letter', () => {
  const message = '愿'.repeat(120) + '\n平安。';
  const card = giftData({ language: 'zh', to: '小星', message, signature: '星灯', paper: true });
  assert.equal(Object.hasOwn(card, 'paper'), false);
  assert.deepEqual(letterContent(card).map(({ text }) => text),
    ['Merry Christmas', 'Dear 小星,', message, '星灯']);
});

test('the English letter retains its greeting, message and signature', () => {
  const card = giftData({ language: 'en', to: 'Sam', message: 'Warm wishes.', signature: 'Everlight' });
  assert.deepEqual(letterContent(card).map(({ text }) => text),
    ['Merry Christmas', 'Dear Sam,', 'Warm wishes.', 'Everlight']);
});

test('photo captions enforce the 20-character cap and default cleanly for older gifts', () => {
  assert.equal(MAX_CAPTION, 20);
  const older = giftData({ language: 'zh', photos: ['photo-1'] });
  assert.deepEqual(older.captions, []);
  const longZh = '那晚雪很大，幸好你在我身边一起看着星空下起大雪';
  assert.equal(Array.from(cleanCaption(longZh)).length, 20);
  const longEn = 'Best winter night together under stars';
  assert.equal(Array.from(clampCaption(longEn)).length, 20);
  const withCaptions = giftData({
    language: 'en',
    photos: ['photo-1', 'photo-2'],
    captions: ['那晚雪很大，幸好你在', longEn],
  });
  assert.equal(withCaptions.captions[0], '那晚雪很大，幸好你在');
  assert.equal(withCaptions.captions[1], 'Best winter night to');
});
