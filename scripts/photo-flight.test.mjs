import assert from 'node:assert/strict';
import test from 'node:test';
import { PhotoFlight, photoFrame, photoSize } from '../src/photo-flight.js';

const start = { x: 142, y: 213, scale: 1.2, tilt: -19, opacity: .67 };
const moving = { x: 72, y: 138, scale: .52, tilt: 11, opacity: .82 };
const target = { width: 600, height: 400, x: 450, y: 350 };

test('open from the actual orb, ease to the centre and reveal the caption only on arrival', () => {
  const flight = new PhotoFlight();
  assert.equal(flight.phase, 'closed');
  flight.open(start, 100);
  const first = photoFrame(flight.sample(100, start), target);
  assert.equal(first.x, start.x);
  assert.equal(first.tilt, start.tilt);
  assert.equal(first.outerWidth, 90 * start.scale);
  assert.equal(first.innerHeight, 74 * start.scale);
  assert.equal(first.opacity, start.opacity);
  const middle = flight.sample(450, moving);
  assert.ok(middle.amount > .5 && middle.amount < 1);
  assert.equal(middle.orb.x, start.x);
  assert.equal(flight.phase, 'opening');
  const full = photoFrame(flight.sample(800, moving), target);
  assert.equal(flight.phase, 'open');
  assert.equal(full.x, target.x);
  assert.equal(full.y, target.y);
  assert.equal(full.innerWidth, target.width);
  assert.equal(full.innerHeight, target.height);
  assert.equal(full.tilt, 0);
});

test('a return follows a moving, tilting and shrinking orb all the way to contact', () => {
  const flight = new PhotoFlight();
  flight.open(start, 0);
  flight.sample(700, moving);
  flight.close(1000);
  assert.equal(flight.phase, 'closing');
  assert.equal(flight.sample(1000, moving).amount, 1);
  const halfway = photoFrame(flight.sample(1350, moving), target);
  assert.ok(halfway.x > moving.x && halfway.x < target.x);
  flight.close(1400);
  const landing = photoFrame(flight.sample(1700, moving), target);
  assert.equal(flight.phase, 'closed');
  assert.equal(landing.x, moving.x);
  assert.equal(landing.y, moving.y);
  assert.equal(landing.tilt, moving.tilt);
  assert.equal(landing.innerWidth, 74 * moving.scale);
  assert.equal(landing.outerHeight, 90 * moving.scale);
});

test('closing before arrival reverses the current frame without jumping to a new anchor', () => {
  const flight = new PhotoFlight();
  flight.open(start, 0);
  const before = photoFrame(flight.sample(140, moving), target);
  flight.close(140);
  assert.deepEqual(photoFrame(flight.sample(140, moving), target), before);
  flight.sample(840, moving);
  assert.equal(flight.phase, 'closed');
});

test('reduced motion skips the flight both ways', () => {
  const flight = new PhotoFlight(true);
  flight.open(start, 10);
  assert.equal(flight.sample(10, moving).amount, 1);
  assert.equal(flight.phase, 'open');
  flight.close(20);
  assert.equal(flight.sample(20, moving).amount, 0);
  assert.equal(flight.phase, 'closed');
});

test('full photos preserve aspect ratio, fit the screen and leave room below for the caption and controls', () => {
  for (const [w, h] of [[390, 844], [844, 390], [1440, 900], [320, 568]]) {
    for (const ratio of [.5, 1, 1.5, 3]) {
      const size = photoSize(w, h, ratio);
      assert.ok(Math.abs(size.width / size.height - ratio) < .0001);
      assert.ok(size.width <= w - 32);
      assert.ok(size.y - size.height / 2 > 8);
      assert.ok(size.y + size.height / 2 + 110 <= h);
      assert.equal(size.x, w / 2);
    }
  }
});
