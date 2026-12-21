// Local state for published gifts: the index, and (for Cloudflare) the full site that is redeployed.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const home = process.env.EVERLIGHT_GIFTS_HOME ? resolve(process.env.EVERLIGHT_GIFTS_HOME) : join(repo, '.gifts');
const indexPath = join(home, 'index.json');
const statePath = join(home, 'state.json');

const read = (path, fallback) => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback;
const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};

const hostPath = join(repo, 'gift-host.json');
export const hostConfig = () => read(hostPath, null) ?? read(join(repo, 'gift-host.example.json'),
  { provider: 'cloudflare', cloudflare: { project: '' } });
export const writeHostConfig = (config) => write(hostPath, config);

// The Cloudflare Pages project: the one named in gift-host.json, else the one this machine
// already published to (remembered in .gifts/state.json), else none yet. A fresh clone
// uses the blank template until the first publish writes a local gift-host.json.
export function cloudflareProject(config, state) {
  const named = config.cloudflare?.project?.trim();
  return named || state.cloudflareProject || '';
}

// Pages project names: lowercase letters, digits and inner hyphens, at most 58 characters.
export const validProjectName = (name) => /^[a-z0-9](?:[a-z0-9-]{0,56}[a-z0-9])?$/.test(name);

export function suggestProjectName() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return `everlight-gifts-${[...randomBytes(4)].map((byte) => alphabet[byte % 36]).join('')}`;
}
export const readIndex = () => read(indexPath, { gifts: [] });
export const writeIndex = (index) => write(indexPath, index);
export const readState = () => read(statePath, {});
export const writeState = (state) => write(statePath, state);

// 20 characters from [a-z0-9]: about 103 bits, unguessable and safe in any URL or QR code.
export function giftId() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = randomBytes(40);
  let id = '';
  for (const byte of bytes) {
    if (byte < 252) id += alphabet[byte % 36];
    if (id.length === 20) return id;
  }
  return giftId();
}
