const NS = 'http://www.w3.org/2000/svg';
const punctuation = /[，。！？；、：,.!?;:—…]/u;
const han = /\p{Script=Han}/u;
const segmenter = new Intl.Segmenter(['en', 'zh'], { granularity: 'grapheme' });
const chineseWords = new Intl.Segmenter('zh', { granularity: 'word' });
const segments = (text) => Array.from(segmenter.segment(text), ({ segment }) => segment);
const measure = document.createElement('canvas').getContext('2d');
const font = '"Great Vibes", "Slide Xia Xing", "Kaiti SC", KaiTi, cursive';
// Slide Xia Xing advances Han glyphs by 1.2 em around ink only about .77 em wide.
// Tighten the advance to about .9 em so the brush characters read as words, then add the .02 em tracking.
const hanAdvanceCorrection = .30;
const closingMark = /^[，。、！？；：…）》」』】,.!?;:]+$/u;
const openingMark = /^[（《「『【]+$/u;
const latinChar = /\p{Script=Latin}/u;

const inkCanvas = document.createElement('canvas');
inkCanvas.width = 256;
inkCanvas.height = 256;
const inkCtx = inkCanvas.getContext('2d', { willReadFrequently: true });
const inkCache = new Map();
let cachedFontCount = -1;

// Measure actual rendered pixel ink bounds (not font metric boxes) so brush Han
// characters, punctuation, and cursive Latin words align optically on one line.
export function measureInk(glyph, size) {
  if (!glyph || !glyph.trim() || !inkCtx || size <= 0) return null;
  const loaded = document.fonts ? [...document.fonts].filter((f) => f.status === 'loaded').length : 0;
  if (loaded !== cachedFontCount) {
    inkCache.clear();
    cachedFontCount = loaded;
  }
  const rounded = Math.round(size);
  const key = `${glyph}@${rounded}`;
  if (inkCache.has(key)) return inkCache.get(key);
  const pad = Math.max(24, Math.ceil(rounded * 0.8));
  const w = Math.ceil(rounded * 2.4 + pad * 2);
  const h = Math.ceil(rounded * 2.8 + pad * 2);
  if (inkCanvas.width < w) inkCanvas.width = w;
  if (inkCanvas.height < h) inkCanvas.height = h;
  const baseX = pad;
  const baseY = Math.ceil(pad + rounded * 1.55);
  inkCtx.clearRect(0, 0, w, h);
  inkCtx.font = `${rounded}px ${font}`;
  inkCtx.fillStyle = '#fff';
  inkCtx.textBaseline = 'alphabetic';
  inkCtx.fillText(glyph, baseX, baseY);
  const advance = inkCtx.measureText(glyph).width;
  const data = inkCtx.getImageData(0, 0, w, h).data;
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[row + x * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const scale = size / rounded;
  const result = maxX >= minX ? {
    width: advance * scale,
    left: (minX - baseX) * scale,
    right: (maxX - baseX) * scale,
    top: (minY - baseY) * scale,
    bottom: (maxY - baseY) * scale,
    center: ((minY + maxY) * 0.5 - baseY) * scale,
    height: (maxY - minY) * scale,
  } : null;
  inkCache.set(key, result);
  return result;
}

// Pen guides follow the slanted continuation of the preceding letter at the baseline.
const guides = {
  a: 'M0 .82Q.16 .18 .69 .22Q.94 .3 .85 .49Q.67 .93 .29 .89Q.04 .87 .18 .54 M.91 .24Q.52 1.11 1 .68',
  b: 'M0 .87Q.45 .41 .65 .06Q.7 -.19 .49 .12Q.13 .63 .15 .87Q.47 1 .79 .61Q1 .27 .65 .34L.24 .7',
  c: 'M0 .82Q.36 .23 .79 .29Q1 .32 .79 .52 M.77 .29Q.31 .29 .22 .72Q.19 1 .69 .93L1 .73',
  d: 'M0 .8Q.28 .24 .64 .33Q.85 .4 .73 .68Q.51 .97 .2 .83Q.06 .69 .38 .41 M1 .02Q.5 .87 .7 .92L1 .71',
  e: 'M0 .83Q.34 .63 .72 .44Q.99 .23 .67 .25Q.36 .28 .23 .65Q.05 1 .62 .92L1 .71',
  f: 'M0 .81Q.81 .28 .84 .03Q.85 -.16 .6 .05Q.36 .21 .31 .67Q.22 1.05 .02 1.14Q-.06 1.27 .3 1.02Q.55 .75 1 .61',
  g: 'M0 .82Q.25 .32 .72 .29Q.95 .37 .77 .63Q.49 1 .21 .86Q.06 .68 .44 .41 M.95 .29Q.55 1.36 .23 1.15Q.13 1.04 1 .71',
  h: 'M0 .82Q.48 .45 .68 .1Q.9 -.15 .58 .08Q.29 .29 .06 .9Q.42 .39 .8 .42Q.98 .45 .7 .79Q.61 1 1 .72',
  i: 'M0 .84Q.41 .62 .57 .34Q.18 .98 .7 .91L1 .71 M.72 .14l.03 -.05',
  j: 'M0 .83Q.42 .61 .64 .34Q.35 1.19 .05 1.17Q-.13 1.13 .2 1.01L1 .7 M.8 .14l.02 -.05',
  k: 'M0 .83Q.6 .27 .68 .07Q.74 -.14 .51 .14Q.23 .57 .12 .91 M.25 .75Q.81 .25 .94 .43Q1 .62 .39 .65Q.67 1.08 1 .73',
  l: 'M0 .83Q.84 .36 .86 .03Q.78 -.14 .56 .11Q.15 .59 .24 .83Q.28 1 1 .75',
  m: 'M0 .84Q.19 .65 .29 .36L.09 .9Q.39 .35 .58 .39Q.65 .45 .46 .82Q.72 .34 .9 .44Q1 .53 .82 .79Q.77 .96 1 .74',
  n: 'M0 .83Q.32 .57 .43 .35L.13 .92Q.65 .35 .88 .39Q1 .43 .76 .77Q.64 1.02 1 .72',
  o: 'M0 .83Q.33 .26 .73 .33Q.99 .39 .73 .74Q.48 1 .21 .84Q.03 .65 .47 .4 M.7 .38Q.65 .64 1 .62',
  p: 'M0 .83Q.61 .32 .58 .27L.13 1.17 M.28 .82Q.72 .32 .98 .39Q1.11 .57 .76 .83Q.49 1 .27 .86L1 .69',
  q: 'M0 .8Q.36 .29 .73 .31Q.97 .37 .73 .7Q.51 .98 .19 .84Q.04 .63 .46 .38 M.96 .24Q.7 .83 .45 1.14Q.66 .86 1 .72',
  r: 'M0 .85Q.33 .61 .45 .3Q.4 .46 .8 .43Q.58 .77 .66 .86Q.78 1 1 .7',
  s: 'M0 .79Q.28 .59 .65 .29Q.58 .43 .73 .62Q.84 .84 .53 .94Q.2 1 .26 .81Q.41 .73 1 .72',
  t: 'M0 .83Q.66 .36 .8 .09Q.36 .71 .39 .88Q.53 1 1 .7 M.23 .51L.94 .46',
  u: 'M0 .84Q.35 .57 .48 .35Q.05 .93 .31 .93Q.61 .93 .87 .39Q.58 .9 .74 .91L1 .73',
  v: 'M0 .82Q.44 .54 .46 .35Q.20 .95 .42 .93Q.61 .96 .84 .48Q.83 .34 .87 .35Q.9 .63 1 .61',
  w: 'M0 .82Q.22 .59 .27 .38Q.12 .9 .22 .93Q.4 1 .59 .44Q.44 .94 .58 .93Q.76 .97 .89 .46Q.86 .33 .92 .36Q.98 .53 1 .56',
  x: 'M0 .82Q.35 .37 .51 .41Q.64 .52 .65 .81Q.73 1 1 .71 M.94 .32Q.63 .64 .25 .95',
  y: 'M0 .82Q.36 .64 .51 .34Q.15 .95 .44 .93Q.69 .96 .94 .42Q.57 1.28 .26 1.17Q.07 1.04 1 .71',
  z: 'M0 .84Q.39 .29 .77 .42Q1 .52 .28 .81Q.8 .69 .68 .96Q.49 1.21 .23 1.13L1 .72',
};

const capitals = {
  A: 'M.02 .97Q.28 .73 .64 .02L.85 .91L1 .81 M.24 .65L.83 .57',
  B: 'M.04 .98Q.48 .55 .61 .05 M.2 .22Q.69 -.03 .97 .22Q.99 .49 .53 .51Q1 .45 .89 .73Q.8 1 .15 .98',
  C: 'M.9 .22Q.98 -.06 .58 .05Q.21 .15 .08 .66Q.04 1.11 .57 .95Q.87 .82 .99 .68',
  D: 'M.08 .98Q.45 .52 .59 .11 M.17 .22Q.64 -.04 .91 .25Q1 .53 .72 .83Q.44 1 .08 .98',
  E: 'M.94 .13Q.58 -.10 .37 .17Q.22 .35 .58 .44Q.08 .42 .1 .78Q.12 1.05 .59 .91L1 .7',
  G: 'M.88 .26Q.95 -.05 .57 .09Q.13 .27 .10 .70Q.21 1 .64 .86L.88 .55L.51 .59',
  H: 'M.02 .96Q.29 .68 .55 .04 M.42 .6L.78 .55 M.96 .05Q.62 .65 .64 .91L1 .77',
  I: 'M.11 .18Q.39 -.01 .8 .10L.58 .35Q.35 1 .11 .96Q.57 .99 .91 .78',
  J: 'M.09 .18Q.45 -.02 .92 .10Q.67 .14 .61 .68Q.44 1.11 .04 .89Q-.03 .74 .24 .65',
  L: 'M.12 .94Q.40 .60 .56 .15Q.77 -.11 .8 .16Q.71 .41 .32 .68 M.12 .94Q.48 .75 .77 .91Q.88 .98 1 .82',
  M: 'M.03 .96L.4 .03Q.51 .39 .48 .76L.89 .06L.79 .94L1 .74',
  N: 'M.03 .96L.41 .05Q.51 .1 .53 .69Q.58 1.03 .75 .87Q.79 .51 .98 .04',
  O: 'M.67 .07Q.26 .05 .10 .48Q-.04 1 .46 .97Q.89 .92 .96 .46Q.94 .08 .67 .07Q.52 .15 .69 .29',
  P: 'M.03 .96Q.43 .56 .62 .09 M.17 .23Q.63 -.02 .93 .17Q1 .51 .45 .56',
  S: 'M.88 .28Q.97 -.05 .58 .1Q.23 .22 .45 .42Q.77 .57 .72 .72Q.62 1.08 .14 .96Q-.07 .82 .24 .65',
  T: 'M.04 .22Q.53 -.06 .98 .15 M.61 .12Q.45 .54 .25 .92L.83 .76',
  W: 'M.14 .15Q.15 .61 .13 .91Q.26 1 .49 .22Q.43 .86 .57 .96Q.69 .94 .99 .06',
};

function svg(name, attrs = {}, text) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

// Word units with closing marks kept on the word before them and opening marks on the word after.
function chineseWordUnits(text) {
  const units = [];
  let opening = '';
  for (const { segment } of chineseWords.segment(text)) {
    if (openingMark.test(segment)) opening += segment;
    else if (closingMark.test(segment) && units.length) units[units.length - 1] += segment;
    else {
      units.push(opening + segment);
      opening = '';
    }
  }
  if (opening) units.push(opening);
  return units;
}

// Clauses end after a run of punctuation, so lines prefer to break where the sentence pauses.
const clauses = (paragraph) => paragraph.match(/[^，。！？；、：,.!?;:…]+[，。！？；、：,.!?;:…」』）》】]*|[，。！？；、：,.!?;:…]+/gu) ?? [];

function wrap(text, width, size, spacing, chinese, nested = false) {
  measure.font = `${size}px ${font}`;
  const advance = (value) => {
    const glyphs = Array.from(value);
    const correction = chinese ? glyphs.slice(0, -1).filter((glyph) => han.test(glyph)).length * size * hanAdvanceCorrection : 0;
    return measure.measureText(value).width + spacing * glyphs.length - correction;
  };
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    const fill = (parts) => {
      for (const word of parts) {
        if (line && advance(line + word) > width && word.trim()) {
          lines.push(line.trimEnd());
          line = '';
        }
        for (const part of advance(word) > width ? segments(word) : [word]) {
          if (line && advance(line + part) > width) {
            lines.push(line.trimEnd());
            line = '';
          }
          if (line || part.trim()) line += part;
        }
      }
    };
    if (!chinese) fill(paragraph.match(/\s+|\S+/gu) ?? []);
    else for (const clause of clauses(paragraph)) {
      if (advance(line + clause) <= width) line += clause;
      // A clause that fits a line of its own moves down whole; only longer clauses break, between words.
      else if (advance(clause) <= width) {
        lines.push(line.trimEnd());
        line = clause;
      } else if (nested) fill(chineseWordUnits(clause));
      else {
        // A long clause breaks into balanced lines between words, so no line keeps only a word or two.
        if (line.trim()) lines.push(line.trimEnd());
        const parts = balanced(clause, width, size, spacing, chinese, true);
        lines.push(...parts.slice(0, -1));
        line = parts.at(-1) ?? '';
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

// Balance a paragraph like text-wrap: balance when its last line would be short, by finding the narrowest
// width that keeps the same number of lines. No line is left holding one or two characters.
function balanced(text, width, size, spacing, chinese, nested = false) {
  const lines = wrap(text, width, size, spacing, chinese, nested);
  const last = lines.at(-1) ?? '';
  const short = segments(last).length <= 3 || last.length < (lines[0]?.length ?? 0) * .4;
  if (lines.length < 2 || !short) return lines;
  let low = width * .45, high = width;
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2;
    if (wrap(text, middle, size, spacing, chinese, nested).length > lines.length) low = middle;
    else high = middle;
  }
  return wrap(text, high, size, spacing, chinese, nested);
}
const wrapBalanced = (text, width, size, spacing, chinese) =>
  text.split('\n').flatMap((paragraph) => balanced(paragraph, width, size, spacing, chinese));

// Ink of the first glyph starts at the margin, so brush lines sit flush with the swash capitals above them.
function inkLeft(line, size) {
  const first = segments(line.trimStart())[0];
  if (!first) return 0;
  measure.font = `${size}px ${font}`;
  return measure.measureText(first).actualBoundingBoxLeft;
}

function hanOffsets(line, size) {
  let previousHan = false;
  return segments(line).flatMap((glyph) => {
    const offset = previousHan ? -size * hanAdvanceCorrection : 0;
    previousHan = han.test(glyph);
    return [offset, ...Array(glyph.length - 1).fill(0)];
  }).join(' ');
}

// Optical ink-bound alignment for greeting lines and mixed Latin/Chinese runs:
// - Keeps cursive Latin words intact inside a single tspan so ligatures stay fluid.
// - Gives Latin/mixed word spaces comfortable breathing room measured from actual ink edges.
// - Aligns the TRUE ink bottom (baseline) of every Han glyph and trailing comma to the
//   rendered ink bottom of lowercase Latin "ear" (not the center of capital "D").
// - Renders trailing fullwidth '，' slightly fuller so it has balanced brush weight on the baseline.
function setAlignedRuns(label, line, size, hanSize) {
  label.textContent = '';
  const glyphs = segments(line).map((g, i, arr) => {
    const prev = i > 0 ? arr[i - 1] : '';
    return g === ',' && han.test(prev) ? '，' : g;
  });
  const hasLatin = glyphs.some((g) => latinChar.test(g));
  const refLatin = hasLatin
    ? (measureInk('ear', size) ?? measureInk('ar', size) ?? measureInk('a', size))
    : null;
  const refHan = measureInk('柯', hanSize);
  const yBaseline = hasLatin && refLatin
    ? refLatin.bottom
    : (refHan?.bottom ?? -hanSize * 0.03);
  const shifts = [];
  let currentDy = 0;

  const glyphSizeFor = (glyph, prevIdx) => {
    const isHan = han.test(glyph);
    if (isHan) return hanSize;
    const isHanPunct = prevIdx >= 0 && han.test(glyphs[prevIdx]) && closingMark.test(glyph);
    if (isHanPunct) return glyph === '，' ? hanSize * 1.48 : hanSize * 1.15;
    return size;
  };

  // Compute extra horizontal gap between two adjacent ink edges across a space.
  const spaceExtra = (prevIdx, nextIdx) => {
    if (prevIdx < 0 || nextIdx >= glyphs.length) return 0;
    const prevG = glyphs[prevIdx];
    const nextG = glyphs[nextIdx];
    if (!prevG || !nextG || !prevG.trim() || !nextG.trim()) return 0;
    const prevHan = han.test(prevG);
    const nextHan = han.test(nextG);
    const prevSize = glyphSizeFor(prevG, prevIdx - 1);
    const nextSize = glyphSizeFor(nextG, prevIdx);
    const prevInk = measureInk(prevG, prevSize);
    const nextInk = measureInk(nextG, nextSize);
    measure.font = `${size}px ${font}`;
    const rawSpace = measure.measureText(' ').width;
    const prevOverhang = prevInk ? prevInk.right - prevInk.width : 0;
    const nextUnderhang = nextInk ? nextInk.left : 0;
    const currentGap = rawSpace - prevOverhang + nextUnderhang;
    const targetGap = !prevHan && !nextHan ? size * 0.23 : size * 0.20;
    return Math.max(0, targetGap - currentGap);
  };

  let latinRun = null;
  const flushLatin = () => { latinRun = null; };
  let prevVisibleIdx = -1;
  let prevIsHan = false;
  let prevGlyphSize = size;

  for (let i = 0; i < glyphs.length; i++) {
    const glyph = glyphs[i];
    const isSpace = /^\s+$/u.test(glyph);
    const isHan = han.test(glyph);
    const isHanPunct = prevIsHan && closingMark.test(glyph);

    if (isSpace) {
      flushLatin();
      let nextIdx = i + 1;
      while (nextIdx < glyphs.length && /^\s+$/u.test(glyphs[nextIdx])) nextIdx++;
      const extra = spaceExtra(prevVisibleIdx, nextIdx);
      const attrs = { 'font-size': size };
      if (extra > 0.2) attrs.dx = extra.toFixed(2);
      if (currentDy !== 0) {
        attrs.dy = (-currentDy).toFixed(2);
        currentDy = 0;
      }
      label.append(svg('tspan', attrs, glyph));
      shifts.push(0);
      prevIsHan = false;
      prevGlyphSize = size;
      continue;
    }

    if (isHan || isHanPunct) {
      flushLatin();
      const gSize = isHanPunct && glyph === '，' ? hanSize * 1.48 : isHanPunct ? hanSize * 1.15 : hanSize;
      const ink = measureInk(glyph, gSize);
      let desiredShift = 0;
      if (ink) {
        // Align the true ink bottom to the Latin "ear" baseline.
        // Flat single-stroke characters like "一" (very short height) sit slightly above the floor
        // so they stay optically centered next to full-height brush characters.
        if (isHan && ink.height < hanSize * 0.26) {
          desiredShift = (yBaseline - hanSize * 0.30) - ink.center;
        } else {
          desiredShift = yBaseline - ink.bottom;
        }
        desiredShift = Math.max(-hanSize * 0.20, Math.min(hanSize * 0.34, desiredShift));
      }
      let dx = 0;
      if (prevVisibleIdx >= 0 && (prevIsHan || closingMark.test(glyphs[prevVisibleIdx]))) {
        const prevInk = measureInk(glyphs[prevVisibleIdx], prevGlyphSize);
        if (prevInk && ink) {
          const rightBearing = prevInk.width - prevInk.right;
          const afterPunct = closingMark.test(glyphs[prevVisibleIdx]);
          const desiredGap = isHanPunct ? hanSize * 0.06 : afterPunct ? hanSize * 0.24 : hanSize * 0.10;
          dx = desiredGap - rightBearing - ink.left;
        } else {
          dx = -hanSize * (isHanPunct ? 0.24 : hanAdvanceCorrection);
        }
      } else if (prevVisibleIdx >= 0 && !/^\s+$/u.test(glyphs[i - 1])) {
        dx = hanSize * 0.06;
      }
      const dyStep = desiredShift - currentDy;
      currentDy = desiredShift;
      const attrs = { 'font-size': gSize.toFixed(2), 'letter-spacing': 0 };
      if (Math.abs(dx) > 0.15) attrs.dx = dx.toFixed(2);
      if (Math.abs(dyStep) > 0.15) attrs.dy = dyStep.toFixed(2);
      label.append(svg('tspan', attrs, glyph));
      shifts.push(desiredShift);
      prevVisibleIdx = i;
      prevIsHan = isHan;
      prevGlyphSize = gSize;
      continue;
    }

    // Latin word characters & Latin punctuation stay grouped so cursive ligatures flow naturally.
    if (!latinRun) {
      const attrs = { 'font-size': size };
      if (currentDy !== 0) {
        attrs.dy = (-currentDy).toFixed(2);
        currentDy = 0;
      }
      latinRun = svg('tspan', attrs, '');
      label.append(latinRun);
    }
    latinRun.textContent += glyph;
    shifts.push(0);
    prevVisibleIdx = i;
    prevIsHan = false;
    prevGlyphSize = size;
  }
  return { glyphs, shifts };
}

// Reusable renderer for single-line / short captions using the exact same greeting font & alignment.
export function renderInkCaption(container, text, maxWidth) {
  container.replaceChildren();
  const value = (text ?? '').trim();
  if (!value) return;
  const mixed = han.test(value) && latinChar.test(value);
  const chinese = han.test(value) && !mixed;
  const baseSize = chinese ? 28 : 30;
  const root = svg('svg', { 'aria-hidden': 'true', class: 'ink-caption-svg' });
  const label = svg('text', {
    x: 0, y: 0, 'font-family': font, 'font-size': baseSize,
    class: 'ink-caption-text', 'xml:space': 'preserve',
  });
  root.append(label);
  container.append(root);
  const hanSize = chinese ? baseSize : Math.round(baseSize * 0.94);
  setAlignedRuns(label, value, baseSize, hanSize);
  const box = label.getBBox();
  const padX = Math.max(4, Math.ceil(baseSize * 0.16));
  const padY = Math.max(4, Math.ceil(baseSize * 0.14));
  const vbW = Math.max(10, box.width + padX * 2);
  const vbH = Math.max(10, box.height + padY * 2);
  root.setAttribute('viewBox', `${(box.x - padX).toFixed(1)} ${(box.y - padY).toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`);
  const displayScale = maxWidth ? Math.min(1, maxWidth / vbW) : 1;
  root.setAttribute('width', (vbW * displayScale).toFixed(1));
  root.setAttribute('height', (vbH * displayScale).toFixed(1));
}

function guidePath(glyph, medians) {
  const record = medians?.[glyph];
  if (record) {
    return record.map((stroke) => stroke.map(([x, y], i) => `${i ? 'L' : 'M'}${(x / 1024).toFixed(3)} ${((900 - y) / 1024).toFixed(3)}`).join(' '));
  }
  const base = glyph.normalize('NFD')[0];
  const latin = capitals[base] || guides[base?.toLowerCase()];
  if (latin) return latin.split(' M').map((part, i) => i ? `M${part}` : part);
  return ['M.05 .22Q.3 .26 .86 .23', 'M.12 .64Q.42 .61 .94 .69', 'M.35 .24L.50 .89'];
}

const duration = (glyph) => punctuation.test(glyph) ? 255 : han.test(glyph) ? 155 : /^\s+$/u.test(glyph) ? 32 : 71;
let ids = 0;

export class InkLetter {
  constructor(card) {
    this.viewport = card.querySelector('.letter-scroll');
    this.container = card.querySelector('.ink');
    this.accessible = card.querySelector('.letter-text');
    this.quill = card.querySelector('.ink-quill');
    this.id = ++ids;
    this.elapsed = Infinity;
    this.scrollTop = 0;
    this.lines = [];
    const observer = new ResizeObserver(() => this.layout());
    observer.observe(this.viewport);
    this.viewport.addEventListener('scroll', () => {
      this.scrollTop = this.viewport.scrollTop;
      if (this.tip && this.elapsed !== Infinity) this.placeQuill();
    }, { passive: true });
  }

  update(content, medians) {
    this.content = content;
    this.medians = medians;
    this.accessible.textContent = content.map(({ text }) => text).join('\n');
    this.layout(true);
  }

  layout(force = false) {
    const width = this.viewport.clientWidth - 3;
    if (!this.content || width < 100) return;
    this.viewportHeight = this.viewport.clientHeight;
    if (!force && width === this.width) {
      this.maxScroll = this.viewport.scrollHeight - this.viewportHeight;
      this.setElapsed(this.elapsed);
      return;
    }
    this.width = width;
    this.lines = [];
    this.container.replaceChildren();
    this.current = null;
    const root = svg('svg', { width, 'aria-hidden': 'true' });
    const defs = svg('defs');
    root.append(defs);
    const inkLayer = svg('g');
    root.append(inkLayer);
    this.container.append(root);
    const sizing = (text, role, fit) => {
      const title = role === 'title';
      // Mixed lines such as "Dear 小星," are set at the script size; their Han runs are scaled in place.
      const mixed = han.test(text) && /\p{Script=Latin}/u.test(text);
      const chinese = han.test(text) && !mixed;
      const family = font;
      const titleTracking = 0;
      let size = Math.min(chinese ? 39 : 40, width * (chinese ? .105 : .14)) + (role === 'from' ? 2 : 0);
      if (title) {
        const cap = 66;
        measure.font = `${cap}px ${family}`;
        const bounds = measure.measureText(text);
        size = cap * Math.min(1, (width - 22) /
          (Math.max(bounds.width, bounds.actualBoundingBoxRight) + cap * titleTracking * text.length));
      }
      size *= fit;
      const spacing = title ? size * titleTracking : chinese ? size * .02 : 0;
      const height = Math.round(size * (title ? 1.24 : chinese ? 1.32 : 1.25));
      let hanSize = Math.min(39, width * .105) * fit;
      if (role === 'to' && mixed) {
        // Keep mixed greetings like "Dear Noel 小星," cleanly on one line when feasible.
        measure.font = `${size}px ${family}`;
        const latinWidth = measure.measureText(text.replace(/[\p{Script=Han}，。、！？；：]/gu, '')).width;
        const hanCount = segments(text).filter((g) => han.test(g)).length;
        const estWidth = latinWidth + hanCount * hanSize * 0.92 + size * 0.6;
        if (estWidth > width - 16) {
          const shrink = Math.max(0.68, (width - 16) / estWidth);
          size *= shrink;
          hanSize *= shrink;
        }
      }
      return { title, family, size, height, spacing, chinese, mixed, hanSize,
        lines: title || (role === 'to' && mixed) ? [text] : wrapBalanced(text, width - 16, size, spacing, chinese) };
    };
    // Fit shorter letters in the viewport while keeping long letters readable and scrollable.
    let fit = 1;
    for (; fit > .5; fit *= .94) {
      let total = 8;
      for (const { text, role } of this.content) {
        if (!text) continue;
        const { title, height, lines } = sizing(text, role, fit);
        if (role === 'from') total += 11 * fit;
        for (const line of lines) total += line ? height : height * .65;
        if (title) total += 7 * fit;
        if (role === 'to') total += 6 * fit;
      }
      if (total <= this.viewportHeight) break;
    }
    let y = 0, timeline = 0;
    for (const { text, role } of this.content) {
      if (!text) continue;
      const { title, family, size, height, spacing, chinese, mixed, hanSize, lines } = sizing(text, role, fit);
      if (role === 'from') y += 11 * fit;
      for (const line of lines) {
        if (!line) {
          y += height * .65;
          timeline += 225;
          continue;
        }
        const id = `ink-${this.id}-${this.lines.length}`;
        const mask = svg('mask', { id, x: 0, y: y - 5, width, height: height + 15, maskUnits: 'userSpaceOnUse' });
        const completed = svg('rect', { x: 0, y: y - 5, width: 0, height: height + 15, fill: 'white' });
        const animated = svg('g', { fill: 'none', stroke: 'white', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
        mask.append(completed, animated);
        defs.append(mask);
        const baseline = y + size * .90;
        const alignGreeting = role === 'to' || mixed;
        const label = svg('text', { x: 8 + inkLeft(line, mixed && han.test(segments(line)[0]) ? hanSize : size), y: baseline, 'font-family': family,
          'font-size': size, 'letter-spacing': spacing, class: `ink-${role}`, mask: `url(#${id})`, 'xml:space': 'preserve' }, line);
        let alignedShifts;
        if (alignGreeting) {
          ({ shifts: alignedShifts } = setAlignedRuns(label, line, size, mixed ? hanSize : size));
        } else if (chinese) {
          label.setAttribute('dx', hanOffsets(line, size));
        }
        inkLayer.append(label);
        const letters = [];
        let offset = 0;
        const glyphList = segments(line);
        for (let gi = 0; gi < glyphList.length; gi++) {
          const glyph = glyphList[gi];
          const count = label.getNumberOfChars();
          const start = label.getStartPositionOfChar(Math.min(offset, count - 1))?.x ?? 8;
          const end = label.getEndPositionOfChar(Math.min(offset + glyph.length - 1, count - 1))?.x ?? start + size * .55;
          const glyphSize = mixed && han.test(glyph) ? hanSize : size;
          letters.push({ glyph, offset, start, end, size: glyphSize, shift: alignedShifts ? (alignedShifts[gi] ?? 0) : 0,
            from: timeline, duration: duration(glyph) });
          timeline += duration(glyph);
          offset += glyph.length;
        }
        this.lines.push({ label, completed, animated, letters, y, size, baseline, height, end: timeline, visible: -1, mask: id });
        y += height;
        timeline += 140;
      }
      if (title) y += 7 * fit;
      if (role === 'to') y += 6 * fit;
    }
    root.setAttribute('height', Math.max(18, y + 8));
    this.maxScroll = this.viewport.scrollHeight - this.viewportHeight;
    this.scrollTop = this.viewport.scrollTop;
    this.total = timeline;
    this.setElapsed(this.elapsed);
  }

  prepareGlyph(line, letter) {
    line.animated.replaceChildren();
    this.current = letter;
    this.paths = [];
    this.length = 0;
    if (!letter.glyph.trim()) return;
    const wide = han.test(letter.glyph);
    const span = Math.max(3, letter.end - letter.start);
    const size = letter.size ?? line.size;
    const x = letter.start - (wide ? 0 : size * .10);
    const width = span + (wide ? 0 : size * .24);
    const top = line.baseline + (letter.shift ?? 0) - size * (wide ? .88 : .74);
    const height = size * (wide ? 1 : .80);
    this.strokeBox = { x, top, width, height };
    let paths = guidePath(letter.glyph, this.medians);
    if (punctuation.test(letter.glyph)) paths = ['M.27 .71Q.68 .68 .64 .94'];
    for (const d of paths) {
      const path = svg('path', {
        d, transform: `translate(${x} ${top}) scale(${width} ${height})`,
        'stroke-width': wide ? .22 : .31, visibility: 'hidden',
      });
      line.animated.append(path);
      const length = Math.max(.01, path.getTotalLength());
      path.setAttribute('stroke-dasharray', `${length} ${length + .02}`);
      this.paths.push({ path, length });
      this.length += length;
    }
  }

  setElapsed(elapsed) {
    this.elapsed = elapsed;
    let active;
    for (const line of this.lines) {
      if (elapsed >= line.end) {
        if (line.visible !== line.letters.length) {
          line.completed.setAttribute('width', this.width);
          line.animated.replaceChildren();
          line.visible = line.letters.length;
          // A finished line needs no mask. Masked text is costly to rasterise each time the
          // letter returns after a burst.
          line.label.removeAttribute('mask');
          line.label.removeAttribute('visibility');
        }
        continue;
      }
      const index = line.letters.findIndex((letter) => elapsed < letter.from + letter.duration);
      const letter = line.letters[index];
      if (!letter) continue;
      const visible = elapsed >= letter.from ? index : -1;
      // Only the line being written carries a mask; lines still waiting stay hidden. Masking
      // the whole letter at once made the first rewrite after a regather drop two frames.
      const masked = visible >= 0 || index > 0;
      // Both finished and future lines are unmasked. On replay the latter must
      // be hidden again even though their mask attribute has not changed.
      if (masked !== line.label.hasAttribute('mask') || (!masked && !line.label.hasAttribute('visibility'))) {
        if (masked) {
          line.label.setAttribute('mask', `url(#${line.mask})`);
          line.label.removeAttribute('visibility');
        } else {
          line.label.removeAttribute('mask');
          line.label.setAttribute('visibility', 'hidden');
        }
      }
      if (visible !== line.visible) {
        line.completed.setAttribute('width', visible > 0 ? letter.start + line.size * .035 : 0);
        line.animated.replaceChildren();
        line.visible = visible;
      }
      if (visible >= 0 && !active) active = { line, letter };
    }
    if (!active) return;
    const { line, letter } = active;
    if (this.current !== letter) this.prepareGlyph(line, letter);
    let remaining = this.length * Math.min(1, (elapsed - letter.from) / letter.duration * 1.08);
    let stroke;
    for (const { path, length } of this.paths) {
      path.setAttribute('visibility', remaining > .001 ? 'visible' : 'hidden');
      path.setAttribute('stroke-dashoffset', Math.max(0, length - remaining));
      if (remaining > 0) stroke = { path, distance: Math.min(length, remaining) };
      remaining -= length;
    }
    if (!stroke) return;
    const local = stroke.path.getPointAtLength(stroke.distance);
    const { x, top, width, height } = this.strokeBox;
    if (!this.tip) this.quill.classList.add('is-writing');
    this.tip = { x: x + local.x * width, y: top + local.y * height };
    const follow = Math.min(this.maxScroll, Math.ceil(line.y + line.height - this.viewportHeight + 10));
    if (follow > this.scrollTop) {
      this.scrollTop = follow;
      this.viewport.scrollTop = follow;
    }
    this.placeQuill();
  }

  placeQuill() {
    this.quill.style.transform = `translate3d(${this.tip.x}px, ${this.tip.y - this.scrollTop}px, 0)`;
  }

  parkQuill() {
    this.tip = undefined;
    this.quill.classList.remove('is-writing');
  }

  start() {
    this.current = null;
    this.parkQuill();
    this.scrollTop = 0;
    this.viewport.scrollTop = 0;
    this.setElapsed(0);
  }

  finish() {
    this.setElapsed(Infinity);
    this.parkQuill();
  }
}

export async function readMedians(blob) {
  const { medians } = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return medians;
}

export function selectMedians(medians, texts) {
  return Object.fromEntries([...new Set(texts.join(''))].filter((glyph) => Object.hasOwn(medians, glyph))
    .map((glyph) => [glyph, medians[glyph]]));
}
