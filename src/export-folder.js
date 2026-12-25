import { strToU8, unzipSync, zip } from 'fflate';
import QRCode from 'qrcode';
import { indexPage } from './gift-page.js';
import { subsetFont } from './font-subset.js';
import { fontPaths, licensePaths, visionPaths } from './assets.js';
import { backdrops, cleanCaption, copy, giftData, letterContent, tracks } from './gift-data.js';
import { selectMedians } from './ink.js';
import css from './gift.css?inline';
import customerGuide from '../copy/customer-guide.md?raw';

const ROOT = 'Everlight/';
const codec = [
  ['audio/mpeg', 'mp3'], ['audio/wav', 'wav'], ['audio/x-wav', 'wav'],
  ['audio/ogg', 'ogg'], ['audio/mp4', 'm4a'], ['audio/aac', 'aac'],
  ['audio/flac', 'flac'], ['audio/webm', 'webm'],
];
const musicExtensions = new Map(codec);

const guideNames = ['打开说明.txt', 'How to open.txt'];
// Each package carries only its own platform's section of the guide.
const guides = (platform) => customerGuide.replaceAll('\r\n', '\n').split(/^---$/m).map((section) => (
  section.replace(/^## (Windows|Mac)\n[\s\S]*?(?=^## |^> )/gm, (block, name) => (
    (name === 'Mac') === (platform === 'mac') ? block : ''))
    .trim().replace(/^(?:#{1,2}|>) /gm, '').replace(/\*\*|`/g, '').replaceAll('\n', '\r\n') + '\r\n'
));

export const giftQr = (url) => QRCode.toDataURL(url, { width: 512, margin: 2, errorCorrectionLevel: 'M' });

export function audioExtension(file) {
  const mime = musicExtensions.get(file.type);
  if (mime) return mime;
  const ext = file.name?.split('.').pop()?.toLowerCase();
  return [...musicExtensions.values()].includes(ext) ? ext : undefined;
}

function jsData(global, object) {
  const data = JSON.stringify(object).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  return `window.${global} = ${data};\n`;
}

function base64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function mimeFor(path) {
  if (path.endsWith('.woff2')) return 'font/woff2';
  if (path.endsWith('.ttf')) return 'font/ttf';
  return 'application/octet-stream';
}

async function encoded(blob, path) {
  return { mime: mimeFor(path), data: await base64(blob) };
}

function zipFiles(files) {
  return new Promise((resolve, reject) => {
    zip(files, { level: 1 }, (error, bytes) => error ? reject(error) : resolve(bytes));
  });
}

export async function exportFolder(card, photos, custom, medians, assets, posterTree, platform) {
  if (!posterTree?.size) throw new Error('Missing poster tree.');
  const web = platform === 'mobile';
  const files = {};
  const put = (path, bytes, options = {}) => { files[ROOT + path] = [bytes, options]; };
  const required = async (path) => {
    const blob = await assets.blob(path);
    if (!blob) throw new Error(`Missing gift asset ${path}`);
    return blob;
  };
  const add = async (path, blob) => put(path, new Uint8Array(await blob.arrayBuffer()));
  const config = giftData({
    ...card,
    photos: photos.map((_, index) => `photo-${index + 1}`),
    captions: photos.map((photo) => cleanCaption(photo.caption || '')),
  });
  const texts = [...letterContent(config).map(({ text }) => text), ...config.captions.filter(Boolean)];
  const ui = Object.values(copy).map((items) => items[config.language === 'zh' ? 1 : 0]);
  if (config.language === 'zh') ui.push('经典星星爱心树顶雪花自定义形状装饰');
  const fonts = {};
  const folderPaths = {};
  const copyPaths = ['art/favicon.svg', ...Object.values(backdrops), ...licensePaths];
  // Gesture assets ship in every package; phones fetch them only after tapping the hand button.
  copyPaths.push(...Object.values(visionPaths));
  if (web) {
    if (config.track !== 'custom') copyPaths.push(tracks[config.track]);
  } else copyPaths.push(...Object.values(tracks));
  const dataJobs = [
    add('poster-tree.png', posterTree),
    ...copyPaths.map(async (path) => add(path, await required(path))),
    ...photos.map(async ({ blob }, index) => {
      const key = config.photos[index];
      const path = `photos/${key}.webp`;
      folderPaths[key] = path;
      await add(path, blob);
    }),
    ...Object.entries(fontPaths).map(async ([name, path]) => {
      const original = await required(path);
      if (name === 'Slide Xia Xing') {
        const selected = [...texts, ...ui].join(' ').replace(/[^\p{Script=Han}\p{Punctuation}\p{Number}\s]/gu, '');
        const subset = await subsetFont(original, selected);
        fonts[path] = await encoded(subset, path);
      } else fonts[path] = await encoded(original, path);
    }),
  ];
  if (custom.background) {
    folderPaths['custom-background'] = 'media/custom-background.webp';
    dataJobs.push(add(folderPaths['custom-background'], custom.background));
  }
  if (custom.music) {
    const ext = custom.musicExtension || audioExtension(custom.music);
    if (!ext) throw new Error('The selected audio format is unavailable.');
    folderPaths['custom-music'] = `media/custom-music.${ext}`;
    dataJobs.push(add(folderPaths['custom-music'], custom.music));
  }
  await Promise.all(dataJobs);
  if (!web) {
    const launchers = unzipSync(new Uint8Array(await (await required('launchers.zip')).arrayBuffer()));
    for (const [name, bytes] of Object.entries(launchers)) {
      if (platform === 'windows' && name !== 'Everlight.exe') continue;
      if (platform === 'mac' && !name.startsWith('Everlight.app/')) continue;
      const executable = name === 'Everlight.exe' || name === 'Everlight.app/Contents/MacOS/Everlight';
      put(name, bytes, { os: 3, attrs: ((executable ? 0o100755 : 0o100644) << 16) >>> 0 });
    }
  }

  const runtime = await required('gift-runtime.js');
  await add('assets/runtime.js', runtime);
  const page = strToU8(indexPage(config.language));
  put('index.html', page);
  // On a Mac the browser page is the primary entry: unlike an unsigned app it never meets Gatekeeper.
  if (platform === 'mac') put('Everlight.html', page);
  if (!web) guides(platform).forEach((text, index) => put(guideNames[index], strToU8(text)));
  put('assets/gift.css', strToU8(css));
  put('assets/stroke-data.js', strToU8(
    '// Make Me a Hanzi / Arphic Public License. Everlight extracted medians and filtered to this letter in December 2026.\n'
      + '// Copyright (C) 1999 Arphic Technology Co., Ltd. See ../licenses/arphic.txt.\n'
      + jsData('everlightStrokeMedians', selectMedians(medians, texts)),
  ));
  put('assets/card-data.js', strToU8(jsData('everlightGift', {
    card: config, fonts, folderPaths, hosted: web,
  })));

  const archive = new Blob([await zipFiles(files)], { type: 'application/zip' });
  const url = URL.createObjectURL(archive);
  const link = document.createElement('a');
  link.href = url;
  link.download = platform === 'windows' ? 'Everlight for Windows.zip'
    : platform === 'mac' ? 'Everlight for macOS.zip' : 'Everlight for web publishing.zip';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return archive.size;
}
