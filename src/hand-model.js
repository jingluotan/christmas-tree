import { HandLandmarker } from '@mediapipe/tasks-vision';

export async function createHandDetector({ loader, wasm, model, modelFile }, canvas) {
  // Blob is structured-cloned to the worker without copying a large JS buffer.
  const source = modelFile ? { modelAssetBuffer: new Uint8Array(await modelFile.arrayBuffer()) } : { modelAssetPath: model };
  return HandLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: wasm }, {
    baseOptions: { ...source, delegate: 'CPU' },
    canvas,
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: .55,
    minHandPresenceConfidence: .55,
    minTrackingConfidence: .55,
  });
}
