let detector;

// The WASM runtime routes this informational delegate message through stderr.
const logError = console.error.bind(console);
console.error = (message, ...args) => {
  if (message === 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') console.info(message, ...args);
  else logError(message, ...args);
};

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      const { FilesetResolver, HandLandmarker } = await import('./vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('./', self.location.href).href.replace(/\/$/, ''));
      detector = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: new URL('./hand_landmarker.task', self.location.href).href, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      self.postMessage({ type: 'ready' });
    } catch {
      self.postMessage({ type: 'error' });
    }
    return;
  }

  const { bitmap, time } = data;
  try {
    const result = detector.detectForVideo(bitmap, time);
    self.postMessage({ type: 'frame', hands: result.landmarks, time });
  } catch {
    self.postMessage({ type: 'error' });
  } finally {
    bitmap.close();
  }
};
