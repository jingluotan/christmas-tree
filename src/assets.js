export const fontPaths = {
  'DM Sans': 'fonts/dm-sans.woff2',
  'Cormorant': 'fonts/cormorant.woff2',
  'Great Vibes': 'fonts/great-vibes.woff2',
  'Slide Xia Xing': 'fonts/slide-xia-xing.ttf',
};
export const mediansPath = 'fonts/hanzi-medians.bin';
export const visionPaths = {
  worker: 'vision/offline-worker.js',
  loader: 'vision/vision_wasm_nosimd_internal.js',
  wasm: 'vision/vision_wasm_nosimd_internal.wasm',
  model: 'vision/hand_landmarker.task',
  // Chrome 91+, Safari 16.4+ and current WebViews run the SIMD build, several times faster.
  simdLoader: 'vision/vision_wasm_internal.js',
  simdWasm: 'vision/vision_wasm_internal.wasm',
};

// The smallest module using a v128 instruction; validate() fails where WebAssembly SIMD is missing.
const SIMD_PROBE = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
export function wasmSimd() {
  try {
    return WebAssembly.validate(SIMD_PROBE);
  } catch {
    return false;
  }
}

// Same classic worker in the studio, on Pages and in launcher/phone exports.
export async function handSource(assets, supported) {
  const worker = await assets.url(visionPaths.worker);
  const model = await assets.url(visionPaths.model);
  const models = await Promise.all((supported ? [true, false] : [false]).map(async (simd) => ({
    simd, model,
    loader: await assets.url(simd ? visionPaths.simdLoader : visionPaths.loader),
    wasm: await assets.url(simd ? visionPaths.simdWasm : visionPaths.wasm),
  })));
  return { worker, models };
}
export const licensePaths = [
  'fonts/dmsans-OFL.txt', 'fonts/cormorantgaramond-OFL.txt',
  'licenses/slidefont-ofl.txt', 'licenses/greatvibes.txt',
  'licenses/three.txt', 'licenses/mediapipe.txt', 'licenses/arphic.txt', 'licenses/cc0.txt', 'licenses/go.txt',
];

export async function loadFonts(assets) {
  return Promise.allSettled(Object.entries(fontPaths).map(async ([family, path]) => {
    const url = await assets.url(path);
    if (!url) return;
    const face = new FontFace(family, `url("${url}")`);
    document.fonts.add(await face.load());
  }));
}

export function folderAssets(embedded, paths) {
  const urls = new Map();

  async function url(path) {
    if (!embedded[path]) return new URL(paths[path] ?? path, document.baseURI).href;
    if (!urls.has(path)) {
      const { data, mime } = embedded[path];
      const bytes = Uint8Array.fromBase64?.(data) ?? Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      urls.set(path, URL.createObjectURL(new Blob([bytes], { type: mime })));
    }
    return urls.get(path);
  }

  return { url, offline: true };
}
