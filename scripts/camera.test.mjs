import assert from 'node:assert/strict';
import test from 'node:test';
import { CameraSession } from '../src/camera.js';
import { handSource, visionPaths, wasmSimd } from '../src/assets.js';

test('the runtime probe selects paired loader/binary paths with a scalar fallback', async () => {
  assert.equal(wasmSimd(), true); // Node 22
  const site = { url: (path) => path };
  for (const supported of [true, false]) {
    const { models } = await handSource(site, supported);
    assert.deepEqual(models.map((m) => m.simd), supported ? [true, false] : [false]);
    for (const m of models) {
      assert.equal(m.loader, m.simd ? visionPaths.simdLoader : visionPaths.loader);
      assert.equal(m.wasm, m.loader.replace(/\.js$/, '.wasm'));
    }
  }
});

test('closing during the permission prompt stops a late stream without touching the next session', async () => {
  const next = {};
  const video = { setAttribute() {}, srcObject: next };
  const session = new CameraSession(video);
  let stopped = 0;
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  globalThis.window = { isSecureContext: true };
  navigator.mediaDevices = { getUserMedia: () => promise };
  try {
    const start = session.start();
    session.stop();
    resolve({ getTracks: () => [{ stop() { stopped++; } }] });
    await start;
    assert.equal(stopped, 1);
    assert.equal(video.srcObject, next);
    assert.ok(video.muted && video.playsInline);
  } finally {
    delete globalThis.window;
    delete navigator.mediaDevices;
  }
});

test('only the owner closes a bitmap after transfer, rejection or cancellation', async () => {
  try {
    for (const scenario of ['sent', 'rejected', 'cancelled']) {
      const session = new CameraSession({});
      const closed = [];
      const bitmap = { close: () => closed.push('sender') };
      globalThis.createImageBitmap = async () => bitmap;
      session.nextBackend = () => { session.retried = true; };
      session.attempts = [];
      const worker = session.worker = {
        terminate() {},
        postMessage(message, transfer) {
          assert.equal(message.bitmap, bitmap);
          assert.deepEqual(transfer, [bitmap]);
          if (scenario === 'rejected') throw new Error('transfer failed');
          closed.push('worker');
        },
      };
      const send = session.sendFrame(worker, 10);
      if (scenario === 'cancelled') session.stop();
      await send;
      assert.deepEqual(closed, [scenario === 'sent' ? 'worker' : 'sender']);
      assert.equal(!!session.retried, scenario === 'rejected');
    }
  } finally { delete globalThis.createImageBitmap; }
});

test('no stale or hidden results reach the scene', (t) => {
  const received = [];
  globalThis.document = { hidden: false };
  t.after(() => { delete globalThis.document; });
  t.mock.method(performance, 'now', () => 2000);
  const camera = new CameraSession({}, null, () => {}, (_, time) => received.push(time));
  camera.staleCount = 0;
  camera.deliver([], 1010, 990);
  document.hidden = true;
  camera.deliver([], 1950, 50);
  document.hidden = false;
  camera.deliver([], 1590, 410);
  assert.deepEqual(received, [2000]);
});
