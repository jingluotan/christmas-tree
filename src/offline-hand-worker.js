import { createHandDetector } from './hand-model.js';

let detector;

const logError = console.error.bind(console);
console.error = (message, ...args) => {
  if (message === 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') console.info(message, ...args);
  else logError(message, ...args);
};

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      // MediaPipe needs a WebGL canvas even when its inference delegate is CPU.
      detector = await createHandDetector(data.assets, new OffscreenCanvas(1, 1));
      self.postMessage({ type: 'ready' });
    } catch {
      self.postMessage({ type: 'error', phase: 'init' });
    }
    return;
  }

  const { bitmap, time } = data;
  try {
    const start = performance.now();
    const result = detector.detectForVideo(bitmap, time);
    self.postMessage({ type: 'frame', hands: result.landmarks, ms: performance.now() - start, time });
  } catch {
    self.postMessage({ type: 'error', phase: 'frame' });
  } finally {
    bitmap.close();
  }
};
