// QR code PNG and a festive QR poster PNG for a gift link (SVG drawn here, rendered by resvg).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import QRCode from 'qrcode';
import { hasPosterCanopy, SAMPLE_HEIGHT, SAMPLE_WIDTH } from '../../src/poster-tree.js';
import { repo } from './store.mjs';

const escape = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function qrModules(url, x, y, size, color) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
  // Whole pixels and a four-module quiet zone make the code readable after rasterization.
  const cell = Math.floor(size / (modules.size + 8));
  const inset = Math.floor((size - cell * modules.size) / 2);
  let path = '';
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) path += `M${x + inset + column * cell} ${y + inset + row * cell}h${cell}v${cell}h-${cell}z`;
    }
  }
  return `<path d="${path}" fill="${color}" shape-rendering="crispEdges"/>`;
}

function seeded(seed) {
  let state = seed;
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function render(svg, path, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: [join(repo, 'public/fonts/slide-xia-xing.ttf')], loadSystemFonts: true, defaultFontFamily: 'Microsoft YaHei' },
  });
  writeFileSync(path, resvg.render().asPng());
}

export function writeQr(url, path) {
  const size = 1024;
  render(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="100%" height="100%" fill="#ffffff"/>${qrModules(url, 64, 64, size - 128, '#1e1421')}</svg>`, path, size);
}

// Check the actual ZIP entry before staging anything, including older exports.
// Use the same rasterizer as the poster and the same centre crop as the Studio.
export function validatePosterTree(treePng) {
  const message = 'Missing or incomplete poster-tree.png. Export the gift again in the latest Studio.';
  if (!treePng?.length) throw new Error(message);
  const artwork = Buffer.from(treePng).toString('base64');
  const box = `width="${SAMPLE_WIDTH}" height="${SAMPLE_HEIGHT}"`;
  const sample = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${box}>
    <image ${box} preserveAspectRatio="xMidYMid slice" xlink:href="data:image/png;base64,${artwork}"/>
  </svg>`, { font: { loadSystemFonts: false } }).render();
  if (!hasPosterCanopy(sample.pixels)) throw new Error(message);
  return artwork;
}

export function writePoster(url, path, card = {}, treePng) {
  const W = 1080;
  const H = 1620;
  const random = seeded(31);
  const stars = Array.from({ length: 75 }, () => `<circle cx="${(random() * W).toFixed(0)}" cy="${(245 + random() * 680).toFixed(0)}" r="${(.5 + random() * 1.4).toFixed(1)}" fill="#fff1e1" opacity="${(.12 + random() * .44).toFixed(2)}"/>`).join('');
  const to = card.to ? (card.language === 'zh' ? `送给 ${card.to}` : `For ${card.to}`) : '';
  const toSize = Math.min(46, Math.floor(850 / Math.max(1, Array.from(to).length)));
  const artwork = validatePosterTree(treePng);
  const qr = 494;
  const qrX = (W - qr) / 2;
  const qrY = 934;
  render(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <radialGradient id="sky" cy=".40" r=".72"><stop stop-color="#2a152b"/><stop offset="1" stop-color="#110b17"/></radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#sky)"/>
    ${stars}
    <image x="0" y="219" width="1080" height="707" preserveAspectRatio="xMidYMid meet" xlink:href="data:image/png;base64,${artwork}"/>
    <text x="${W / 2}" y="134" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="78" fill="#f7dcc6" letter-spacing="2">Merry Christmas</text>
    ${to ? `<text x="${W / 2}" y="204" text-anchor="middle" font-family="Slide Xia Xing, Microsoft YaHei, Georgia" font-size="${toSize}" fill="#f4c978">${escape(to)}</text>` : ''}
    <rect x="${qrX}" y="${qrY}" width="${qr}" height="${qr}" rx="23" fill="#fff8ee"/>
    ${qrModules(url, qrX, qrY, qr, '#1e1421')}
    <text x="${W / 2}" y="1492" text-anchor="middle" font-family="Slide Xia Xing, Microsoft YaHei" font-size="42" fill="#f7dcc6">扫码打开你的圣诞礼物</text>
    <text x="${W / 2}" y="1533" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#e8c2aa" letter-spacing="2">Scan to open your Christmas gift</text>
    <text x="${W / 2}" y="${H - 42}" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#c9a5a0" letter-spacing="6">EVERLIGHT · MADE BY JINGLUOYUN</text>
  </svg>`, path, W);
}
