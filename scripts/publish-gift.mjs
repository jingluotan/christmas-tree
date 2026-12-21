// npm run publish-gift -- <gift.zip | gift folder> [--label "Customer"] [--days 90] [--dry-run]
// Packs an exported gift for the web, uploads it under an unguessable path and writes
// the link, a QR code and a QR poster next to the ZIP. See docs/publish.md.
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { packageGift } from './publish/package-gift.mjs';
import { giftHost } from './publish/hosts.mjs';
import { validatePosterTree, writePoster, writeQr } from './publish/poster.mjs';
import { createInterface } from 'node:readline/promises';
import {
  cloudflareProject, giftId, hostConfig, readIndex, readState, suggestProjectName, validProjectName, writeHostConfig, writeIndex,
} from './publish/store.mjs';

const args = process.argv.slice(2);
const flag = (name) => {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const [, value] = args.splice(index, 2);
  return value;
};
const dryRun = args.includes('--dry-run');
if (dryRun) args.splice(args.indexOf('--dry-run'), 1);
const label = flag('--label');

// First run on a fresh clone: pick a Cloudflare Pages project name once and keep it in gift-host.json.
const needsProject = (config) => (config.provider ?? 'cloudflare') === 'cloudflare' && !cloudflareProject(config, readState());
async function chooseProject() {
  const config = hostConfig();
  const suggestion = suggestProjectName();
  if (!process.stdin.isTTY) {
    throw new Error(`Set "cloudflare": { "project": "${suggestion}" } (any free name) in gift-host.json, then publish again.`);
  }
  console.log('First publish: choose a name for your own Cloudflare Pages project. Links will look like');
  console.log(`https://<name>.pages.dev/<gift>/ . Lowercase letters, digits and hyphens.`);
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  let name = '';
  while (!validProjectName(name)) {
    name = (await prompt.question(`Project name [${suggestion}]: `)).trim().toLowerCase() || suggestion;
    if (!validProjectName(name)) console.log('Use 1-58 lowercase letters, digits or hyphens, not starting or ending with a hyphen.');
  }
  prompt.close();
  writeHostConfig({ ...config, provider: 'cloudflare', cloudflare: { ...config.cloudflare, project: name } });
  console.log(`Saved "${name}" in gift-host.json.`);
}
let { host, config } = giftHost();
const days = Number(flag('--days') ?? config.defaultDays ?? 90);
const source = args[0] && resolve(args[0]);

if (args[0] === 'login') {
  process.exit(host.login() ? 0 : 1);
}
if (!source || !existsSync(source)) {
  console.error('Usage: npm run publish-gift -- "<Everlight gift.zip or folder>" [--label "Customer"] [--days 90] [--dry-run]');
  process.exit(1);
}

async function verifyPublished(url) {
  // Cloudflare can take a few seconds to serve a fresh deployment.
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const page = await fetch(url, { cache: 'no-store', redirect: 'follow' });
      const data = page.ok && await fetch(new URL('assets/card-data.js', url), { cache: 'no-store' });
      if (page.ok && data.ok && (await data.text()).includes('everlightGift')) return;
    } catch { /* retry */ }
    await new Promise((done) => setTimeout(done, 5000));
  }
  throw new Error(`The published gift did not load at ${url}. No receipt was written.`);
}

try {
  const { files, card, bytes, warnings, posterTree } = packageGift(source);
  validatePosterTree(posterTree);
  if (needsProject(config)) {
    // A dry run never asks or saves anything: its link only shows the shape.
    if (dryRun) ({ host } = giftHost({ ...config, cloudflare: { ...config.cloudflare, project: 'your-project' } }));
    else {
      await chooseProject();
      ({ host, config } = giftHost());
    }
  }
  const id = giftId();
  const stem = statSync(source).isDirectory() ? source : join(dirname(source), basename(source, extname(source)));
  const base = dryRun ? stem + ' - preview' : stem;
  const outputs = { link: `${base} - link.txt`, qr: `${base} - QR.png`, poster: `${base} - poster.png`,
    receipt: `${base}.everlight-link.json` };
  console.log(`Gift for ${card.to || '(no name)'}: ${files.size} files, ${(bytes / 1048576).toFixed(1)} MB → ${host.describe()}`);
  warnings.forEach((warning) => console.warn(`Note: ${warning}`));
  host.stage(id, files);
  let url;
  if (dryRun) {
    url = host.urlFor(id);
    host.unstage(id);
    console.log('Dry run: packed and staged; nothing was uploaded.');
  } else {
    try {
      url = host.publish(id);
      await verifyPublished(url);
    } catch (error) {
      // Never leave an unconfirmed gift staged: the next publish would upload it too.
      host.unstage(id);
      throw error;
    }
  }
  writeQr(url, outputs.qr);
  writePoster(url, outputs.poster, card, posterTree);
  writeFileSync(outputs.link, `${url}\r\n`);
  if (!dryRun) {
    // The Studio imports this receipt to show the verified link and QR code (src/publish-receipt.js).
    writeFileSync(outputs.receipt, `${JSON.stringify({ kind: 'everlight-publication', version: 1, url }, null, 2)}\n`);
    const created = new Date();
    const index = readIndex();
    index.gifts.push({
      id, label: label || card.to || basename(base), url, host: host.name,
      created: created.toISOString(), expires: new Date(created.getTime() + days * 86_400_000).toISOString(),
      source, bytes,
    });
    writeIndex(index);
  }
  console.log(`\n${dryRun ? 'Link (after a real publish)' : 'Gift link'}: ${url}`);
  console.log(`QR code: ${outputs.qr}\nPoster:  ${outputs.poster}`);
  if (!dryRun) console.log(`Receipt: ${outputs.receipt} (import it in the Studio export dialog)`);
} catch (error) {
  console.error(`\nPublish failed: ${error.message}`);
  process.exit(1);
}
