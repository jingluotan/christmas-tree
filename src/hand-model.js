import { HandLandmarker } from '@mediapipe/tasks-vision';

export function createHandDetector({ loader, wasm, model }, canvas) {
  return HandLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: wasm }, {
    baseOptions: { modelAssetPath: model, delegate: 'CPU' },
    canvas,
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: .55,
    minHandPresenceConfidence: .55,
    minTrackingConfidence: .55,
  });
}
