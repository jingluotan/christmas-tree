import blessings from '../copy/blessings.json';
import { mediansPath } from './assets.js';
import { siteAssets } from './site-assets.js';
// Studio itself is desktop-only. Load its packer now, before a deployment can
// retire the chunk URL while someone is still editing a gift.
import { audioExtension, exportFolder, giftQr } from './export-folder.js';
import { MAX_CAPTION, clampCaption, cleanCaption, giftData, inks, palettes } from './gift-data.js';
import { mountGift } from './gift-view.js';
import { captureTree, PosterCaptureError } from './gift-scene.js';
import { readMedians } from './ink.js';
import { clearPhotos, deletePhoto, prepareImage, preparePhoto, readBackground, readMusic,
  readPhotos, saveBackground, saveMusic, savePhotos } from './photos.js';
import { importSilhouette } from './topper.js';
import { icon } from './icons.js';
import { profileOptions } from './profile.js';
import { readPublication } from './publish-receipt.js';
import './studio.css';

const app = document.getElementById('app');
const draftKey = 'everlight-letter';

const labels = {
  studio: ['Gift studio', '贺卡工作室'], heading: ['Make a Christmas gift', '制作圣诞礼物'],
  to: ['To', '收件人'], message: ['Blessing', '祝福'], signature: ['Signature', '署名'],
  template: ['Choose a blessing', '选择祝福'], topper: ['Tree topper', '树顶装饰'],
  star: ['Star', '星星'], heart: ['Heart', '爱心'], snowflake: ['Snowflake', '雪花'], custom: ['Custom', '自定义'],
  shape: ['Upload shape', '上传图案'],
  letterStyle: ['Letter', '祝福文字'], inkColour: ['Text colour', '文字颜色'],
  gold: ['Warm gold', '暖金'], rose: ['Rose', '玫瑰'], ice: ['Ice white', '冰白'], champagne: ['Champagne', '香槟'],
  photos: ['Add photos', '添加照片'], clear: ['Clear photos', '清空照片'],
  appearance: ['Gift defaults', '礼物默认设置'], background: ['Custom background', '自定义背景'],
  music: ['Custom music', '自定义音乐'], preview: ['Preview show', '预览演出'],
  export: ['Export gift', '导出礼物'], working: ['Packing your gift…', '正在打包礼物…'],
  exportTitle: ['Where will they open the gift?', '收件人将在哪个设备打开？'],
  windows: ['Windows', 'Windows'], mac: ['macOS', 'macOS'], mobile: ['Phone (iOS / Android)', '手机（iOS / Android）'],
  windowsDone: ['Windows package downloaded. Extract it and open Everlight.exe or index.html.', 'Windows 离线包已下载。解压后打开 Everlight.exe 或 index.html。'],
  macDone: ['macOS package downloaded. The recipient extracts it and double-clicks Everlight.html (no Gatekeeper prompt); Everlight.app adds camera gestures.', 'macOS 离线包已下载。收件人解压后双击 Everlight.html 即可观看（不会触发 Gatekeeper）；Everlight.app 可额外启用摄像头手势。'],
  mobileDone: ['Web publishing package downloaded. Publish it to get a link that opens on Windows, macOS and phones.', '网页发布包已下载。发布成功后，链接可在 Windows、macOS 和手机上打开。'],
  publishHeading: ['Share a web link', '分享网页链接'],
  publishHelp: ['On the signed-in publishing computer, drop the ZIP onto publish-gift.bat or run the command below. Import the .everlight-link.json receipt after a successful publish.',
    '在已登录 Cloudflare 的发布电脑上，将 ZIP 拖到 publish-gift.bat，或运行下方命令。发布成功后导入 .everlight-link.json 回执。'],
  importReceipt: ['Import publication receipt', '导入发布回执'],
  receiptError: ['Choose a receipt from a successful Everlight publication.', '请选择 Everlight 发布成功后生成的回执。'],
  copyLink: ['Copy link', '复制链接'], copied: ['Link copied.', '已复制链接。'],
  copyError: ['Select the link to copy it manually.', '请选择链接并手动复制。'],
  downloadQR: ['Download QR code', '下载二维码'], openGift: ['Open gift', '打开成品'],
  qrAlt: ['Scan to open the gift', '扫码打开礼物'], close: ['Close', '关闭'],
  privacy: ['Export creates a local ZIP without uploading.', '导出仅在本机生成 ZIP，不会上传。'],
  photoPrivacy: ['Your browser processes photos locally. The studio never sends them to jingluoyun.',
    '照片在本机处理，鲸落云（jingluoyun）不会通过制作台收到或保存你的照片。'],
  sharePrivacy: ['Publishing uploads the gift to your Cloudflare project. Anyone with the link or QR code can view and download the photos.',
    '发布会将礼物上传到你的 Cloudflare 项目。拿到链接或二维码的人都能查看和下载照片。'],
  storage: ['Browser storage is unavailable.', '浏览器存储不可用。'],
  badImage: ['Some images could not be opened.', '部分图像无法打开。'],
  badShape: ['Use a visible silhouette on a transparent or light background.', '请上传透明或浅色背景上的清晰图案。'],
  badAudio: ['Choose MP3, WAV, Ogg, M4A, FLAC or WebM audio.', '请选择 MP3、WAV、Ogg、M4A、FLAC 或 WebM 音频。'],
  exportError: ['The gift could not be packed. Try exporting again.', '无法打包礼物，请重试导出。'],
  posterError: ['The poster tree did not render completely. Please retry the export.', '海报中的圣诞树未能完整绘制，请重新导出。'],
  remove: ['Remove photo', '移除照片'], added: ['Added', '已添加'],
  captionPlaceholder: ['Add a note (optional)', '写一句配文（可选）'],
  captionLabel: ['Photo caption', '照片配文'],
};

function readDraft() {
  try { return JSON.parse(localStorage.getItem(draftKey)) ?? {}; }
  catch { return {}; }
}

let draft = readDraft();
let language = draft.language === 'zh' ? 'zh' : 'en';
let design = giftData({
  ...draft, colors: draft.colors ?? palettes.rose, background: draft.background || 'night',
});
let photos = [];
let custom = { shape: design.shape };
let ready = false;
let busy = false;
let exporting = false;
let status = '';
let medians;
let mediansRequest;
const tr = (key) => labels[key]?.[language === 'zh' ? 1 : 0] ?? '';
let exportStatus = '';
const view = mountGift(app, design, siteAssets, {
  creator: true,
  onSettings(card) {
    design = card;
    syncTopper();
    saveDraft();
  },
  ...profileOptions(),
});

const field = (id, key, element) => `<label class="studio-field" for="${id}"><span data-studio="${key}"></span>${element}</label>`;
const tool = (id, symbol, key = id) => `<button class="studio-quiet" type="button" id="${id}">${icon(symbol)}<span data-studio="${key}"></span></button>`;
const slot = document.getElementById('studio-slot');
slot.innerHTML = `
  <form class="studio-panel" id="studio-form">
    <div class="studio-fields">
    <div class="studio-title">
      <small data-studio="studio"></small>
      <button type="button" id="studio-language" class="studio-quiet"></button>
    </div>
    <h1 data-studio="heading"></h1>
    ${field('recipient', 'to', '<input id="recipient" maxlength="64" autocomplete="off" />')}
    <div class="message-area">
      <label for="message" data-studio="message"></label>
      <select id="blessing-template" aria-label="Choose a blessing"></select>
      <textarea id="message" rows="3" maxlength="600"></textarea>
    </div>
    ${field('signature', 'signature', '<input id="signature" maxlength="64" autocomplete="off" />')}
    <fieldset class="studio-topper studio-letter">
      <legend data-studio="letterStyle"></legend>
      <div id="studio-inks">
        ${Object.entries(inks).map(([key, value]) => `<button type="button" class="ink-swatch" data-ink="${value}" style="--swatch:${value}"><span data-studio="${key}"></span></button>`).join('')}
        <label class="ink-swatch ink-custom"><input type="color" id="studio-ink" /><span data-studio="custom"></span></label>
      </div>
    </fieldset>
    <fieldset class="studio-topper">
      <legend data-studio="topper"></legend>
      <div id="studio-toppers">
        ${[['star', 'sparkle'], ['heart', 'heart'], ['snowflake', 'snow'], ['custom', 'image']].map(([key, symbol]) =>
          `<button type="button" class="studio-quiet" data-topper="${key}">
            ${icon(symbol)}<span data-studio="${key}"></span>
          </button>`).join('')}
      </div>
      <input id="shape-file" type="file" accept="image/*" hidden />
    </fieldset>
    <div class="studio-photos">
      <input id="photo-input" type="file" accept="image/*" multiple hidden />
      <button class="studio-quiet" type="button" id="add-photos" aria-describedby="photo-privacy">
        ${icon('image')}<span data-studio="photos"></span>
      </button>
      <p id="photo-privacy" data-studio="photoPrivacy"></p>
      <div id="studio-photos"></div>
      <button type="button" id="clear-photos" data-studio="clear" hidden></button>
    </div>
    <details class="studio-defaults">
      <summary data-studio="appearance"></summary>
      <div class="studio-media">
        ${tool('add-background', 'moon', 'background')}
        ${tool('add-music', 'volume', 'music')}
        <input id="custom-background" type="file" accept="image/*" hidden />
        <input id="custom-music" type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.webm" hidden />
      </div>
    </details>
    </div>
    <div class="studio-footer">
      <div class="studio-actions">
        <button type="button" class="studio-quiet" id="studio-preview">${icon('play')}<span data-studio="preview"></span></button>
        <button class="export-button" type="submit" id="export-gift"><span data-studio="export"></span>${icon('arrow')}</button>
      </div>
      <p class="studio-status" id="studio-status" role="status" hidden></p>
      <p class="studio-privacy">${icon('lock')}<span data-studio="privacy"></span></p>
    </div>
  </form>
  <dialog class="studio-export gift-dialog" id="studio-export" aria-labelledby="studio-export-title">
    <h2 id="studio-export-title" data-studio="exportTitle"></h2>
    <div class="export-platforms">
      ${['windows', 'mac', 'mobile'].map((platform) => `<button type="button" class="studio-quiet" data-export-platform="${platform}" data-studio="${platform}"></button>`).join('')}
    </div>
    <p id="export-progress" role="status" hidden></p>
    <section class="export-share" id="export-share" hidden>
      <h3 data-studio="publishHeading"></h3>
      <p data-studio="sharePrivacy"></p>
      <p data-studio="publishHelp"></p>
      <code>npm run publish-gift -- "path/to/your-gift.zip"</code>
      <button type="button" class="studio-quiet" id="import-receipt" data-studio="importReceipt"></button>
      <input type="file" id="publication-receipt" accept=".json,application/json" hidden />
      <div id="published-gift" hidden>
        <input type="url" id="published-url" data-studio-label="publishHeading" readonly />
        <img id="published-qr" width="128" height="128" data-studio-alt="qrAlt" />
        <div class="published-actions">
          <a id="open-published-gift" class="studio-quiet" data-studio="openGift" target="_blank" rel="noopener noreferrer"></a>
          <button type="button" class="studio-quiet" id="copy-published-link" data-studio="copyLink"></button>
          <a id="download-published-qr" class="studio-quiet" data-studio="downloadQR" download="Everlight QR.png"></a>
        </div>
      </div>
    </section>
    <form method="dialog" class="export-close"><button type="submit" id="export-close">${icon('close')}</button></form>
  </dialog>`;

const el = (id) => document.getElementById(id);
for (const [id, key] of [['recipient', 'to'], ['message', 'message'], ['signature', 'signature']]) {
  el(id).value = typeof draft[key] === 'string' ? draft[key] : '';
}
let templateId = blessings.templates.find(({ id, [language]: text }) => id === draft.template && text === el('message').value)?.id;

function contents() {
  return giftData({
    ...design, language, to: el('recipient').value, message: el('message').value,
    signature: el('signature').value, shape: custom.shape,
  });
}

function saveDraft() {
  try {
    const card = contents();
    // Persist only the form and visual defaults. Photo and audio bytes live separately in IndexedDB.
    localStorage.setItem(draftKey, JSON.stringify({
      language, to: el('recipient').value, message: el('message').value, signature: el('signature').value,
      template: templateId, topper: card.topper, shape: card.shape, colors: card.colors,
      palette: card.palette, background: card.background, track: card.track, ink: card.ink,
    }));
  } catch {
    // The current gift can still be exported when browser storage is disabled.
  }
}

function updateStatus() {
  el('export-gift').disabled = !ready || busy || exporting;
  el('studio-preview').disabled = busy || exporting;
  el('studio-status').hidden = !status && !exporting;
  el('studio-status').textContent = tr(exporting ? 'working' : status);
  el('add-background').classList.toggle('attached', Boolean(custom.backgroundBlob));
  el('add-music').classList.toggle('attached', Boolean(custom.musicBlob));
}

function syncLetterStyle() {
  slot.querySelectorAll('[data-ink]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.ink === design.ink)));
  el('studio-ink').value = design.ink;
}

function syncTopper() {
  syncLetterStyle();
  slot.querySelectorAll('[data-topper]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.topper === design.topper));
  });
}

function translate() {
  slot.querySelectorAll('[data-studio]').forEach((node) => { node.textContent = tr(node.dataset.studio); });
  el('published-url').setAttribute('aria-label', tr('publishHeading'));
  el('published-qr').alt = tr('qrAlt');
  el('export-close').setAttribute('aria-label', tr('close'));
  el('export-close').title = tr('close');
  if (exportStatus) el('export-progress').textContent = tr(exportStatus);
  const field = el('blessing-template');
  field.setAttribute('aria-label', tr('template'));
  field.replaceChildren(new Option(tr('template'), ''), ...blessings.templates.map((item) =>
    new Option(item.label[language], item.id)));
  field.value = templateId || '';
  el('studio-language').textContent = language === 'zh' ? 'English' : '中文';
  document.title = language === 'zh' ? 'Everlight · 贺卡工作室' : 'Everlight · Gift studio';
  renderPhotos();
  updateStatus();
  syncTopper();
}

function saveAndRender(includePhotos = false) {
  design = contents();
  saveDraft();
  view.setData(design, includePhotos ? photos : undefined, {
    background: custom.background, music: custom.music, shape: custom.shape,
  });
  syncTopper();
}

let captionTimer;
function scheduleCaptionSave(photo) {
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => {
    const { url: _url, ...record } = photo;
    void savePhotos([record]).catch(() => { status = 'storage'; updateStatus(); });
  }, 220);
}

function renderPhotos() {
  const target = el('studio-photos');
  const items = photos.map((photo, index) => {
    const row = document.createElement('div');
    row.className = 'studio-photo-row';
    const thumb = document.createElement('div');
    thumb.className = 'studio-photo-thumb';
    const image = new Image();
    image.src = photo.url;
    image.alt = '';
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.removePhoto = photo.id;
    button.innerHTML = icon('close');
    button.setAttribute('aria-label', `${tr('remove')} ${index + 1}`);
    thumb.append(image, button);

    const captionBox = document.createElement('div');
    captionBox.className = 'studio-caption-box';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'studio-caption-input';
    input.maxLength = MAX_CAPTION;
    input.placeholder = tr('captionPlaceholder');
    input.setAttribute('aria-label', `${tr('captionLabel')} ${index + 1}`);
    input.value = clampCaption(photo.caption || '');
    const counter = document.createElement('span');
    counter.className = 'studio-caption-count';
    counter.textContent = `${Array.from(input.value).length}/${MAX_CAPTION}`;
    input.addEventListener('input', () => {
      const clamped = clampCaption(input.value);
      if (input.value !== clamped) input.value = clamped;
      photo.caption = cleanCaption(clamped);
      counter.textContent = `${Array.from(clamped).length}/${MAX_CAPTION}`;
      scheduleCaptionSave(photo);
      view.setData(design, photos, {
        background: custom.background, music: custom.music, shape: custom.shape,
      });
    });
    input.addEventListener('blur', () => {
      const { url: _url, ...record } = photo;
      void savePhotos([record]).catch(() => { status = 'storage'; updateStatus(); });
    });
    captionBox.append(input, counter);
    row.append(thumb, captionBox);
    return row;
  });
  target.replaceChildren(...items);
  el('clear-photos').hidden = !photos.length;
}

function mediansReady() {
  mediansRequest ??= siteAssets.blob(mediansPath).then(readMedians).then((data) => {
    medians = data;
    view.setMedians(data);
    return data;
  }).catch((error) => {
    mediansRequest = undefined;
    throw error;
  });
  return mediansRequest;
}

function setCustom(key, blob) {
  if (custom[key]) URL.revokeObjectURL(custom[key]);
  custom[key] = blob ? URL.createObjectURL(blob) : undefined;
  custom[`${key}Blob`] = blob;
}

function renderDraft() {
  saveAndRender(true);
  renderPhotos();
  updateStatus();
}

const initialLoad = Promise.allSettled([readPhotos(), readBackground(), readMusic()]).then(([pictures, image, music]) => {
  if (pictures.status === 'fulfilled') {
    photos = pictures.value.sort((a, b) => a.order - b.order).map((photo) => ({
      ...photo, caption: cleanCaption(photo.caption || ''), url: URL.createObjectURL(photo.blob),
    }));
  } else status = 'storage';
  if (image.status === 'fulfilled' && image.value) {
    setCustom('background', image.value);
    if (design.background === 'night' && !draft.background) {
      try { if (localStorage.getItem('everlight-background') === 'custom') design.background = 'custom'; }
      catch { /* Use the default when storage is unavailable. */ }
    }
  } else if (design.background === 'custom') design.background = 'night';
  if (music.status === 'fulfilled' && music.value?.blob) {
    setCustom('music', music.value.blob);
    custom.musicExtension = music.value.extension;
  } else if (design.track === 'custom') design.track = 'track1';
  ready = true;
  renderDraft();
});

async function changePhotos(files) {
  if (!files.length || busy || exporting) return;
  busy = true;
  status = '';
  updateStatus();
  try {
    await initialLoad;
    const added = [];
    for (const [index, file] of Array.from(files).entries()) {
      try { added.push(await preparePhoto(file, Date.now() + index)); }
      catch { status = 'badImage'; }
    }
    try { await savePhotos(added); }
    catch { status = 'storage'; }
    photos.push(...added.map((photo) => ({ ...photo, url: URL.createObjectURL(photo.blob) })));
  } finally {
    busy = false;
    renderDraft();
  }
}

async function discardPhotos(id) {
  if (busy || exporting) return;
  busy = true;
  updateStatus();
  try {
    await initialLoad;
    if (id) await deletePhoto(id);
    else await clearPhotos();
    photos = photos.filter((photo) => {
      if (id && photo.id !== id) return true;
      URL.revokeObjectURL(photo.url);
      return false;
    });
  } catch { status = 'storage'; }
  finally { busy = false; renderDraft(); }
}

for (const id of ['recipient', 'message', 'signature']) el(id).addEventListener('input', () => {
  if (id === 'message') {
    templateId = undefined;
    el('blessing-template').value = '';
  }
  saveAndRender();
});
el('studio-language').addEventListener('click', () => {
  language = language === 'en' ? 'zh' : 'en';
  const template = blessings.templates.find(({ id }) => id === templateId);
  if (template) el('message').value = template[language];
  translate();
  renderDraft();
});
el('blessing-template').addEventListener('change', (event) => {
  const template = blessings.templates.find(({ id }) => id === event.target.value);
  if (!template) return;
  templateId = template.id;
  el('message').value = template[language];
  saveAndRender();
});
el('studio-inks').addEventListener('click', (event) => {
  const value = event.target.closest('[data-ink]')?.dataset.ink;
  if (!value) return;
  design.ink = value;
  saveAndRender();
});
el('studio-ink').addEventListener('input', (event) => {
  design.ink = event.target.value;
  saveAndRender();
});
el('studio-toppers').addEventListener('click', (event) => {
  const key = event.target.closest('[data-topper]')?.dataset.topper;
  if (!key) return;
  if (key === 'custom') el('shape-file').click();
  else {
    design.topper = key;
    saveAndRender();
  }
});
el('shape-file').addEventListener('change', async (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  busy = true;
  updateStatus();
  try {
    custom.shape = await importSilhouette(file);
    design.topper = 'custom';
    status = '';
  } catch { status = 'badShape'; }
  finally { busy = false; renderDraft(); }
});
el('add-photos').addEventListener('click', () => el('photo-input').click());
el('photo-input').addEventListener('change', (event) => {
  void changePhotos(Array.from(event.target.files));
  event.target.value = '';
});
el('add-photos').addEventListener('dragover', (event) => event.preventDefault());
el('add-photos').addEventListener('drop', (event) => {
  event.preventDefault();
  void changePhotos(event.dataTransfer.files);
});
el('studio-photos').addEventListener('click', (event) => {
  const button = event.target.closest('[data-remove-photo]');
  if (button) void discardPhotos(button.dataset.removePhoto);
});
el('clear-photos').addEventListener('click', () => discardPhotos());

for (const kind of ['background', 'music']) {
  el(`add-${kind}`).addEventListener('click', () => el(`custom-${kind}`).click());
  el(`custom-${kind}`).addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file || busy || exporting) return;
    busy = true;
    updateStatus();
    status = '';
    try {
      await initialLoad;
      if (kind === 'background') {
        const blob = await prepareImage(file, 1920);
        setCustom(kind, blob);
        design.background = 'custom';
        await saveBackground(blob).catch(() => { status = 'storage'; });
      } else {
        const extension = audioExtension(file);
        if (!extension) throw new Error('Unsupported audio');
        setCustom(kind, file);
        custom.musicExtension = extension;
        design.track = 'custom';
        await saveMusic({ blob: file, extension }).catch(() => { status = 'storage'; });
      }
    } catch { status = kind === 'music' ? 'badAudio' : 'badImage'; }
    finally { busy = false; renderDraft(); }
  });
}

el('studio-preview').addEventListener('click', () => {
  saveAndRender();
  void mediansReady().catch(() => {});
  view.preview(true);
});
const exportDialog = el('studio-export');
const exportProgress = el('export-progress');
const exportPlatforms = [...exportDialog.querySelectorAll('[data-export-platform]')];
const exportShare = el('export-share');

function showExportStatus(key) {
  exportStatus = key;
  exportProgress.hidden = !key;
  exportProgress.textContent = tr(key);
}

el('studio-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (busy || exporting || !ready) return;
  showExportStatus('');
  exportDialog.showModal();
});

async function downloadGift(platform) {
  if (busy || exporting || !ready) return;
  exporting = true;
  updateStatus();
  showExportStatus('working');
  for (const button of exportPlatforms) button.disabled = true;
  exportShare.hidden = true;
  el('published-gift').hidden = true;
  try {
    const card = contents();
    const chosenPhotos = [...photos];
    const customMedia = {
      background: card.background === 'custom' ? custom.backgroundBlob : undefined,
      music: card.track === 'custom' ? custom.musicBlob : undefined,
      musicExtension: custom.musicExtension,
    };
    const [allMedians, posterTree] = await Promise.all([mediansReady(), captureTree(card)]);
    await exportFolder(card, chosenPhotos, customMedia, allMedians, siteAssets, posterTree, platform);
    showExportStatus(`${platform}Done`);
    // Only the phone package needs publishing to become an HTTPS link and QR code.
    exportShare.hidden = platform !== 'mobile';
  } catch (error) {
    console.error(error);
    showExportStatus(error instanceof PosterCaptureError ? 'posterError' : 'exportError');
  } finally {
    exporting = false;
    for (const button of exportPlatforms) button.disabled = false;
    updateStatus();
  }
}

for (const button of exportPlatforms) {
  button.addEventListener('click', () => void downloadGift(button.dataset.exportPlatform));
}
el('import-receipt').addEventListener('click', () => el('publication-receipt').click());
el('publication-receipt').addEventListener('change', async (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  el('published-gift').hidden = true;
  try {
    if (file.size > 4096) throw new Error('Invalid receipt size');
    const url = readPublication(JSON.parse(await file.text()));
    const qr = await giftQr(url);
    el('published-url').value = url;
    el('published-qr').src = el('download-published-qr').href = qr;
    el('open-published-gift').href = url;
    el('published-gift').hidden = false;
    showExportStatus('');
  } catch {
    showExportStatus('receiptError');
  }
});
el('copy-published-link').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(el('published-url').value);
    showExportStatus('copied');
  } catch {
    el('published-url').select();
    showExportStatus('copyError');
  }
});
translate();
saveAndRender();
if (!medians) void mediansReady().catch(() => {});
if (new URLSearchParams(location.search).get('start') === 'profile') view.preview(true);
