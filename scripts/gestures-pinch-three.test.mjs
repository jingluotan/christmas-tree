import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyHand, handPose, HandTracking, pinchFactor, pinchScale, pinchSpan, SCALE_RANGE, scoreHand,
} from '../src/gestures.js';

// Thumb tip positions: resting beside the index knuckle, out in an L, and closed toward the index tip.
const THUMBS = {
  tucked: [[.49, .69], [.46, .666], [.43, .642], [.40, .618]],
  out: [[.47, .73], [.40, .71], [.33, .695], [.27, .68]],
  closed: [[.47, .73], [.41, .68], [.36, .59], [.33, .50]],
};
const FINGERS = { palm: [0, 1, 2, 3], three: [0, 1, 2], peace: [0, 1], point: [0], pinch: [0], fist: [] };

function hand(pose, { thumb = pose === 'pinch' ? 'out' : 'tucked', dx = 0, dy = 0, mix = 0 } = {}) {
  const fingers = FINGERS[pose];
  const p = (x, y, z = 0) => ({ x: x + dx, y: y + dy, z });
  // mix blends the thumb from `out` (0) to `closed` (1) for pinch travel.
  const from = THUMBS[thumb];
  const to = THUMBS.closed;
  const points = [p(.51, .79), ...from.map(([x, y], i) => p(x + (to[i][0] - x) * mix, y + (to[i][1] - y) * mix))];
  for (const [index, [x, y]] of [[.40, .605], [.48, .56], [.55, .572], [.62, .612]].entries()) {
    points.push(p(x, y));
    if (fingers.includes(index)) {
      for (const segment of [1, 2, 3]) points.push(p(x + (index - 1.3) * .009 * segment, y - segment * .082));
    } else {
      points.push(p(x, y - .042, -.025), p(x, y - .007, -.06), p(x, y + .036, -.025));
    }
  }
  return points;
}

function fixture(options = {}) {
  const log = { poses: [], orbit: [], scale: [], pinch: [], released: [], losses: 0 };
  const tracking = new HandTracking({
    onPose: (pose) => log.poses.push(pose),
    onOrbit: (...delta) => log.orbit.push(delta),
    onScale: (ratio) => log.scale.push(ratio),
    onLost: () => { log.losses++; },
    onPinch: (factor, started) => log.pinch.push(started ? 'start' : factor),
    onRelease: (pose) => log.released.push(pose),
    ...options,
  });
  const feed = (from, until, generate, selecting = false) => {
    for (let time = from; time <= until; time += 33) tracking.receive(generate(time), time, selecting, false);
  };
  return { tracking, feed, log };
}

test('classifier separates pinch, point, peace, three, palm and fist', () => {
  for (const pose of Object.keys(FINGERS)) assert.equal(handPose(hand(pose)), pose, pose);
  // A thumb that sticks out only changes one-finger poses; peace, three and palm ignore it.
  assert.equal(handPose(hand('point', { thumb: 'out' })), 'pinch');
  for (const pose of ['peace', 'three', 'palm']) assert.equal(handPose(hand(pose, { thumb: 'out' })), pose);
  // Pinch needs the thumb clearly out: a resting thumb beside the index stays a point.
  assert.equal(handPose(hand('pinch', { thumb: 'tucked' })), 'point');
});

test('every pose has a score and at most one of them passes 0.5', () => {
  for (const pose of Object.keys(FINGERS)) {
    const scores = scoreHand(hand(pose));
    assert.deepEqual(Object.keys(scores).sort(), ['fist', 'palm', 'peace', 'pinch', 'point', 'three']);
    const passing = Object.entries(scores).filter(([, score]) => score > .5).map(([name]) => name);
    assert.deepEqual(passing, [pose]);
    assert.equal(classifyHand(hand(pose)).score, scores[pose]);
  }
});

test('pinch gap maps to a clamped zoom with a deadzone and symmetric response', () => {
  assert.equal(pinchFactor(1, 1), 1);
  assert.equal(pinchFactor(1, 1.05), 1);
  assert.equal(pinchFactor(1, .96), 1);
  assert.ok(pinchFactor(1, 1.5) > 1 && pinchFactor(1, 2) > pinchFactor(1, 1.5));
  assert.ok(pinchFactor(1, .6) < 1 && pinchFactor(1, .4) < pinchFactor(1, .6));
  assert.ok(Math.abs(pinchFactor(.5, 1.2) * pinchFactor(1.2, .5) - 1) < 1e-9);
  // Square-root response: doubling the gap is about 1.38x, not 2x.
  assert.ok(Math.abs(pinchFactor(1, 2) - Math.exp((Math.log(2) - .06) * .5)) < 1e-9);
  assert.equal(pinchScale(1, 1, 1), 1);
  assert.equal(pinchScale(1.2, .3, 3), SCALE_RANGE[1]);
  assert.equal(pinchScale(.8, 2, .2), SCALE_RANGE[0]);
  assert.ok(pinchScale(1, 1.5, .66) < 1 && pinchScale(1, .66, 1.5) > 1);
  // The gap is measured in palm lengths, so a hand nearer the camera keeps the same gap.
  const near = hand('pinch').map(({ x, y, z }) => ({ x: .5 + (x - .5) * 1.6, y: .5 + (y - .5) * 1.6, z }));
  assert.ok(Math.abs(pinchSpan(near) - pinchSpan(hand('pinch'))) < 1e-9);
});

test('phone pinch zooms both ways, never rotates and hands back to other poses', () => {
  const { feed, log } = fixture({ pinch: true });
  feed(0, 330, () => [hand('pinch')]);
  assert.deepEqual(log.pinch, ['start']);
  // Close thumb onto the index: zoom out, smoothly and monotonically, while drifting sideways.
  feed(363, 1023, (t) => [hand('pinch', { mix: Math.min(1, (t - 363) / 500), dx: (t - 363) * .00012 })]);
  const closing = log.pinch.slice(1);
  assert.ok(closing.length >= 5);
  assert.ok(closing.every((factor, i) => factor < 1 && (i === 0 || factor < closing[i - 1])));
  assert.ok(closing.at(-1) < .75);
  // Open again: back past the starting zoom.
  feed(1056, 1716, (t) => [hand('pinch', { mix: Math.max(0, 1 - (t - 1056) / 500), dx: .079 })]);
  assert.ok(log.pinch.at(-1) > .97);
  assert.deepEqual(log.orbit, []);
  assert.deepEqual(log.poses, []);
  // A fist ends the pinch and still fires gather.
  feed(1749, 2310, () => [hand('fist', { dx: .079 })]);
  assert.equal(log.pinch.at(-1), null);
  assert.deepEqual(log.poses, ['fist']);
  // One-hand rotate still works once the pinch is over.
  feed(2343, 2900, (t) => [hand('palm', { dx: .079 + (t - 2343) * .0004 })]);
  assert.ok(log.orbit.length > 4);
});

test('a steady pinch with tremor does not zoom, and a passing pinch does not start one', () => {
  const { feed, log } = fixture({ pinch: true });
  feed(0, 1320, (t) => [hand('pinch', { mix: .04 + .03 * Math.sin(t / 40), dy: .004 * Math.sin(t / 25) })]);
  assert.deepEqual(log.pinch, ['start']);
  const second = fixture({ pinch: true });
  second.feed(0, 0, () => [hand('pinch')]);
  second.feed(33, 400, () => [hand('palm')]);
  assert.deepEqual(second.log.pinch, []);
});

test('desktop treats a pinch hand as pointing and keeps two-hand zoom', () => {
  const { tracking, feed, log } = fixture();
  feed(0, 660, () => [hand('pinch')], true);
  assert.deepEqual(log.pinch, []);
  assert.deepEqual(log.poses, []);
  assert.ok(tracking.frame(670, .016));
  feed(700, 1300, (t) => [hand('fist', { dx: -.15 - (t - 700) * .0003 }), hand('fist', { dx: .15 + (t - 700) * .0003 })]);
  assert.ok(log.scale.length > 3 && log.scale.every((ratio) => ratio > 1));
});

test('three fingers show the card once, and any other pose held hides it', () => {
  const { feed, log } = fixture({ pinch: true });
  feed(0, 495, () => [hand('three')]);
  assert.deepEqual(log.poses, ['three']);
  feed(528, 1188, () => [hand('three')]);
  assert.deepEqual(log.released, []);
  // Curling passes through peace for a moment: that must not fire heart.
  feed(1221, 1287, () => [hand('peace')]);
  feed(1320, 1815, () => [hand('fist')]);
  assert.deepEqual(log.poses, ['three', 'fist']);
  assert.deepEqual(log.released, ['three']);
  // Show it again (which releases the fist); the hand leaving keeps it up; an unrecognised
  // hand shape hides it.
  feed(1848, 2343, () => [hand('three')]);
  feed(2376, 2700, () => []);
  assert.deepEqual(log.released, ['three', 'fist']);
  const odd = hand('palm');
  for (const i of [6, 7, 8]) odd[i] = { ...odd[i], y: odd[i].y + .1 };
  assert.equal(handPose(odd), null);
  feed(2733, 3300, () => [odd]);
  assert.deepEqual(log.poses, ['three', 'fist', 'three']);
  assert.deepEqual(log.released, ['three', 'fist', 'three']);
});

test('the shown card survives a camera stall but not the camera being turned off', () => {
  const { tracking, feed, log } = fixture({ pinch: true });
  feed(0, 495, () => [hand('three')]);
  // No results for over a second: tracking is lost, the latch is kept.
  tracking.frame(1600, .016);
  assert.equal(log.losses, 1);
  feed(1650, 2200, () => [hand('palm')]);
  assert.deepEqual(log.released, ['three']);
  feed(2233, 2700, () => [hand('three')]);
  assert.deepEqual(log.released, ['three', 'palm']);
  tracking.stop();
  feed(2800, 3400, () => [hand('fist')]);
  assert.deepEqual(log.released, ['three', 'palm']);
});

test('three fingers rest on the slow phone cadence too', () => {
  const { tracking, log } = fixture({ pinch: true });
  let now = 0;
  for (; now < 700; now += 140) tracking.receive([hand('three')], now, false, false);
  assert.deepEqual(log.poses, ['three']);
  for (; now < 1400; now += 140) tracking.receive([hand('fist')], now, false, false);
  assert.deepEqual(log.released, ['three']);
});
