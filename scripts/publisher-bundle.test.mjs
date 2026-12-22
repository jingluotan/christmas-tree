import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { buildPublisher } from './build-publisher.mjs';

test('the portable publisher contains both launchers, a blank host and just the publishing dependencies', () => {
  const zip = unzipSync(buildPublisher());
  const read = name => strFromU8(zip['Everlight-Publisher/' + name]);
  for (const name of ['Publisher.bat', 'Publisher.command', 'publisher.mjs', 'scripts/publish-gift.mjs',
    'scripts/unpublish-gift.mjs', 'src/poster-tree.js', 'public/fonts/slide-xia-xing.ttf', 'LICENSE', 'NOTICE']) {
    assert.ok(zip['Everlight-Publisher/' + name]?.length, name);
  }
  assert.ok(!Object.keys(zip).some(name => /\.gifts|gift-host\.json|\.env|node_modules|\.wrangler|\.zip$/i.test(name)));
  assert.equal(JSON.parse(read('gift-host.example.json')).cloudflare.project, '');
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '1.0.0');
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@resvg/resvg-js', 'fflate', 'qrcode', 'wrangler']);
  const lock = JSON.parse(read('package-lock.json')).packages;
  assert.deepEqual(lock[''].dependencies, pkg.dependencies);
  for (const target of ['win32-x64-msvc', 'darwin-x64', 'darwin-arm64']) {
    assert.ok(lock['node_modules/@resvg/resvg-js-' + target], target);
  }
  assert.ok(!read('Publisher.command').includes('\r'));
  assert.ok(read('Publisher.bat').includes('\r\n'));
});
