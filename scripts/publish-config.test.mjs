import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cloudflareProject, suggestProjectName, validProjectName } from './publish/store.mjs';
import { giftData, t } from '../src/gift-data.js';
import { readPublication } from '../src/publish-receipt.js';

test('the public template names no Cloudflare account or project', () => {
  const config = JSON.parse(readFileSync(new URL('../gift-host.example.json', import.meta.url), 'utf8'));
  assert.equal(config.provider, 'cloudflare');
  assert.equal(config.cloudflare.project, '');
  assert.ok(!/pages\.dev|everlight-gifts/.test(JSON.stringify(config)));
});

test('Studio accepts receipts from a publisher’s own Pages project', () => {
  const receipt = { kind: 'everlight-publication', version: 1 };
  const gift = '1234567890abcdefghij';
  for (const project of ['everlight-gifts', 'everlight-gifts-w123', 'snow-at-midnight', 'snow-at-midnight-abc']) {
    const url = 'https://' + project + '.pages.dev/' + gift + '/';
    assert.equal(readPublication({ ...receipt, url }), url);
  }
});

test('Studio rejects unknown hosts, previews and malformed gift receipts', () => {
  for (const origin of ['https://example.com', 'https://snow.pages.dev.example.com', 'https://dev.snow.pages.dev',
    'https://-snow.pages.dev', 'http://snow.pages.dev', 'https://abc@snow.pages.dev', 'https://snow.pages.dev:8080']) {
    assert.throws(() => readPublication({ kind: 'everlight-publication', version: 1,
      url: origin + '/1234567890abcdefghij/' }));
  }
  for (const path of ['/', '/abc/', '/1234567890abcdefghij/?share=1', '/1234567890abcdefghij/#more']) {
    assert.throws(() => readPublication({ kind: 'everlight-publication', version: 1,
      url: 'https://snow.pages.dev' + path }));
  }
});

test('a project named in gift-host.json wins, else the one already published to, else none', () => {
  assert.equal(cloudflareProject({ cloudflare: { project: 'mine-1' } }, { cloudflareProject: 'everlight-gifts' }), 'mine-1');
  assert.equal(cloudflareProject({ cloudflare: { project: ' ' } }, { cloudflareProject: 'everlight-gifts' }), 'everlight-gifts');
  assert.equal(cloudflareProject({ cloudflare: { project: '' } }, {}), '');
  assert.equal(cloudflareProject({}, {}), '');
});

test('suggested project names are valid Pages names with a random suffix', () => {
  const names = new Set(Array.from({ length: 20 }, suggestProjectName));
  assert.ok(names.size > 15);
  for (const name of names) {
    assert.match(name, /^everlight-gifts-[a-z0-9]{4}$/);
    assert.ok(validProjectName(name));
  }
  for (const bad of ['', '-gifts', 'gifts-', 'Gifts', 'my gifts', 'a'.repeat(59)]) assert.equal(validProjectName(bad), false, bad);
});

test('the brand credit is fixed copy that no card field can replace', () => {
  for (const lang of ['en', 'zh']) {
    assert.match(t(lang, 'brandCredit'), /jingluoyun/);
    assert.match(t(lang, 'credit'), /Jingluoyun/);
  }
  const data = giftData({ brandCredit: 'x', credit: 'y', brand: 'z' });
  for (const key of ['brandCredit', 'credit', 'brand']) assert.equal(key in data, false);
});
