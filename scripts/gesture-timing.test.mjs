import assert from 'node:assert/strict';
import test from 'node:test';
import { CameraSession } from '../src/camera.js';
import { HandTracking, handPose, classifyHand } from '../src/gestures.js';

const xs = { 5: 0.44, 9: 0.5, 13: 0.56, 17: 0.62 };
function hand(open) {
  const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8, z: 0 }));
  for (let i = 1; i <= 4; i += 1) points[i] = { x: 0.4 - i * 0.02, y: 0.75 - i * 0.03, z: 0 };
  for (const [base, x] of Object.entries(xs)) {
    const ys = open ? [0.6, 0.5, 0.45, 0.4] : [0.6, 0.52, 0.56, 0.62];
    ys.forEach((y, step) => { points[Number(base) + step] = { x, y, z: 0 }; });
  }
  return points;
}

test('synthetic hands classify as palm and fist', () => {
  assert.equal(handPose(hand(true)), 'palm');
  assert.equal(handPose(hand(false)), 'fist');
});

for (const interval of [33, 100, 250, 400]) {
  test(`a held pose fires at one result every ${interval} ms`, () => {
    const fired = [];
    const tracking = new HandTracking({ onPose: (pose) => fired.push(pose), onOrbit() {}, onScale() {}, onLost() {} });
    let now = 1000;
    const feed = (open, ms) => {
      for (const end = now + ms; now < end; now += interval) tracking.receive([hand(open)], now, false, false);
    };
    feed(true, 1600);
    feed(false, 1600);
    assert.deepEqual(fired, ['palm', 'fist']);
  });
}

test('the display loop cannot expire a continuously tracked hand while inference takes 410 ms', (t) => {
  const fired = [];
  globalThis.document = { hidden: false };
  t.after(() => { delete globalThis.document; });
  const tracking = new HandTracking({ onPose: (pose) => fired.push(pose), onOrbit() {}, onScale() {}, onLost() {} });
  const session = new CameraSession({}, null, () => {}, (hands, time) => tracking.receive(hands, time, false, false));
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  for (let i = 0; i < 12; i++) {
    session.deliver([hand(i < 6)], now - 410, 400);
    for (let dt = 0; dt < 440; dt += 16) tracking.frame(now + dt, .016);
    now += 440;
  }
  assert.deepEqual(fired, ['palm', 'fist']);
});

test('a borderline finger changes the geometric score without changing handedness', () => {
  const open = hand(true);
  const score = classifyHand(open).score;
  open[7].y = .485;
  open[8].y = .47;
  const result = classifyHand(open);
  assert.equal(result.pose, 'palm');
  assert.ok(result.score >= .5 && result.score < score);
});
