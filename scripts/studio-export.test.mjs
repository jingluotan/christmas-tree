import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { build } from 'vite';
import { fontPaths, licensePaths, mediansPath, visionPaths } from '../src/assets.js';
import { backdrops, tracks } from '../src/gift-data.js';
import { referencedAssets } from './pages-assets.mjs';

const bundle = build({ logLevel: 'error', build: { write: false } });

test('an open Studio already has the ZIP packer even if the next release removes old JS', async () => {
  const { output } = await bundle;
  const chunks = output.filter((file) => file.type === 'chunk');
  const includes = (chunk, file) => chunk.moduleIds.some((id) => id.endsWith('/src/' + file));
  function loadsPacker(entry) {
    const start = chunks.find((chunk) => includes(chunk, entry));
    assert.ok(start, entry);
    const loaded = new Set([start.fileName]);
    for (const name of loaded) {
      const chunk = chunks.find((candidate) => candidate.fileName === name);
      if (includes(chunk, 'export-folder.js')) return true;
      // Only static dependencies are guaranteed to exist when the tab starts.
      for (const dependency of chunk.imports) loaded.add(dependency);
    }
    return false;
  }
  assert.equal(loadsPacker('studio.js'), true, 'the first export still needs a late module request');
  assert.equal(loadsPacker('viewer.js'), false, 'the phone viewer should not download the packer');
});

test('the production build includes the runtime and files needed for all three ZIPs', async () => {
  const { output } = await bundle;
  const files = new Map(output.map((item) => [item.fileName, item]));
  const reachable = referencedAssets((path) => files.get(path).code ?? files.get(path).source);
  const builtAssets = output.filter((item) => item.fileName.startsWith('assets/'));
  assert.deepEqual(reachable, new Set(builtAssets.map((item) => item.fileName)));
  assert.ok([...reachable].some((path) => path.endsWith('.wasm')), 'font subsetter');
  for (const path of ['gift-runtime.js', 'launchers.zip', 'art/favicon.svg', mediansPath,
    ...Object.values(fontPaths), ...licensePaths, ...Object.values(visionPaths),
    ...Object.values(backdrops), ...Object.values(tracks)]) {
    const size = files.get(path)?.source?.length ?? statSync(new URL('../public/' + path, import.meta.url)).size;
    assert.ok(size > 0, path);
  }
});

test('a cached Studio keeps its own packer and dependencies without inheriting retired files', () => {
  const pages = {
    'index.html': '<script src="/everlight/assets/index-abcdefgh.js"></script>',
    'assets/index-abcdefgh.js': 'import("./studio-xYz12345.js")',
    'assets/studio-xYz12345.js': 'import "./index-abcdefgh.js"; import("./export-folder-12a_B-cD.js")',
    'assets/export-folder-12a_B-cD.js': 'const font="/everlight/assets/harfbuzz-subset-sample12.wasm", data="./assets/card-data.js";',
    'assets/harfbuzz-subset-sample12.wasm': new Uint8Array(),
    'assets/export-folder-retired1.js': '',
    'screens/old.png': '',
  };
  assert.deepEqual([...referencedAssets((file) => pages[file])].sort(), [
    'assets/export-folder-12a_B-cD.js', 'assets/harfbuzz-subset-sample12.wasm',
    'assets/index-abcdefgh.js', 'assets/studio-xYz12345.js',
  ]);
});
