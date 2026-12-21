import assert from 'node:assert/strict';
import test from 'node:test';
import { handPose, HandTracking, PhotoSelection } from '../src/gestures.js';

function hand(pose, dx = 0, dy = 0) {
  const fingers = { palm: [0, 1, 2, 3], peace: [0, 1], point: [0], fist: [] }[pose];
  const p = (x, y, z = 0) => ({ x: x + dx, y: y + dy, z });
  const points = [p(.51, .79), p(.49, .69), p(.46, .666), p(.43, .642), p(.40, .618)];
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

function fixture() {
  const poses = [];
  const orbit = [];
  const scale = [];
  const losses = [];
  const tracking = new HandTracking({
    onPose: (pose) => poses.push(pose),
    onOrbit: (...delta) => orbit.push(delta),
    onScale: (ratio) => scale.push(ratio),
    onLost: () => losses.push(true),
  });
  const feed = (from, until, generate, selecting = false) => {
    for (let time = from; time <= until; time += 33) tracking.receive(generate(time), time, selecting, false);
  };
  return { tracking, feed, poses, orbit, scale, losses };
}

test('classifies the four poses and applies a one-shot dwell to still actions', () => {
  for (const pose of ['palm', 'peace', 'point', 'fist']) assert.equal(handPose(hand(pose)), pose);
  const { feed, poses } = fixture();
  feed(0, 132, () => [hand('palm')]);
  feed(165, 264, () => []);
  assert.deepEqual(poses, []);
  feed(297, 990, () => [hand('palm')]);
  feed(1023, 1485, () => [hand('peace')]);
  feed(1518, 1980, () => [hand('fist')]);
  assert.deepEqual(poses, ['palm', 'peace', 'fist']);
});

test('a moving palm orbits on both axes and only activates after settling', () => {
  const { feed, poses, orbit, scale } = fixture();
  feed(0, 792, (time) => [hand('palm', time * .00046, time * -.00022)]);
  assert.deepEqual(poses, []);
  assert.deepEqual(scale, []);
  assert.ok(orbit.length > 12);
  assert.ok(orbit.reduce((total, [dx]) => total + dx, 0) < -.26);
  assert.ok(orbit.every(([, dy]) => dy < 0));
  feed(825, 1122, () => [hand('palm', .364, -.174)]);
  assert.deepEqual(poses, []);
  feed(1155, 1320, () => [hand('palm', .364, -.174)]);
  assert.deepEqual(poses, ['palm']);
  feed(1353, 1848, (time) => [hand('palm', .364 - (time - 1353) * .00045, -.174)]);
  feed(1881, 2508, () => [hand('palm', .141, -.174)]);
  assert.deepEqual(poses, ['palm']);
});

test('two hands scale in both directions across hand order swaps and reanchor on changes', () => {
  const { feed, poses, orbit, scale } = fixture();
  feed(0, 231, () => [hand('peace')]);
  feed(264, 792, (time) => {
    const spread = .12 + (time - 264) * .00041;
    const pair = [hand('peace', -spread), hand('fist', spread)];
    return time % 2 ? pair : pair.reverse();
  });
  assert.ok(scale.length >= 6 && scale.every((ratio) => ratio > 1 && ratio < 1.15));
  feed(825, 1221, (time) => [hand('palm', -.333 + (time - 825) * .00041), hand('fist', .333 - (time - 825) * .00041)]);
  assert.ok(scale.at(-1) < 1);
  assert.deepEqual(poses, []);
  feed(1254, 1485, () => [hand('peace', .33)]);
  assert.deepEqual(poses, []);
  assert.deepEqual(orbit, []);
  feed(1518, 1749, () => [hand('peace', .33)]);
  assert.deepEqual(poses, ['peace']);
});

test('a moving fist gathers once and keeps turning in the same direction afterwards', () => {
  const { feed, poses, orbit } = fixture();
  const moving = t => [hand('fist', -.27 + t * .00055)];
  feed(0, 462, moving, true);
  assert.deepEqual(poses, ['fist']);
  const gathered = orbit.length;
  feed(495, 990, moving);
  assert.ok(orbit.length > gathered && orbit.slice(gathered).every(([dx]) => dx < 0));
  assert.deepEqual(poses, ['fist']);
});

test('a highlighted photo is consumed once and a palm after closing cannot reopen it', () => {
  const changes = [];
  const selection = new PhotoSelection(target => changes.push(target));
  const photo = { id: 2 };
  for (let t = 0; t <= 400; t += 40) selection.update(photo, t);
  selection.suspend(); // pointing changes into a palm
  assert.equal(selection.consume(), photo);
  selection.clear(); // fist or close button
  assert.equal(selection.consume(), null);
  assert.deepEqual(changes, [photo, null]);
  selection.update(photo, 600);
  assert.equal(selection.consume(), null, 'selecting again needs a fresh dwell');
});

test('a moving thumbnail can gain focus on a short pass without a brush stealing it', () => {
  const changes = [];
  const selection = new PhotoSelection(target => changes.push(target));
  const photo = {}, other = {};
  selection.update(other, 0);
  selection.update(null, 50);
  selection.update(photo, 100);
  selection.update(photo, 210);
  assert.deepEqual(changes, [photo]);
  selection.update(other, 300);
  selection.update(other, 450);
  assert.equal(selection.target, photo, 'switching takes a deliberate dwell');
  selection.update(other, 620);
  selection.suspend();
  assert.equal(selection.consume(), other);
  assert.equal(selection.consume(), null);
});

function pointAt(x, y) {
  const tip = hand('point')[8];
  return hand('point', x - tip.x, y - tip.y);
}

test('a naturally raised finger starts at centre and still reaches both edges on each axis', () => {
  const { tracking, feed } = fixture();
  feed(0, 99, () => [pointAt(.48, .16)], true);
  assert.deepEqual(tracking.frame(100, .016), { x: .5, y: .5 });
  feed(132, 132, () => [pointAt(.74, .02)], true);
  const topLeft = tracking.frame(280, .18);
  assert.ok(topLeft.x < .02 && topLeft.y < .02);
  feed(297, 297, () => [pointAt(.22, .51)], true);
  const bottomRight = tracking.frame(480, .2);
  assert.ok(bottomRight.x > .98 && bottomRight.y > .98);
});

test('a fingertip that stays high in the camera, as in a recorded hand, still reaches the photo ring', () => {
  // Recorded index fingertip: raised at y 0.16, then dipping only to y 0.27 to aim at a photo.
  const { tracking, feed } = fixture();
  feed(0, 99, () => [pointAt(.50, .16)], true);
  feed(132, 132, () => [pointAt(.42, .27)], true);
  const cursor = tracking.frame(400, .3);
  assert.ok(cursor.y > .6, `cursor reaches the lower half where the ring is, got ${cursor.y}`);
  assert.ok(cursor.x > .6 && cursor.x < .75, `mirrored x follows the finger, got ${cursor.x}`);
});

test('pointing again after a palm, a lost hand or a closed photo uses a fresh centre', () => {
  const { tracking, feed } = fixture();
  const centre = { x: .5, y: .5 };
  feed(0, 99, () => [pointAt(.48, .16)], true);
  feed(132, 165, () => [hand('palm')], true);
  feed(198, 198, () => [pointAt(.7, .3)], true);
  assert.deepEqual(tracking.frame(200, .016), centre);
  tracking.receive([], 220, true, false);
  feed(250, 349, () => [pointAt(.3, .21)], true);
  assert.deepEqual(tracking.frame(350, .016), centre);
  tracking.receive([pointAt(.6, .25)], 380, true, true);
  assert.equal(tracking.frame(385, .016), null);
  tracking.receive([pointAt(.5, .42)], 400, true, false);
  assert.deepEqual(tracking.frame(405, .016), centre);
});

test('pointing reserves the cursor, interpolates on render frames and clears on tracking loss', () => {
  const { tracking, feed, poses, orbit, losses } = fixture();
  feed(0, 99, () => [hand('point')], true);
  const first = { ...tracking.frame(100, .016) };
  feed(132, 132, () => [hand('point', .17, .11)], true);
  const positions = [136, 143, 150, 157].map((time) => ({ ...tracking.frame(time, .007) }));
  assert.ok(first.x > positions[0].x && positions[0].x > positions[1].x && positions[1].x > positions[3].x);
  assert.ok(first.y < positions[0].y && positions[0].y < positions[1].y && positions[1].y < positions[3].y);
  assert.deepEqual(orbit, []);
  assert.deepEqual(poses, []);
  assert.equal(tracking.frame(800, .016), null);
  assert.equal(losses.length, 1);
  feed(810, 843, () => [hand('point')], true);
  assert.equal(tracking.frame(849, .016), null);
});
