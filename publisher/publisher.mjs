import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { cloudflareProject, home, hostConfig, readIndex, readState } from './scripts/publish/store.mjs';

async function ask(message) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try { return (await rl.question(message)).trim(); }
  finally { rl.close(); }
}

function run(action, ...args) {
  const child = spawnSync(process.execPath, ['scripts/' + action + '-gift.mjs', ...args], { stdio: 'inherit' });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
}

function checkRecords() {
  const state = readState();
  const project = cloudflareProject(hostConfig(), state);
  const { gifts } = readIndex();
  if ((state.cloudflareProject && project !== state.cloudflareProject) ||
      (gifts.length && !state.cloudflareProject) ||
      gifts.some(gift => !existsSync(join(home, 'site', gift.id, 'index.html')))) {
    throw new Error('Incomplete or mismatched records. Restore .gifts and gift-host.json from the same backup.');
  }
}

async function main() {
  console.log('\n  Everlight Publisher  |  jingluoyun\n');
  const [first, second] = process.argv.slice(2);
  let action = first === '--dry-run' ? '2' : first === '--list' ? '3' : first ? '1' : '';
  if (!action) {
    console.log('1  Publish a phone ZIP\n2  Preview a ZIP locally\n3  List published gifts\n4  Take a gift down\n');
    action = await ask('Choose 1-4, or press Enter to quit > ');
  }
  if (!action) return;
  if (action === '3') return run('unpublish', '--list');
  if (action === '4') {
    checkRecords();
    run('unpublish', '--list');
    if (!readIndex().gifts.length) return;
    const input = await ask('Paste a listed link or gift ID > ');
    const gift = readIndex().gifts.find(g => g.id === input || g.url === input.replace(/\/?$/, '/'));
    if (!gift) throw new Error('No matching gift.');
    if (await ask('Take down ' + gift.url + ' and prune old deployments? Type REMOVE > ') === 'REMOVE') {
      run('unpublish', gift.id);
    }
    return;
  }
  if (!['1', '2'].includes(action)) throw new Error('Choose 1, 2, 3 or 4.');
  let path = (action === '1' ? first : second) || await ask('Drop the phone ZIP here or paste its path, then press Enter > ');
  path = path.trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
  if (process.platform === 'darwin' && !existsSync(path)) path = path.replace(/\\(.)/g, '$1');
  if (!/\.zip$/i.test(path) || !existsSync(path) || !statSync(path).isFile()) {
    throw new Error('Choose an existing ZIP exported from Everlight Studio.');
  }
  if (action === '2') return run('publish', resolve(path), '--dry-run');
  checkRecords();
  console.log('Share only trusted gifts. Anyone with the link can access the photos and audio.');
  console.log('Use a new Pages project or restore your existing .gifts folder and gift-host.json first.');
  if (!/^y(es)?$/i.test(await ask('Upload this gift to your Cloudflare account? [y/N] '))) return;
  run('publish', resolve(path));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
