// Build from an explicit file list. Never recurse through a working publisher's private directory.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = [
  'LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', 'gift-host.example.json',
  'scripts/publish-gift.mjs', 'scripts/unpublish-gift.mjs',
  'scripts/publish/host-cloudflare.mjs', 'scripts/publish/host-cos.mjs',
  'scripts/publish/hosts.mjs', 'scripts/publish/package-gift.mjs',
  'scripts/publish/poster.mjs', 'scripts/publish/store.mjs',
  'public/fonts/slide-xia-xing.ttf', 'public/licenses/slidefont-ofl.txt',
  'public/licenses/fflate.txt', 'src/poster-tree.js',
  'publisher/package.json', 'publisher/package-lock.json',
  'publisher/Publisher.bat', 'publisher/Publisher.command', 'publisher/publisher.mjs',
  'publisher/START-HERE.txt', 'publisher/START-HERE.zh-CN.txt',
];

export function buildPublisher() {
  const entries = {};
  for (const file of files) {
    const name = file.replace(/^publisher\//, '');
    let bytes = readFileSync(join(root, file));
    if (!file.endsWith('.ttf')) {
      const eol = name.endsWith('.bat') ? '\r\n' : '\n';
      bytes = Buffer.from(bytes.toString('utf8').replace(/\r?\n/g, eol));
    }
    const mode = name.endsWith('.command') ? 0o100755 : 0o100644;
    entries['Everlight-Publisher/' + name] = [bytes, { os: 3, attrs: mode << 16 }];
  }
  return zipSync(entries, { level: 6, mtime: new Date(2026, 11, 21) });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = resolve(process.argv[2] || 'dist-publisher');
  mkdirSync(out, { recursive: true });
  const { version } = JSON.parse(readFileSync(join(root, 'publisher/package.json')));
  const output = join(out, 'Everlight-Publisher-v' + version + '.zip');
  writeFileSync(output, buildPublisher());
  console.log(output);
}
