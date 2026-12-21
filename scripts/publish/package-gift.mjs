// Turn an exported gift (ZIP or extracted folder) into the web files a link needs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { strFromU8, strToU8, unzipSync } from 'fflate';

const tracks = {
  track1: 'audio/jingle-bells.mp3', track2: 'audio/silent-night.mp3',
  track3: 'audio/away-in-a-manger.mp3', track4: 'audio/o-christmas-tree.mp3',
};
const MAX_FILE = 25 * 1024 * 1024;
// Phone hand gestures: fetched only when the recipient taps the hand button.
const gestureFiles = new Set(['vision/offline-worker.js', 'vision/vision_wasm_nosimd_internal.js',
  'vision/vision_wasm_nosimd_internal.wasm', 'vision/hand_landmarker.task',
  'vision/vision_wasm_internal.js', 'vision/vision_wasm_internal.wasm']);

function readSource(source) {
  const files = new Map();
  if (statSync(source).isDirectory()) {
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else files.set(relative(source, path).split(sep).join('/'), new Uint8Array(readFileSync(path)));
      }
    };
    walk(source);
  } else {
    for (const [name, bytes] of Object.entries(unzipSync(new Uint8Array(readFileSync(source))))) {
      if (!name.endsWith('/')) files.set(name, bytes);
    }
  }
  // Accept both "Everlight/index.html" and a folder that is already the gift root.
  const root = [...files.keys()].find((name) => /(^|\/)assets\/card-data\.js$/.test(name))?.replace(/assets\/card-data\.js$/, '');
  if (root === undefined) throw new Error('This is not an exported Everlight gift (assets/card-data.js is missing).');
  const gift = new Map();
  for (const [name, bytes] of files) if (name.startsWith(root)) gift.set(name.slice(root.length), bytes);
  return gift;
}

export function packageGift(source) {
  const input = readSource(source);
  const dataText = strFromU8(input.get('assets/card-data.js'));
  const prefix = 'window.everlightGift = ';
  if (!dataText.startsWith(prefix)) throw new Error('Unrecognised assets/card-data.js.');
  const payload = JSON.parse(dataText.slice(prefix.length).trim().replace(/;$/, ''));
  payload.hosted = true;
  const { card } = payload;
  const keep = (name) => {
    if (gestureFiles.has(name)) return true;
    if (/^(vision|Everlight\.app)\//.test(name) || /\.(exe|txt)$/i.test(name) && !/^(licenses|fonts)\//.test(name)) return false;
    if (name.startsWith('audio/')) return name === tracks[card.track];
    return /^(index\.html|assets\/|art\/|photos\/|media\/|fonts\/|licenses\/)/.test(name);
  };
  const files = new Map();
  for (const [name, bytes] of input) if (keep(name)) files.set(name, bytes);
  files.set('assets/card-data.js', strToU8(`${prefix}${JSON.stringify(payload).replaceAll('<', '\\u003c')};\n`));
  // Links are shared in chat apps: a title for the preview, and no indexing.
  const html = strFromU8(files.get('index.html')).replace('<title>Everlight</title>', [
    `<title>${card.language === 'zh' ? '一份圣诞礼物 · Everlight' : 'A Christmas gift · Everlight'}</title>`,
    '  <meta name="robots" content="noindex, nofollow">',
    '  <meta property="og:title" content="Everlight">',
  ].join('\n'));
  files.set('index.html', strToU8(html));
  const warnings = [];
  for (const [name, bytes] of files) {
    if (bytes.length > MAX_FILE) throw new Error(`${name} is larger than 25 MB, the host's file limit.`);
    if (name.startsWith('media/custom-music') && bytes.length > 8 * 1024 * 1024) warnings.push(`Custom music is ${(bytes.length / 1048576).toFixed(1)} MB; phones will wait for it. Prefer an MP3 under 5 MB.`);
    if (name.startsWith('photos/') && bytes.length > 900 * 1024) warnings.push(`${name} is ${(bytes.length / 1024).toFixed(0)} KB.`);
  }
  const bytes = [...files.values()].reduce((sum, item) => sum + item.length, 0);
  return { files, card, bytes, warnings, posterTree: input.get('poster-tree.png') };
}
