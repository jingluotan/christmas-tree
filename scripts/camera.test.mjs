import assert from 'node:assert/strict';
import test from 'node:test';
import { CameraSession } from '../src/camera.js';
import { handSource, visionPaths, wasmSimd } from '../src/assets.js';
import { t as translate } from '../src/gift-data.js';

test('web camera messages offer alternatives without launcher or archive instructions', () => {
  for (const lang of ['zh', 'en']) {
    const message = translate(lang, 'cameraModelError');
    assert.doesNotMatch(message + translate(lang, 'cameraUnsupported'), /ZIP|extract|launcher|解压|启动器/i);
    assert.match(message, /refresh|刷新/i);
    assert.match(message, /mouse and touch|鼠标和触屏/i);
  }
});

test('direct file gifts offer offline launcher steps before camera or network access', async t => {
  globalThis.window = { location: { protocol: 'file:' }, isSecureContext: false };
  t.after(() => { delete globalThis.window; });
  const states = [];
  const camera = new CameraSession({}, null, state => states.push(state));
  await camera.start();
  assert.deepEqual(states, ['cameraFile']);
  for (const language of ['zh', 'en']) {
    assert.match(translate(language, states[0]), /ZIP.*Everlight\.exe.*Everlight\.app/);
  }
});

function modelSession(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const states = [];
  const camera = new CameraSession({}, null, state => states.push(state));
  camera.source = { models: [{ model: 'hand.task', simd: true }] };
  camera.attempts = [{ thread: 'worker', model: camera.source.models[0] }];
  t.after(() => camera.stop());
  return { camera, states };
}

test('the shared model download backs off, retries only the missing file and releases it on stop', async t => {
  const { camera } = modelSession(t);
  let requests = 0, signal;
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    requests++;
    signal = options.signal;
    if (requests === 1) return new Response(null, { status: 503 });
    return new Response('ok');
  });
  let loaded;
  camera.nextBackend = () => { loaded = camera.modelFile; };
  await camera.loadModel();
  t.mock.timers.tick(500);
  assert.equal(requests, 1);
  t.mock.timers.tick(1000);
  await new Promise(setImmediate);
  assert.equal(requests, 2);
  assert.equal(loaded.size, 2);
  t.mock.timers.tick(30000);
  assert.equal(signal.aborted, false);
  camera.stop();
  assert.equal(camera.modelFile, undefined);
});

test('stalled requests time out, and cancellation also stops a scheduled retry', async t => {
  const { camera, states } = modelSession(t);
  let aborted = 0;
  t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => { aborted++; reject(signal.reason); });
  }));
  const loading = camera.loadModel();
  t.mock.timers.tick(30000);
  await loading;
  assert.equal(aborted, 1);
  camera.stop();
  t.mock.timers.tick(90000);
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(states, []);
});

test('a persistent model outage ends after two retries without fetching alternate runtimes', async t => {
  const { camera, states } = modelSession(t);
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline'); });
  await camera.loadModel();
  for (const delay of [1000, 2000]) {
    t.mock.timers.tick(delay);
    await new Promise(setImmediate);
  }
  assert.equal(fetch.mock.callCount(), 3);
  assert.deepEqual(states, ['cameraModelError']);
  assert.equal(camera.closed, true);
});

test('a stalled WASM worker retries the same variant and ignores late success after cancellation', async t => {
  const { camera, states } = modelSession(t);
  const workers = [];
  globalThis.Worker = class {
    constructor() { workers.push(this); }
    addEventListener(type, handler) { this[type] = handler; }
    postMessage({ assets }) { this.assets = assets; }
    terminate() { this.terminated = true; }
  };
  t.after(() => { delete globalThis.Worker; });
  camera.modelFile = new Blob(['shared task']);
  await camera.nextBackend();
  t.mock.timers.tick(25000);
  assert.ok(workers[0].terminated);
  assert.equal(workers.length, 1);
  t.mock.timers.tick(800);
  assert.equal(workers.length, 2);
  assert.equal(workers[1].assets.modelFile, camera.modelFile);
  assert.equal(workers[1].assets.simd, true);
  camera.stop();
  for (const worker of workers) worker.message({ data: { type: 'ready' } });
  t.mock.timers.tick(60000);
  assert.deepEqual(states, []);
  assert.equal(workers.length, 2);
});

test('one deadline bounds model setup even if resolving the asset URLs hangs', async t => {
  const { camera, states } = modelSession(t);
  let stopped = false;
  const track = { addEventListener() {}, removeEventListener() {}, stop() { stopped = true; } };
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  globalThis.window = { isSecureContext: true };
  navigator.mediaDevices = { getUserMedia: async () => stream };
  t.after(() => { delete globalThis.window; delete navigator.mediaDevices; });
  camera.video = { setAttribute() {}, play() {}, pause() {} };
  let resolve;
  camera.resolveSource = () => new Promise(done => { resolve = done; });
  const start = camera.start();
  await new Promise(setImmediate);
  t.mock.timers.tick(65000);
  assert.equal(stopped, true);
  assert.deepEqual(states, ['cameraModelError']);
  resolve(camera.source);
  await start;
});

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
