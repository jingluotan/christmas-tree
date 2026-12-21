import { Vector3 } from 'three/src/math/Vector3.js';
import { GROUND } from './fir.js';

const tiers = [
  [-2.94, 3.01, 6], [-2.71, 2.93, 6], [-2.45, 2.83, 7], [-2.19, 2.74, 7], [-1.94, 2.66, 7],
  [-1.68, 2.60, 8], [-1.32, 2.39, 8], [-.92, 2.24, 8], [-.67, 2.07, 8], [-.24, 1.93, 8],
  [.06, 1.76, 7], [.43, 1.59, 7], [.73, 1.44, 7], [1.12, 1.28, 7], [1.48, 1.10, 7],
  [1.75, .95, 6], [2.12, .77, 6], [2.41, .59, 5], [2.74, .39, 5],
];
export const canopyTiers = tiers;
const TAU = 2 * Math.PI;
const UP = new Vector3(0, 1, 0);
const lowerPhases = [.04, .53, .16, .66, .36];
// Rotate the lower whorls so each extends into gaps between its neighbours.
export const canopyPhaseOffset = (tier) => (lowerPhases[tier] ?? ((tier - lowerPhases.length) * .382 + .13)) * TAU / tiers[tier][2];

function trunk(t) {
  return new Vector3(.052 * Math.sin(t * 8) * t, GROUND + t * 6.54, .065 * Math.sin(t * 11) * t);
}

function canopyLimb(tier, limb) {
  const [height, reach, limbs] = tiers[tier];
  const collar = trunk((height - GROUND) / 6.54);
  const droop = reach * (tier < 2 ? .132 : tier < lowerPhases.length ? .179 : .20);
  const angle = limb * TAU / limbs + canopyPhaseOffset(tier);
  const direction = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const end = collar.clone().addScaledVector(direction, reach);
  end.y -= droop;
  return { angle, direction, at: (t) => path(collar, end, droop * .19, t) };
}

// Sample a point slightly outside the 19-layer fir bough surface so miniature motifs
// nestle delicately around the outer frosted tips without sinking inside the needles.
export function canopySurfacePoint(tierIndex, limbIndex, radial = 1, lift = 0.06) {
  const { direction, at } = canopyLimb(tierIndex, limbIndex);
  const p = at(Math.min(1.06, radial));
  if (radial > 1) p.addScaledVector(direction, tiers[tierIndex][1] * (radial - 1));
  p.y += lift;
  return p;
}

function path(start, end, bend, t) {
  const point = start.clone().lerp(end, t);
  point.y += bend * Math.sin(Math.PI * t);
  return point;
}

class FirVertices {
  constructor(capacity, stride) {
    this.values = new Float32Array(capacity * stride);
    this.stride = stride;
    this.length = 0;
  }

  push(...values) {
    if (this.length + values.length > this.values.length) {
      const larger = new Float32Array(this.values.length * 2);
      larger.set(this.values);
      this.values = larger;
    }
    this.values.set(values, this.length);
    this.length += values.length;
  }

  finish() {
    return this.values.subarray(0, this.length);
  }
}

function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function buildFirData(phone) {
  // The coarse branch silhouette stays the same when a phone draws fewer needles.
  const shape = seeded(27199);
  const random = seeded(10871);
  const flight = seeded(32801);
  const wood = new FirVertices(phone ? 186_000 : 255_000, 12);
  const needles = new FirVertices(phone ? 77_000 : 110_000, 12);
  const frost = new FirVertices(phone ? 88_000 : 250_000, 6);
  const sparks = new FirVertices(phone ? 14_000 : 26_000, 6);
  const frostKeep = phone ? .86 : .91;
  const normal = new Vector3();
  const edgeToC = new Vector3();
  const woodCenter = new Vector3();

  function woodTriangle(a, b, c, center, seed, shade) {
    normal.subVectors(b, a).cross(edgeToC.subVectors(c, a)).normalize();
    for (const point of [a, b, c]) {
      wood.push(point.x, point.y, point.z, normal.x, normal.y, normal.z, shade, 0,
        center.x, center.y, center.z, seed);
    }
  }

  function woodTube(at, radius, steps, sides) {
    const collar = Array.from({ length: sides }, (_, side) => .98 + .10 * Math.cos(side * TAU * 3 / sides + .19));
    let previous;
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const center = at(t);
      const direction = at(Math.min(1, t + .02)).sub(at(Math.max(0, t - .02))).normalize();
      const sideways = (Math.abs(direction.y) > .9 ? new Vector3(1, 0, 0) : UP)
        .clone().cross(direction).normalize();
      const normal = direction.clone().cross(sideways);
      const ring = collar.map((width, side) => {
        const angle = side * TAU / sides;
        const r = radius(t) * width * (1 + .08 * Math.sin(t * 31 + side * 2.1));
        return center.clone().addScaledVector(sideways, Math.cos(angle) * r)
          .addScaledVector(normal, Math.sin(angle) * r);
      });
      if (previous) for (let side = 0; side < sides; side++) {
        const next = (side + 1) % sides;
        const shade = .30 + .48 * collar[side] + .16 * random();
        woodCenter.copy(previous[side]).lerp(ring[next], .5);
        const seed = flight();
        woodTriangle(previous[side], ring[side], ring[next], woodCenter, seed, shade);
        woodTriangle(previous[side], ring[next], previous[next], woodCenter, seed, shade);
      }
      previous = ring;
    }
  }

  function needle(start, aim, side, breadth, shade, snow) {
    const end = start.clone().add(aim);
    const gap = end.y - GROUND;
    // Soften the descent of the lowest needles as they meet the water.
    if (gap < .083) end.y = GROUND + Math.max(0, .093 * Math.exp((gap - .083) / .083) - .010);
    const edge = side.clone().multiplyScalar(breadth);
    needles.push(start.x, start.y, start.z, end.x - start.x, end.y - start.y, end.z - start.z,
      edge.x, edge.y, edge.z, shade, snow, flight());
    if (snow > .18) {
      const count = phone ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const t = .18 + .80 * random() ** .65;
        const grain = start.clone().lerp(end, t)
          .addScaledVector(edge, (random() - .5) * Math.sin(t * Math.PI) * 1.7);
        const y = grain.y + .008 + random() * .014;
        const tint = .28 + .72 * snow * (.43 + .57 * random()) * (.57 + .43 * t);
        const size = random();
        const seed = flight();
        const batch = seed >= frostKeep ? sparks : frost;
        batch.push(grain.x, y, grain.z, tint, size, seed);
      }
    }
  }

  function spray(start, end, bend, length, shade, stations, frostEdge = 1, reachesWater = false) {
    const at = (t) => path(start, end, bend, t);
    const axis = end.clone().sub(start).normalize();
    const side = new Vector3(-axis.z, 0, axis.x).normalize();
    const spread = Math.min(length, start.distanceTo(end) * 1.67);
    woodTube(at, (t) => spread * (.025 * (1 - t) ** 1.5 + .003), phone ? 2 : 3, 5);
    for (let i = 0; i < stations; i++) {
      const t = (i + .5) / stations;
      const origin = at(t + Math.sin(i * 2.39996) * .11 / stations);
      // Needle lengths are longest near the base and taper into one pointed tip.
      const fan = (.27 - .17 * t) * spread * (.62 + .38 * Math.sin(Math.PI * t) ** .62);
      for (const sign of [-1, 1]) {
        for (let layer = 0; layer < 3; layer++) {
          const aim = axis.clone().multiplyScalar(fan * (.62 + .075 * ((i + layer) % 3)))
            .addScaledVector(side, sign * fan * (.89 - .16 * layer));
          aim.y += fan * (.38 - .37 * layer);
          if (reachesWater && layer === 2) aim.y -= .205 * t ** 5;
          aim.applyAxisAngle(axis, Math.sin(i * 2.39996 + layer * 1.53 + sign * 1.91) * .14);
          const normal = new Vector3(-aim.z, .16 * sign * fan, aim.x).normalize();
          const tint = shade * (.73 + .27 * random());
          const snow = tint * (layer === 0 ? .98 : layer === 1 ? .58 : .19) * (.45 + .55 * t) * frostEdge;
          needle(origin, aim, normal, fan * (.081 - .011 * layer), tint, snow);
        }
      }
    }
  }

  woodTube(trunk, (t) => .092 * (1 - t) ** .78 + .008 + .039 * Math.exp(-t * 38), 42, 15);

  tiers.forEach(([, reach, limbs], tier) => {
    const low = tier < lowerPhases.length;
    const waterline = tier < 2;
    const above = tier + 1;
    for (let limb = 0; limb < limbs; limb++) {
      // Repeat the same bough around a whorl, with variation in its light and frost.
      const { angle, direction, at } = canopyLimb(tier, limb);
      const lateral = new Vector3(-direction.z, 0, direction.x);
      // Frost is brighter on the sprays facing the light and the gaps in the whorl above.
      const gap = above < tiers.length ? .5 - .5 * Math.cos((angle - canopyPhaseOffset(above)) * tiers[above][2]) : 1;
      const light = (low ? .43 : .57) + .17 * (.5 + .5 * Math.cos(angle + .65))
        + (low ? .44 : .34) * gap + .08 * random();
      woodTube(at, (t) => reach * ((low ? .018 : .033) * (1 - t) ** 1.4 + .003), 8, 7);
      spray(at(low ? .43 : .54), at(1), reach * .012, reach * (low ? .76 : .92), light,
        low ? (phone ? 9 : 12) : (phone ? 11 : 15), 1, tier === 0);

      // Gaps between the swept pairs leave the feathered ends readable as separate sprays.
      const ranks = 4;
      for (let rank = 0; rank < ranks; rank++) for (const sign of [-1, 1]) {
        const outer = rank % 2 === 1;
        const phase = rank / (ranks - 1);
        const stagger = low ? .044 : .025;
        const root = .21 + .61 * phase + sign * stagger * (1 - phase);
        const start = at(root);
        const width = reach * (.43 - .23 * phase);
        const tip = start.clone().addScaledVector(direction, width * (.61 + .12 * phase))
          .addScaledVector(lateral, sign * width * .76);
        tip.y -= width * (waterline ? .202 + .11 * phase : low ? .31 + .13 * phase : .44 + .14 * phase);
        if (waterline) tip.y = Math.max(tip.y, GROUND + .112 + .09 * (1 - phase));
        const shade = light * (.74 + .26 * random());
        spray(start, tip, width * .046, reach * ((low ? .74 : .84) - .38 * phase),
          shade * (outer ? 1 : low ? .68 : .80), low ? (phone ? 5 : 7) : (phone ? 7 : 10));

        const forkRoot = path(start, tip, width * .046, .58);
        const fork = forkRoot.clone().lerp(tip, outer ? .71 : .43)
          .addScaledVector(lateral, -sign * width * (outer ? .28 : .20));
        fork.y -= width * (waterline ? (outer ? .25 : .15) : (outer ? .38 : .22));
        if (waterline) fork.y = Math.max(fork.y, GROUND + (outer ? .047 : .13));
        spray(forkRoot, fork, width * .025, reach * ((low ? .49 : .56) - .22 * phase),
          shade * (outer ? 1.07 : .77), low ? (phone ? 3 : 4) : (phone ? 4 : 6), outer ? 1.23 : .89);
      }
    }
  });

  // Short needles fill the interior of the whorls, leaving the outlines of adjacent boughs distinct.
  for (let tier = 0; tier < tiers.length; tier++) {
    const [height, reach] = tiers[tier];
    for (let shoot = 0; shoot < 3; shoot++) {
      const angle = shoot * TAU / 3 + tier * 1.618;
      const collar = trunk((height - GROUND) / 6.54);
      collar.y += .10;
      const length = reach * (.24 + .16 * shape());
      const tip = collar.clone().add(new Vector3(Math.cos(angle) * length, -.21 - length * .15, Math.sin(angle) * length));
      spray(collar, tip, .034, reach * .60, .59 + .26 * shape(), phone ? 8 : 12, .86);
    }
  }
  for (let shoot = 0; shoot < 5; shoot++) {
    const height = 2.93 + .12 * shape();
    const root = trunk((height - GROUND) / 6.54);
    const angle = shoot * 2.39996;
    const length = .16 + .13 * shape();
    const tip = root.clone().add(new Vector3(Math.cos(angle) * length, -.08 - .13 * shape(), Math.sin(angle) * length));
    spray(root, tip, .012, .34, .81 + .15 * shape(), phone ? 6 : 9);
  }
  // Sparse, staggered shoots leave a short run of bark above the contact shadow.
  for (const [height, reach, azimuth] of [[-2.68, .54, .46], [-2.98, .39, 1.04]]) {
    for (let shoot = 0; shoot < 7; shoot++) {
      const angle = azimuth + shoot * TAU / 7 + (shape() - .5) * .28;
      const root = trunk((height - GROUND) / 6.54);
      root.y += (shape() - .5) * .16;
      const length = reach * (.76 + .34 * shape());
      const tip = root.clone().add(new Vector3(Math.cos(angle) * length, -.14 - length * .22, Math.sin(angle) * length));
      const shade = .62 + .28 * shape();
      spray(root, tip, .026, reach * 1.09, shade, phone ? 8 : 12, .90);
      const fork = path(root, tip, .026, .54);
      const twig = fork.clone().lerp(tip, .68);
      twig.x += Math.sin(angle) * length * .21;
      twig.z -= Math.cos(angle) * length * .21;
      twig.y -= .063;
      spray(fork, twig, .012, reach * .58, shade * .90, phone ? 5 : 8, .90);
    }
  }
  return {
    bark: wood.finish(), needles: needles.finish(), sparks: sparks.finish(), frost: frost.finish(),
  };
}
