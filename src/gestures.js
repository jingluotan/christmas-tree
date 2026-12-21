const HOLD_MS = 300;
// Slow inference (a few frames a second) still needs two agreeing samples, not three or four.
const SLOW_HOLD_MS = 180;
const SLOW_INTERVAL = 110;
// A gap this long between results means the hand left or the camera paused, not a slow CPU.
const GAP_MS = 650;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function straightness(a, b, c) {
  const firstX = b.x - a.x;
  const firstY = b.y - a.y;
  const firstZ = (b.z ?? 0) - (a.z ?? 0);
  const secondX = c.x - b.x;
  const secondY = c.y - b.y;
  const secondZ = (c.z ?? 0) - (b.z ?? 0);
  const length = Math.hypot(firstX, firstY, firstZ) * Math.hypot(secondX, secondY, secondZ);
  return length ? (firstX * secondX + firstY * secondY + firstZ * secondZ) / length : -1;
}

// Thumb tip distance from the index knuckle, in palm lengths. A tucked or resting thumb sits
// within about 0.3; an L-shaped thumb is 0.6 or more away.
const THUMB_OUT = 0.5;
// Once a pinch is running, it survives the thumb closing onto the index tip down to this reach.
const THUMB_KEEP = 0.3;

function fingerMargins(hand, palmLength) {
  const wrist = hand[0];
  return [5, 9, 13, 17].map((base) => {
    const [mcp, pip, dip, tip] = hand.slice(base, base + 4);
    return Math.min(straightness(mcp, pip, tip) - 0.54, straightness(pip, dip, tip) - 0.36,
      (distance(wrist, tip) - distance(wrist, pip)) / palmLength - 0.12);
  });
}

// Geometry scores for every pose: 0.5 + the weakest signed margin above that pose's decision
// boundaries, so 0.5 is on the boundary and 1 is a clear match. These are not probabilities.
// The poses are mutually exclusive: at most one scores above 0.5.
export function scoreHand(hand) {
  if (!hand || hand.length !== 21) return null;
  const palmWidth = distance(hand[5], hand[17]);
  const palmLength = distance(hand[0], hand[9]);
  if (palmLength < 0.025) return null;
  const margins = fingerMargins(hand, palmLength);
  const [index, middle, ring, little] = margins;
  const spread = distance(hand[8], hand[12]) / Math.max(palmWidth, 1e-6) - 0.29;
  const thumb = distance(hand[4], hand[5]) / palmLength - THUMB_OUT;
  const curled = [8, 12, 16, 20].map((tip) => 0.9 - distance(hand[tip], hand[9]) / palmLength);
  const margin = {
    palm: Math.min(index, middle, ring, little),
    three: Math.min(index, middle, ring, -little),
    peace: Math.min(index, middle, -ring, -little, spread),
    point: Math.min(index, -middle, -ring, -little, -thumb),
    pinch: Math.min(index, -middle, -ring, -little, thumb),
    fist: Math.min(-Math.max(...margins), ...curled),
  };
  const scores = {};
  for (const [pose, value] of Object.entries(margin)) scores[pose] = clamp(0.5 + value);
  return scores;
}

export function classifyHand(hand) {
  const scores = scoreHand(hand);
  if (!scores) return null;
  const [pose, score] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return score > 0.5 ? { pose, score } : null;
}

// A running pinch keeps going while the other three fingers stay folded and the thumb has not
// tucked back in, even when the thumb closes onto a bent index finger.
export function pinchHeld(hand) {
  const palmLength = distance(hand[0], hand[9]);
  if (palmLength < 0.025) return false;
  const [, middle, ring, little] = fingerMargins(hand, palmLength);
  return Math.max(middle, ring, little) < 0.08 && distance(hand[4], hand[5]) / palmLength > THUMB_KEEP;
}

// Thumb-to-index tip gap in palm lengths, so moving the hand nearer the camera does not zoom.
export function pinchSpan(hand) {
  return distance(hand[4], hand[8]) / Math.max(distance(hand[0], hand[9]), 1e-6);
}

export const SCALE_RANGE = [0.67, 1.30];
const PINCH_DEADZONE = 0.06;
const PINCH_GAIN = 0.5;

// Zoom factor from the gap change since the pinch began: a small deadzone against tremor,
// then a square-root response so the full finger travel covers the whole zoom range.
export function pinchFactor(startSpan, span) {
  const change = Math.log(Math.max(span, 1e-3) / Math.max(startSpan, 1e-3));
  const beyond = Math.max(0, Math.abs(change) - PINCH_DEADZONE);
  return Math.exp(Math.sign(change) * beyond * PINCH_GAIN);
}

export const clampScale = (value) => Math.max(SCALE_RANGE[0], Math.min(SCALE_RANGE[1], value));

export function pinchScale(startScale, startSpan, span) {
  return clampScale(startScale * pinchFactor(startSpan, span));
}

export function handPose(hand) {
  return classifyHand(hand)?.pose ?? null;
}

export class PoseHold {
  constructor(trigger) {
    this.trigger = trigger;
    this.reset();
  }

  reset() {
    this.pose = null;
    this.since = 0;
    this.sent = false;
    this.previous = null;
    this.interval = 0;
  }

  get holdMs() {
    return this.interval > SLOW_INTERVAL ? SLOW_HOLD_MS : HOLD_MS;
  }

  update(pose, time, dwellMs) {
    if (this.previous !== null && time - this.previous > GAP_MS) this.reset();
    if (this.previous !== null) {
      const step = time - this.previous;
      this.interval = this.interval ? this.interval * 0.8 + step * 0.2 : step;
    }
    this.previous = time;
    if (pose !== this.pose) {
      this.pose = pose;
      this.since = time;
      this.sent = false;
    }
    if (pose && !this.sent && time - this.since >= (dwellMs ?? this.holdMs)) {
      this.sent = true;
      this.trigger(pose);
    }
  }
}

// The highlight follows the cursor. A brief slip off a moving photo keeps it for
// LEAVE_MS; longer and it clears. When the cursor hides because the fingers open,
// only a photo the cursor was on at that moment stays armed for the palm, and only
// for ARM_MS, so a palm never opens a photo the cursor had already left.
const ACQUIRE_MS = 100;
const SWITCH_MS = 150;
export const LEAVE_MS = 150;
export const ARM_MS = 1000;

export class PhotoSelection {
  constructor(onChange) {
    this.onChange = onChange;
    this.target = null;
    this.reset();
  }

  reset() {
    this.candidate = null;
    this.candidateSince = 0;
    this.onAt = -Infinity;
    this.hiddenAt = null;
    this.armed = null;
  }

  select(target) {
    if (this.target === target) return;
    const old = this.target;
    this.target = target;
    this.onChange(target, old);
  }

  // target: the photo under the visible cursor (with a small hit margin), or null.
  update(target, now) {
    this.hiddenAt = null;
    this.armed = null;
    if (target && target === this.target) {
      this.onAt = now;
      this.candidate = null;
      return;
    }
    if (target !== this.candidate) {
      this.candidate = target;
      this.candidateSince = now;
    }
    if (target && now - this.candidateSince >= (this.target ? SWITCH_MS : ACQUIRE_MS)) {
      this.candidate = null;
      this.onAt = now;
      this.select(target);
      return;
    }
    if (this.target && now - this.onAt > LEAVE_MS) this.select(null);
  }

  // The cursor is hidden this frame (the hand stopped pointing).
  hide(now) {
    if (this.hiddenAt === null) {
      this.hiddenAt = now;
      this.candidate = null;
      this.armed = this.target && now - this.onAt <= LEAVE_MS ? this.target : null;
      if (!this.armed) this.select(null);
    } else if (this.target && now - this.hiddenAt > ARM_MS) {
      this.armed = null;
      this.select(null);
    }
  }

  suspend(now) { this.hide(now); }

  clear() {
    this.reset();
    this.select(null);
  }

  // A palm: the photo armed when the cursor hid, if the cursor was on it then and it is still recent.
  consume(now) {
    const armed = this.armed && this.armed === this.target && now - this.hiddenAt <= ARM_MS ? this.armed : null;
    this.clear();
    return armed;
  }
}

const TRACK_TIMEOUT = GAP_MS;
// How long a two-hand zoom remembers its reference distance through a one-hand dropout.
export const PAIR_MEMORY_MS = 3000;
const MOTION_RADIUS = 0.035;
const clamp = (value) => Math.max(0, Math.min(1, value));

// Start each point at screen centre. A quarter of the camera width and a third
// of its height are equal physical travel on a 4:3 feed. Near an edge use only
// 80% of the remaining room so a raised finger can still reach the top.
function pointAxis(origin, position, travel) {
  const delta = position - origin;
  const room = delta < 0 ? origin : 1 - origin;
  const reach = Math.min(travel, Math.max(.08, room * .8));
  return clamp(.5 + .5 * delta / reach);
}

function palmCenter(hand) {
  const knuckles = [0, 5, 9, 13, 17];
  return {
    x: 1 - knuckles.reduce((total, index) => total + hand[index].x, 0) / knuckles.length,
    y: knuckles.reduce((total, index) => total + hand[index].y, 0) / knuckles.length,
  };
}

// Time constant for smoothing the thumb-index gap; the scene adds its own damping on top.
const PINCH_SMOOTH_MS = 90;

export class HandTracking {
  // pinch: one-hand thumb-index zoom (phones). Without it a pinch pose counts as pointing.
  // onPinch(factor, started) reports the zoom factor since the pinch began, and null when it ends.
  // onRelease(pose) fires once the last triggered pose has been replaced for a dwell.
  constructor({ onPose, onOrbit, onScale, onLost, onPinch, onRelease, pinch = false }) {
    this.hold = new PoseHold(onPose);
    this.onOrbit = onOrbit;
    this.onScale = onScale;
    this.onLost = onLost;
    this.onPinch = onPinch;
    this.onRelease = onRelease;
    this.pinchEnabled = pinch;
    this.pinch = null;
    this.latched = this.releaseSince = null;
    this.reset();
  }

  reset() {
    this.pair = null;
    this.lastSample = null;
    this.topology = 0;
    this.topologySince = 0;
    this.releaseSince = null;
    this.reanchor();
  }

  reanchor() {
    this.anchor = this.center = null;
    this.span = null;
    this.movingUntil = 0;
    this.pointOrigin = this.pointTarget = this.cursor = null;
    this.lastPose = this.firedPose = null;
    this.endPinch();
    this.hold.reset();
  }

  endPinch() {
    this.pinchSeen = 0;
    if (!this.pinch) return;
    this.pinch = null;
    this.onPinch?.(null);
  }

  trackPinch(hand, pose, now) {
    if (!this.pinch) {
      // Two agreeing samples before zooming, so a hand passing through the pose does not zoom.
      this.pinchSeen = pose === 'pinch' ? this.pinchSeen + 1 : 0;
      if (this.pinchSeen < 2) return;
      const span = pinchSpan(hand);
      this.pinch = { start: span, span, time: now, factor: 1, misses: 0 };
      this.onPinch?.(1, true);
      return;
    }
    if (!pinchHeld(hand)) {
      if (++this.pinch.misses >= 2) this.endPinch();
      return;
    }
    const pinch = this.pinch;
    pinch.misses = 0;
    pinch.span += (pinchSpan(hand) - pinch.span) * (1 - Math.exp(-(now - pinch.time) / PINCH_SMOOTH_MS));
    pinch.time = now;
    const factor = pinchFactor(pinch.start, pinch.span);
    if (Math.abs(Math.log(factor / pinch.factor)) > 0.004) {
      pinch.factor = factor;
      this.onPinch?.(factor, false);
    }
  }

  get pinching() {
    return Boolean(this.pinch);
  }

  receive(hands, now, selecting, viewing) {
    if (this.lastSample !== null && now - this.lastSample > TRACK_TIMEOUT) this.lose();
    const visible = hands.filter((hand) => hand.length === 21);
    const count = Math.min(visible.length, 2);
    this.lastSample = now;
    if (count !== this.topology) {
      this.reanchor();
      this.topology = count;
      this.topologySince = now;
      if (!count) this.onLost();
    }
    // Reacquire an anchor across single/two-hand changes, including a dropped detection.
    if (!count || now - this.topologySince < 65) return;
    const current = palmCenter(visible[0]);
    if (count === 2) {
      const span = Math.max(0.10, distance(current, palmCenter(visible[1])));
      // Hands spread to the frame edge often drop to one detection while they come back together.
      // Resume from the last reference distance so closing the hands still shrinks the tree.
      if (this.span === null && this.pair && now - this.pair.time <= PAIR_MEMORY_MS) this.span = this.pair.span;
      if (!viewing && this.span && Math.abs(Math.log(span / this.span)) > 0.025) {
        this.onScale(span / this.span);
        this.span = span;
      }
      this.span ??= span;
      this.pair = { span: this.span, time: now };
      return;
    }

    let pose = handPose(visible[0]);
    if (pose === 'pinch' && !this.pinchEnabled) pose = 'point';
    if (this.pinchEnabled && !viewing) this.trackPinch(visible[0], pose, now);
    else this.endPinch();
    // While pinching, or about to, the hand drifts with the fingers: never rotate then.
    const pinching = this.pinching || pose === 'pinch';
    const pointing = selecting && !viewing && pose === 'point';
    if (pose !== this.lastPose) this.firedPose = null;
    this.lastPose = pose;
    this.anchor ??= current;
    this.center ??= current;
    if (pinching) {
      this.anchor = current;
      this.movingUntil = 0;
    } else if (distance(current, this.anchor) > MOTION_RADIUS) {
      const reference = now < this.movingUntil ? this.center : this.anchor;
      if (!pointing && !viewing) this.onOrbit(current.x - reference.x, current.y - reference.y);
      this.anchor = current;
      this.movingUntil = now + 110;
    } else if (now < this.movingUntil && distance(current, this.center) > 0.009) {
      if (!pointing && !viewing) this.onOrbit(current.x - this.center.x, current.y - this.center.y);
      this.anchor = current;
      this.movingUntil = now + 110;
    }
    this.center = current;
    // A fist can gather while dragging. Keep its normal dwell and one-shot latch,
    // and let subsequent motion orbit the newly gathered tree.
    const validPose = !pinching && (pose === 'fist' || now >= this.movingUntil)
      && pose !== 'point' && pose !== this.firedPose;
    this.hold.update(validPose ? pose : null, now);
    if (this.hold.sent) this.firedPose = pose;
    this.watchRelease(pose, now);

    if (pointing) {
      const tip = visible[0][8];
      this.pointOrigin ??= { x: tip.x, y: tip.y };
      this.pointTarget = {
        x: 1 - pointAxis(this.pointOrigin.x, tip.x, .25),
        y: pointAxis(this.pointOrigin.y, tip.y, 1 / 3),
      };
    } else {
      this.pointOrigin = this.pointTarget = this.cursor = null;
    }
  }

  // Any other state, unrecognised included, replacing the triggered pose for a dwell releases it.
  // It survives the hand leaving the frame: the card stays up until a different pose shows.
  watchRelease(pose, now) {
    if (pose && this.hold.sent && this.hold.pose === pose) {
      // A different pose firing is itself a release of the one before it.
      if (this.latched && this.latched !== pose) this.onRelease?.(this.latched);
      this.latched = pose;
      this.releaseSince = null;
    } else if (this.latched) {
      if (pose === this.latched) {
        this.releaseSince = null;
        return;
      }
      this.releaseSince ??= now;
      if (now - this.releaseSince >= this.hold.holdMs) {
        const released = this.latched;
        this.latched = this.releaseSince = null;
        this.onRelease?.(released);
      }
    }
  }

  // A stalled camera or a closed dialog loses tracking but keeps the shown card latched.
  lose() {
    this.reset();
    this.onLost();
  }

  // The camera was turned off: forget everything, including the latched pose.
  stop() {
    this.latched = null;
    this.lose();
  }

  frame(now, dt) {
    if (this.lastSample !== null && now - this.lastSample > TRACK_TIMEOUT) this.lose();
    if (!this.pointTarget) return null;
    this.cursor ??= { ...this.pointTarget };
    const blend = 1 - Math.exp(-dt * 23);
    this.cursor.x += (this.pointTarget.x - this.cursor.x) * blend;
    this.cursor.y += (this.pointTarget.y - this.cursor.y) * blend;
    return this.cursor;
  }
}
