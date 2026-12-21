import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import { createServer } from 'vite';
import { validatePosterTree, writePoster } from './publish/poster.mjs';

// 152px-high thumbnails of real transparent Winter Star exports. The first is the
// 1b7305a ZIP with the spiral, ornaments and gifts, the second a complete still.
const missing = readFileSync(new URL('./fixtures/missing-fir.png', import.meta.url));
const complete = readFileSync(new URL('./fixtures/complete-fir.png', import.meta.url));
const blank = (body) => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="232" height="152">${body}</svg>`,
  { font: { loadSystemFonts: false } }).render().asPng();

test('a still attaches the full fir synchronously while interactive rendering awaits preparation', async (t) => {
  // Use the production worker import via Vite. The Node fallback builds the same geometry locally.
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, ws: false }, optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  const { FirCanopy } = await server.ssrLoadModule('/src/fir-canopy.js');
  const flight = { uWeights: { value: { y: 0, z: 0 } } };
  const still = new FirCanopy(false, {}, flight, true, async () => {});
  assert.equal(still.children.length, 5);
  assert.ok(still.children.every((part) => part.visible && part.parent === still));
  assert.ok(still.children[1].geometry.instanceCount > 0);

  let finish;
  const interactive = new FirCanopy(false, {}, flight, false, () => new Promise((resolve) => { finish = resolve; }));
  assert.equal(interactive.children.length, 0);
  finish();
  await Promise.resolve();
  assert.equal(interactive.children.length, 5);
});

test('poster validation rejects an empty frame, a background, a flat block and the original missing fir', () => {
  for (const png of [
    undefined, Buffer.alloc(0), Buffer.from('broken'), blank(''),
    blank('<rect width="232" height="152" fill="#273356"/>'),
    blank('<rect x="86" y="20" width="60" height="100" fill="#293749"/>'),
    missing,
  ]) assert.throws(() => validatePosterTree(png), /poster-tree.png/);
  assert.doesNotThrow(() => validatePosterTree(complete));
});

test('the publisher rejects a broken export before staging and writePoster never substitutes a generic tree', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'everlight-poster-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, 'gift');
  const home = join(dir, 'state');
  mkdirSync(join(source, 'assets'), { recursive: true });
  writeFileSync(join(source, 'index.html'), '<title>Everlight</title>');
  writeFileSync(join(source, 'assets/card-data.js'), 'window.everlightGift = {"card":{}};');
  writeFileSync(join(source, 'poster-tree.png'), missing);
  const result = spawnSync(process.execPath, ['scripts/publish-gift.mjs', source, '--dry-run'], {
    env: { ...process.env, EVERLIGHT_GIFTS_HOME: home }, encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /poster-tree.png/);
  assert.equal(existsSync(home), false);
  const path = join(dir, 'poster.png');
  const url = 'https://example.org/gift/';
  assert.throws(() => writePoster(url, path, {}, missing), /poster-tree.png/);
  assert.throws(() => writePoster(url, path), /poster-tree.png/);
  assert.equal(existsSync(path), false);
  writePoster(url, path, {}, complete);
  const png = readFileSync(path);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1620]);
});
