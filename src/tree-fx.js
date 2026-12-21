import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, DynamicDrawUsage, Mesh,
  PlaneGeometry, Points, ShaderMaterial, Vector3,
} from 'three';
import { GROUND, TIERS, boughPoint, firShader } from './fir.js';
import { canopySurfacePoint, canopyTiers } from './fir-canopy.js';
import { giftPlacements } from './gift-boxes.js';
import { crossFlares } from './cross-flares.js';
import { heartPoint, starPoint } from './topper.js';
import { treeFlight } from './tree-flight.js';

function seeded(count, size, fill) {
  let state = 9241;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  const data = new Float32Array(count * size);
  for (let i = 0; i < count; i++) data.set(fill(random, i), i * size);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('seed', new BufferAttribute(data, size));
  return geometry;
}

function points(geometry, uniforms, vertexShader, fragmentShader) {
  const mesh = new Points(geometry, new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export const RING_COUNT = 132_000;
const RIPPLE_CRESTS = 6;
const RIPPLE_PERIOD = 7.8;

const glassFootprints = giftPlacements.map(({ x, z, size, footprint }) =>
  `vec4(${x.toFixed(3)}, ${z.toFixed(3)}, ${(footprint - .08).toFixed(3)}, ${(.647 * size[1]).toFixed(3)})`).join(', ');

const glassShade = `
  float glassShade(vec3 p, vec3 eye, float gift) {
    if (gift < .01) return 1.;
    const vec4 boxes[${giftPlacements.length}] = vec4[${giftPlacements.length}](${glassFootprints});
    vec2 ray = eye.xz - p.xz;
    float rayLength = max(.001, length(ray));
    vec2 direction = ray / rayLength;
    float strongest = 0.;
    for (int i = 0; i < ${giftPlacements.length}; i++) {
      vec4 box = boxes[i];
      vec2 toBox = box.xy - p.xz;
      float along = dot(toBox, direction);
      float across = abs(dot(toBox, vec2(-direction.y, direction.x)));
      if (along <= .04 || across >= box.z) continue;
      float height = along * (eye.y - p.y) / rayLength;
      float glass = smoothstep(.04, .24, along) * (1. - smoothstep(box.z * .76, box.z, across));
      glass *= 1. - smoothstep(box.w - .10, box.w, height);
      strongest = max(strongest, glass);
    }
    return 1. - .87 * gift * strongest;
  }`;

export function groundRipples() {
  const ripples = points(seeded(RING_COUNT, 4, (r, i) => [i % RIPPLE_CRESTS, r(), r(), r()]), {
    uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 0 },
    uGift: { value: 0 }, uEye: { value: new Vector3() },
    uReach: { value: 0 }, uGain: { value: 0 },
    uTint: { value: new Vector3(.89, .68, .71) },
  }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uAlpha, uGift, uReach, uGain;
    uniform vec3 uEye;
    varying float vLight, vPearl;
    ${glassShade}
    void main() {
      // The entire crest widens as it travels. It has zero light on both sides of the wrap.
      float age = fract(uTime / ${RIPPLE_PERIOD.toFixed(1)} + seed.x / ${RIPPLE_CRESTS.toFixed(1)});
      float radius = .24 + (6.46 + uReach * smoothstep(.17, .73, age)) * age;
      float edge = seed.z + fract(seed.y * 4379.) - 1.;
      float grains = step(.19, fract(seed.z * 127.));
      float angle = seed.y * 6.283185;
      float band = mix(.20, .69, age) * mix(1.8, 1., grains);
      float r = radius + edge * band + .038 * sin(3. * angle + seed.x + age * 2.);
      vec3 p = vec3(cos(angle) * r, ${GROUND.toFixed(2)}, sin(angle) * r);
      vec4 eye = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * eye;
      float life = smoothstep(.025, .20, age) * (1. - smoothstep(.68, .98, age));
      float profile = exp(-edge * edge * 4.2) * mix(.26, 1., grains);
      float shimmer = .94 + .06 * sin(uTime * .95 + angle * 39. + seed.w * 9.);
      gl_PointSize = max(1., uDpr * (.92 + seed.w * .54) * clamp(15.5 / -eye.z, .64, 1.22));
      float emphasis = 1. + uGain * smoothstep(.14, .73, age);
      vLight = uAlpha * life * profile * shimmer * mix(.19, .58, age) * emphasis * glassShade(p, uEye, uGift);
      vPearl = (1. - age * .57) * (1. - abs(edge));
    }`, `
    uniform vec3 uTint;
    uniform float uGain;
    varying float vLight, vPearl;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      float tone = dot(uTint, vec3(.299, .587, .114));
      vec3 color = max(vec3(0.), mix(vec3(tone), uTint, 1. + uGain * .84));
      vec3 tint = mix(color, vec3(1., .74, .61), vPearl * .25);
      gl_FragColor = vec4(tint, vLight * exp(-d * 2.) * (1. - smoothstep(.55, 1., d)));
    }`);
  ripples.material.depthTest = true;
  return ripples;
}

// Flowing light travels out along each bough toward its tip.
export const STREAM_TRAIL = 6;
export const STREAM_MAX = 4200;
export function boughStreams() {
  const geometry = seeded(STREAM_MAX * STREAM_TRAIL, 4, (r, i) => {
    if (i % STREAM_TRAIL === 0) boughStreams.seed = [r(), r(), r(), r()];
    const [a, b, c, d] = boughStreams.seed;
    return [a, b, c, (i % STREAM_TRAIL) + d * .5];
  });
  return points(geometry, {
    uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 0 }, uSpin: { value: 0 },
    uTint: { value: new Vector3(1, .85, .9) },
  }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uAlpha, uSpin;
    varying float vLight;
    varying float vHead;
    ${firShader}
    void main() {
      float level = min(TIERS - 1., floor(TIERS * (1. - pow(seed.x, .62))));
      float k = floor(seed.w);
      float run = fract(uTime * (.16 + .12 * seed.z) + seed.y * 7.);
      float u = .18 + run * .86 - k * .022;
      vec2 b = bough(level, clamp(u, 0., 1.02));
      float a = seed.y * 6.283185 + uSpin + (seed.z - .5) * .18 * u;
      vec3 p = vec3(cos(a) * b.x, b.y - (seed.z - .5) * .05, sin(a) * b.x);
      // A third of the beads drip: they leave a tier's drooping tip and fall in a fine thread towards the tier below.
      bool drip = seed.z < .22 && level > 0.;
      if (drip) {
        vec2 tip = bough(level, .98 + seed.y * .04);
        float fall = run * (bough(level, .5).y - bough(level - 1., .9).y + .25) * .9 - k * .035;
        p = vec3(cos(a) * tip.x * (1. + run * .05), tip.y - max(0., fall), sin(a) * tip.x * (1. + run * .05));
      }
      vec4 eye = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * eye;
      float trail = 1. - k / ${STREAM_TRAIL}.;
      gl_PointSize = uDpr * (1.1 + 1.9 * trail * trail) * clamp(15. / -eye.z, .6, 1.6);
      vLight = uAlpha * trail * trail * smoothstep(.0, .12, run) * (1. - smoothstep(.82, 1., run)) * (drip ? 1.25 : step(.0, u));
      vHead = step(k, .5);
    }`, `
    uniform vec3 uTint;
    varying float vLight;
    varying float vHead;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      gl_FragColor = vec4(mix(uTint, vec3(1., .98, .96), .35 + .5 * vHead), vLight * exp(-d * 2.8) * (1. - smoothstep(.6, 1., d)));
    }`);
}

export function boughFlares(flight) {
  const count = 185;
  let state = 71312;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const style = new Float32Array(count * 3);
  const emphasis = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // Crisp, delicate 4-point diamond starburst glints on outer feathery twig tips & sparse body highlights.
    const level = Math.min(TIERS - 1, Math.floor(TIERS * (1 - random() ** .58)));
    const onTip = random() < .72;
    const u = onTip ? (.86 + .20 * random()) : (.48 + .38 * random());
    const point = boughPoint(level, u, random() * Math.PI * 2);
    positions.set(point, i * 3);
    colors.set(i % 4 ? [1, .95, .96] : [1, .92, .82], i * 3);
    style.set([random() * 32, onTip ? (18.6 + random() ** 1.9 * 20) : (12 + random() ** 2.2 * 14), .45 + random() * 1.8], i * 3);
    emphasis[i] = onTip ? 1.07 : .96;
  }
  const flares = crossFlares(style, colors, positions, flight);
  flares.geometry.attributes.visibility.array.set(emphasis);
  // Keep glints visible across the entire tree so dozens sparkle cleanly at any moment.
  flares.material.depthTest = false;
  flares.material.uniforms.uFloor.value = .44;
  return flares;
}

export function cometTrails() {
  const count = 2048;
  return points(seeded(count, 3, (r, i) => [i % 4, Math.floor(i / 4) / (count / 4), r()]), {
    uBuild: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 1 }, uTime: { value: 0 },
  }, `
    attribute vec3 seed;
    uniform float uBuild, uDpr, uAlpha, uTime;
    varying vec3 tint;
    varying float light, core;
    void main() {
      float tail = seed.y;
      float lane = seed.x;
      float lead = uBuild - lane * .067 + .028;
      float h = lead - tail * (.25 + lane * .031);
      float a = h * (19.3 + lane * .72) + lane * 1.57 + uTime * .31;
      float soft = seed.z - .5;
      float r = 2.97 * pow(max(0., 1. - h), .89) + .30 + lane * .063;
      r += soft * (.042 + tail * .36);
      vec3 p = vec3(cos(a) * r, -3.32 + 6.49 * h + soft * (.055 + tail * .32), sin(a) * r);
      vec4 eye = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * eye;
      core = 1. - step(.001, tail);
      gl_PointSize = uDpr * (1.6 + pow(1. - tail, 3.) * 3.8 + core * 22.) * clamp(15. / -eye.z, .65, 1.55);
      light = (core * .87 + .49 * pow(1. - tail, 2.1)) * smoothstep(-.02, .075, h)
        * (1. - smoothstep(.98, 1.085, h)) * (1. - smoothstep(1.02, 1.21, lead)) * uAlpha;
      tint = mod(lane, 2.) < .5 ? vec3(1., .77, .37) : vec3(.47, .76, 1.);
    }`, `
    varying vec3 tint;
    varying float light, core;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      float profile = exp(-d * mix(2.8, 7.5, core));
      profile += core * exp(-min(abs(p.x), abs(p.y)) * 53. - sqrt(d) * 3.8) * .53;
      vec3 color = mix(tint, vec3(1., .96, .82), core * exp(-d * 31.));
      gl_FragColor = vec4(color, light * profile * (1. - smoothstep(.53, 1., d)));
    }`);
}

export function distantFirework() {
  return points(seeded(100, 4, (r) => [r(), r(), r(), r()]), {
    uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 0 },
  }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uAlpha;
    varying float light;
    void main() {
      float a = seed.x * 6.283185;
      float r = (1. - exp(-uTime * 2.)) * (.46 + seed.y * 1.04);
      vec3 p = vec3(cos(a) * r, sin(a) * r - uTime * uTime * .12, (seed.z - .5) * r * .66);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      gl_PointSize = uDpr * (1.0 + seed.w * 1.5);
      light = uAlpha * (.42 + seed.w * .58) * smoothstep(.0, .18, uTime)
        * (1. - smoothstep(.55, 1.85, uTime));
    }`, `
    varying float light;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      gl_FragColor = vec4(.79, .71, .92, light * exp(-d * 3.) * (1. - smoothstep(.4, 1., d)));
    }`);
}

// Slow snow orbiting the tree, softened by distance from the focal plane.
export const SNOW_MAX = 1100;
export function swirlSnow() {
  const geometry = seeded(SNOW_MAX, 4, (r) => [2.3 + r() * 4.4, r() * 6.2832, r(), r() ** 2.5]);
  return points(geometry, { uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 0 }, uFocus: { value: 13.85 } }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uAlpha, uFocus;
    varying float vLight, vBlur;
    void main() {
      float radius = seed.x + sin(uTime * .21 + seed.y * 3.) * .25;
      float angle = seed.y + uTime * (.045 + .12 / radius);
      float y = mod(seed.z * 9.4 - uTime * (.11 + seed.w * .14), 9.4) - 4.3;
      vec3 p = vec3(cos(angle) * radius, y, sin(angle) * radius);
      vec4 view = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * view;
      float blur = clamp(abs(-view.z - uFocus) / 5.5, 0., 1.4);
      gl_PointSize = uDpr * (1.3 + seed.w * 2.6) * (1. + blur * 2.6) * clamp(15. / -view.z, .5, 1.9);
      vBlur = blur;
      vLight = uAlpha * (.2 + seed.w * .34) / (1. + blur * 2.4) * smoothstep(-4.3, -3.6, y) * (1. - smoothstep(4.4, 5.1, y));
    }`, `
    varying float vLight, vBlur;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      float edge = mix(5.5, 1.6, clamp(vBlur, 0., 1.));
      gl_FragColor = vec4(.86, .92, 1., vLight * exp(-d * edge) * (1. - smoothstep(.7, 1., d)));
    }`);
}

// Thin streaks of light rising along the finished cone.
export function lightStreaks(flight) {
  const geometry = seeded(64, 4, (r) => [r() * 6.2832, .35 + r() * .55, r(), r()]);
  return points(geometry, {
    uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 0 },
    uLow: { value: new Vector3(1, .5, .6) }, uHigh: { value: new Vector3(1, .85, .6) },
    ...flight,
  }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uAlpha;
    varying float vLight, vMix;
    ${treeFlight}
    void main() {
      float h = fract(seed.z + uTime * seed.y * .16);
      float angle = seed.x + uTime * .1 + h * 1.4;
      float radius = 2.9 * pow(max(0., 1. - h), .84) + .2 + seed.w * .35;
      vec3 p = vec3(cos(angle) * radius, -3.42 + 6.9 * h, sin(angle) * radius);
      vec4 view = modelViewMatrix * vec4(flyFromTree(p, seed.w, 1.), 1.);
      gl_Position = projectionMatrix * view;
      gl_PointSize = uDpr * (9. + seed.w * 9.) * clamp(15. / -view.z, .6, 1.6);
      vMix = seed.w;
      vLight = uAlpha * sin(h * 3.1416) * (.35 + .45 * seed.w) * (1. - .80 * (uWeights.y + uWeights.z));
    }`, `
    uniform vec3 uLow, uHigh;
    varying float vLight, vMix;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float core = exp(-abs(p.x) * 7. - max(0., p.y + .55) * 2.6 - max(0., -.55 - p.y) * 14.) * (1. - smoothstep(.9, 1., abs(p.x)));
      vec3 color = mix(mix(uLow, uHigh, vMix), vec3(1.), .55);
      gl_FragColor = vec4(color, vLight * core);
    }`);
}

// The climax: sparks explode from the topper and drift down as the tree completes.
export function sparkleBurst() {
  const geometry = seeded(900, 4, (r) => {
    const z = r() * 1.7 - .7;
    const a = r() * 6.2832;
    const s = Math.sqrt(1 - z * z);
    return [Math.cos(a) * s, z, Math.sin(a) * s, r()];
  });
  return points(geometry, { uTime: { value: -1 }, uDpr: { value: 1 }, uClock: { value: 0 }, uOrigin: { value: new Vector3(0, 3.5, 0) } }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uClock;
    uniform vec3 uOrigin;
    varying float vLight, vTint;
    void main() {
      float t = uTime;
      float speed = 1.2 + seed.w * 3.4;
      vec3 p = uOrigin + seed.xyz * speed * (1. - exp(-t * 2.6)) + vec3(0., -.32 * t * t, 0.);
      vec4 view = modelViewMatrix * vec4(p, 1.);
      gl_Position = t < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * view;
      float twinkle = .55 + .45 * sin(uClock * (9. + seed.w * 14.) + seed.w * 60.);
      gl_PointSize = uDpr * (2. + seed.w * 4.5) * twinkle * clamp(15. / -view.z, .6, 1.8);
      vTint = seed.w;
      vLight = t < 0. ? 0. : exp(-t * (1.1 + seed.w * .7)) * smoothstep(0., .06, t) * twinkle;
    }`, `
    varying float vLight, vTint;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      float star = exp(-d * 4.) + exp(-abs(p.x) * 14. - abs(p.y) * 2.2) * .5 + exp(-abs(p.y) * 14. - abs(p.x) * 2.2) * .5;
      vec3 color = mix(vec3(1., .86, .58), vTint > .7 ? vec3(.75, .88, 1.) : vec3(1., .7, .78), smoothstep(.4, 1., vTint));
      gl_FragColor = vec4(color, vLight * star);
    }`);
}

const cone = `float coneRadius(float h) { return 2.9 * pow(max(0., 1. - h), .84) + .07; }`;

// Entrance: a galaxy of dust swirls in from around the screen and settles onto the cone bottom-up.
export const GALAXY_MAX = 7000;
export function galaxyStream() {
  const geometry = seeded(GALAXY_MAX, 4, (r) => [r(), r() * 6.2832, 6 + r() * 7, r()]);
  return points(geometry, {
    uBuild: { value: -1 }, uDpr: { value: 1 }, uTime: { value: 0 },
    uLow: { value: new Vector3(1, .5, .6) }, uHigh: { value: new Vector3(1, .85, .6) },
  }, `
    attribute vec4 seed;
    uniform float uBuild, uDpr, uTime;
    varying float vLight, vMix;
    ${cone}
    void main() {
      float h = seed.x;
      float arrive = .08 + h * .92;
      float p = clamp((uBuild - (arrive - .62)) / .62, 0., 1.);
      float e = p * p * (3. - 2. * p);
      float spin = seed.y + e * 4.2 + uTime * .05;
      float r = seed.z * (1. - e * .82);
      vec3 swirl = vec3(cos(spin) * r * 1.25, sin(spin) * r * .72 + .2, sin(spin * 1.7 + seed.w * 6.) * 1.6 * (1. - e));
      float a = seed.y * 3. + h * 21.;
      vec3 target = vec3(cos(a) * coneRadius(h) * (.55 + .45 * seed.w), -3.42 + 6.56 * h, sin(a) * coneRadius(h) * (.55 + .45 * seed.w));
      vec3 pos = mix(swirl, target, smoothstep(.5, 1., e));
      vec4 view = modelViewMatrix * vec4(pos, 1.);
      gl_Position = projectionMatrix * view;
      float moving = 1. - smoothstep(.8, 1., e);
      gl_PointSize = uDpr * (1.4 + seed.w * 2.4 + moving * 2.) * clamp(15. / -view.z, .5, 1.8);
      vMix = seed.w;
      vLight = smoothstep(-.06, .12, uBuild) * (1. - smoothstep(.86, 1., p)) * (.5 + .6 * seed.w);
    }`, `
    uniform vec3 uLow, uHigh;
    varying float vLight, vMix;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      gl_FragColor = vec4(mix(mix(uLow, uHigh, vMix), vec3(1.), .35), vLight * exp(-dot(p, p) * 3.5));
    }`);
}

// ONE whisper-thin, continuous silky champagne-gold light-particle stream (#FFE8BE)
// with soft glowing golden dust halo (#EBC48A), winding ~4.5 smooth turns cleanly outside the feathered tips.
export const MINI_STAR_COUNT = 20;
export const MINI_HEART_COUNT = 12;

// Persistent, crisp miniature particle-formed stars and hearts nestled gently around
// the 19-layer fir canopy, reusing topper.js's exact star and heart samplers.
export function canopyMotifs(flight, phone) {
  let state = 48271;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);

  // Build evenly spaced candidate anchors across tiers 2..16 with minimum distance spacing
  // so no motifs overlap or crowd the crown/gifts.
  const placed = [];
  const totalMotifs = MINI_STAR_COUNT + MINI_HEART_COUNT;
  const motifs = [];
  const unplaced = [];
  const minTier = 2;
  const maxTier = canopyTiers.length - 3; // leave very top clear for the main crown topper

  const pickAnchor = (tierIndex, limbIndex, radial, lift) => {
    const p = canopySurfacePoint(tierIndex, limbIndex, radial, lift);
    const minDist = 0.78;
    for (const prev of placed) {
      if (prev.distanceTo(p) < minDist) return null;
    }
    return p;
  };
  const addMotif = (anchor, isStar, variation = random) => {
    placed.push(anchor);
    const size = isStar ? (0.145 + 0.048 * variation()) : (0.125 + 0.042 * variation());
    const phase = variation() * Math.PI * 2;
    const tilt = (variation() - 0.5) * (isStar ? 0.35 : 0.28);
    const particles = isStar ? (phone ? 210 : 240) : (phone ? 300 : 380);
    motifs.push({ anchor, isStar, size, phase, tilt, particles });
  };

  for (let i = 0; i < totalMotifs; i++) {
    const isStar = i < MINI_STAR_COUNT;
    const rank = isStar ? i / MINI_STAR_COUNT : (i - MINI_STAR_COUNT) / MINI_HEART_COUNT;
    const tierFloat = minTier + (isStar ? rank : ((rank + 0.14) % 1)) * (maxTier - minTier);
    let anchor = null;
    for (let attempt = 0; attempt < 28 && !anchor; attempt++) {
      const tierIndex = Math.max(minTier, Math.min(maxTier, Math.round(tierFloat + (random() - 0.5) * 1.6)));
      const limbs = canopyTiers[tierIndex][2];
      // Golden-angle stepping spreads motifs harmoniously across front, sides, and back.
      const limbIndex = Math.floor((i * 1.618034 * limbs + attempt * 0.618 * limbs) % limbs);
      const radial = 0.90 + 0.16 * random();
      const lift = 0.08 + 0.08 * random();
      anchor = pickAnchor(tierIndex, limbIndex, radial, lift);
    }
    if (anchor) addMotif(anchor, isStar);
    else unplaced.push({ isStar, tierFloat });
  }

  // Search adjacent tiers when the seeded attempts exhaust a crowded tier.
  for (const { isStar, tierFloat } of unplaced) {
    const tiers = Array.from({ length: maxTier - minTier + 1 }, (_, i) => minTier + i)
      .sort((a, b) => Math.abs(a - tierFloat) - Math.abs(b - tierFloat));
    let anchor;
    for (const tier of tiers) {
      for (let limb = 0; limb < canopyTiers[tier][2] && !anchor; limb++) {
        anchor = pickAnchor(tier, limb, 1, .12);
      }
      if (anchor) break;
    }
    if (anchor) addMotif(anchor, isStar, () => .5);
  }

  const totalPoints = motifs.reduce((sum, m) => sum + m.particles, 0);
  const positions = new Float32Array(totalPoints * 3);
  const locals = new Float32Array(totalPoints * 3);
  const meta = new Float32Array(totalPoints * 4); // [size, phase, tilt, isStar]
  const seeds = new Float32Array(totalPoints);

  let ptr = 0;
  for (const m of motifs) {
    for (let j = 0; j < m.particles; j++) {
      const [lx, ly] = m.isStar ? starPoint(random) : heartPoint(j, m.particles, true);
      positions[ptr * 3] = m.anchor.x;
      positions[ptr * 3 + 1] = m.anchor.y;
      positions[ptr * 3 + 2] = m.anchor.z;
      locals[ptr * 3] = lx;
      locals[ptr * 3 + 1] = ly;
      locals[ptr * 3 + 2] = 0;
      meta[ptr * 4] = m.size;
      meta[ptr * 4 + 1] = m.phase;
      meta[ptr * 4 + 2] = m.tilt;
      meta[ptr * 4 + 3] = m.isStar ? 1 : 0;
      seeds[ptr] = random();
      ptr++;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('localPos', new BufferAttribute(locals, 3));
  geometry.setAttribute('meta', new BufferAttribute(meta, 4));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 1));

  const mesh = new Points(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 1 },
      uTint: { value: new Vector3(1, .86, .88) },
      ...flight,
    },
    vertexShader: `
      attribute vec3 localPos;
      attribute vec4 meta;
      attribute float seed;
      uniform float uTime, uDpr, uAlpha;
      varying float vLight, vStar;
      ${treeFlight}
      void main() {
        float scale = meta.x;
        float phase = meta.y;
        float breathe = 0.94 + 0.08 * sin(uTime * 1.15 + phase);
        float ang = meta.z + sin(uTime * 0.55 + phase) * 0.06;
        float ca = cos(ang), sa = sin(ang);
        vec2 rotated = mat2(ca, -sa, sa, ca) * (localPos.xy * scale * breathe);
        // Billboard cleanly in view space so every mini star & heart is crisp from any angle.
        float spread = uWeights.y + uWeights.z;
        vec4 eye = modelViewMatrix * vec4(flyFromTree(position, seed, .93), 1.);
        eye.xy += rotated * (1. - spread * .68);
        gl_Position = projectionMatrix * eye;
        float twinkle = .75 + .25 * pow(.5 + .5 * sin(uTime * (2.2 + seed * 2.8) + seed * 91. + phase), 2.5);
        float spark = smoothstep(.91, .99, seed);
        gl_PointSize = max(1., uDpr * (1.05 + .80 * twinkle + spread * 2.9 * spark) * clamp(15. / -eye.z, .56, 1.55));
        vStar = meta.w;
        vLight = uAlpha * (.68 + .32 * twinkle) * (.90 + .10 * sin(uTime * .9 + phase));
        vLight *= mix(1., .20 + .50 * spark, spread);
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      varying float vLight, vStar;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float d = dot(p, p);
        vec3 starColor = mix(vec3(1., .91, .73), mix(uTint, vec3(1., .97, .93), .62), .38);
        vec3 heartColor = mix(vec3(1., .76, .83), mix(uTint, vec3(1., .92, .94), .48), .32);
        vec3 color = mix(heartColor, starColor, vStar);
        float alpha = vLight * exp(-d * 3.6) * (1. - smoothstep(.42, .95, d));
        gl_FragColor = vec4(color, alpha);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

export function lightRibbons() {
  const total = 20000;
  const geometry = seeded(total, 4, (r, i) => [i / total, r(), r(), r()]);
  return points(geometry, {
    uBuild: { value: 0 }, uDpr: { value: 1 }, uTime: { value: 0 }, uAlpha: { value: 1 },
    uRadiusScale: { value: 1 }, uFine: { value: 1 }, uFrontDesign: { value: 0 },
  }, `
    attribute vec4 seed;
    uniform float uBuild, uDpr, uTime, uAlpha, uRadiusScale, uFine, uFrontDesign;
    varying float vLight, vCore, vHalo, vPulse;
    void main() {
      bool isCore = seed.y < .54;
      bool isHalo = !isCore && seed.y < .78;
      // Continuous spiral progress from bottom (0) to crown (1), smoothly rotating around the tree.
      float h = seed.x;
      float turns = 4.45;
      float spin = uTime * .14;
      float angle = -h * 6.283185 * turns + 2.02 + spin;
      // Clear envelope outside the wide feathered noble-fir cone so the spiral reads uninterrupted.
      float baseR = 2.51 * pow(max(0., 1. - h * .95), 1.18) + .16;
      baseR -= .18 * smoothstep(.025, .12, h) * (1. - smoothstep(.30, .74, h));
      float breathe = 1. + .04 * sin(h * 12. + .6 + uTime * .45);
      float r = baseR * breathe * mix(uRadiusScale, 1., smoothstep(.03, .65, h));
      float y = -2.17 + pow(h, .84) * 5.25;
      // Start registered to the hero artwork at t=0, then continuously rotate & flow.
      if (uFrontDesign > .5) {
        angle = 4.22 - h * 6.283185 * 4.16 + spin;
        baseR = 2.13 * pow(1. - h * .95, .77) + .064;
        r = baseR + .30 * (1. - h);
        y = -2.23 + 5.30 * pow(h, 1.19) + .30 * sin(h * 3.141593);
      }
      // Crisp razor-silky core thread; tight subtle aura; sparkling comet-dust wake drifting behind.
      float jitter = isCore ? .010 : isHalo ? (.028 + .072 * seed.z) : (.065 + .26 * pow(seed.z, 1.45));
      float wakeBack = isCore ? 0. : isHalo ? -seed.w * .022 : -seed.w * (.11 + .05 * sin(uTime * .7 + seed.z * 21.));
      float aWake = angle + wakeBack;
      float rWake = r + (seed.z - .5) * jitter * (isCore ? 1. : 1.15);
      float yWake = y + (seed.w - .5) * jitter * (isCore ? .65 : 1.0);
      vec3 pos = vec3(cos(aWake) * rWake, yWake, sin(aWake) * rWake * mix(1., .98, uFrontDesign));
      vec4 eye = modelViewMatrix * vec4(pos, 1.);
      vec4 center = modelViewMatrix * vec4(0., yWake, 0., 1.);
      gl_Position = projectionMatrix * eye;
      // Smooth 3D wrap-around occlusion: front arcs gleam, back arcs glide softly behind the tree.
      float relativeDepth = (eye.z - center.z) / baseR;
      float front = smoothstep(-.42, .28, relativeDepth);
      float depthShade = mix(.14, 1.08, front);
      depthShade *= mix(1., mix(.42, 1., smoothstep(.035, .45, abs(relativeDepth))), uFrontDesign);
      // Traveling bright comet/pulse waves climbing upward along the rotating spiral.
      float wave1 = pow(.5 + .5 * sin(h * 12.56637 - uTime * 1.55), 6.);
      float wave2 = pow(.5 + .5 * sin(h * 6.283185 - uTime * .92 + 2.1), 8.);
      float pulse = clamp(wave1 + wave2 * .85, 0., 1.2);
      float flow = (.78 + .22 * sin(h * 22. - uTime * 1.6)) * (1. + 1.05 * pulse);
      float twinkle = isCore ? 1. : isHalo ? .92 : (.36 + .64 * pow(.5 + .5 * sin(uTime * 3.8 + seed.z * 127.), 4.));
      float ends = smoothstep(0., .018, h) * (1. - smoothstep(.95, 1., h));
      vCore = isCore ? 1. : 0.;
      vHalo = isHalo ? 1. : 0.;
      vPulse = pulse;
      bool silkyGlow = isCore && fract(seed.z * 37.3) < .24;
      float size = isCore ? (silkyGlow ? 3.4 : 1.55 + .36 * seed.z) : isHalo ? (2.6 + 1.8 * seed.w) : (0.95 + 1.35 * seed.w);
      size *= (1. + .28 * pulse * vCore);
      size *= mix(1., .70, smoothstep(.31, 1., h));
      gl_PointSize = max(1., uDpr * size * uFine * clamp(15. / -eye.z, .64, 1.62));
      float alpha = isCore ? (silkyGlow ? .20 : .86) : isHalo ? .046 : .44 * (1. - seed.z * .48);
      alpha *= mix(1., isCore ? .56 : .78, uFrontDesign);
      alpha *= mix(1., .84, smoothstep(.40, 1., h));
      vLight = uAlpha * alpha * depthShade * flow * twinkle * ends * smoothstep(.04, .18, uBuild - h);
    }`, `
    varying float vLight, vCore, vHalo, vPulse;
    uniform float uFrontDesign;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      // #FFE8BE silky champagne core + crisp warm-gold highlight on traveling comet crests.
      vec3 c = mix(vec3(.92, .77, .54), vec3(1., .92, .77), vCore * .82 + exp(-d * 8.) * .18);
      c = mix(c, vec3(1., .82, .67), uFrontDesign * .48);
      c = mix(c, vec3(1., .97, .89), min(1., vPulse * .55 * vCore));
      float falloff = exp(-d * mix(3.2, 5.2, vCore)) * (1. - smoothstep(.46, .96, d));
      gl_FragColor = vec4(c, vLight * falloff);
    }`);
}

const TRACK_POINTS = 4801;
const TAIL_POINTS = 92;
const TAIL_SPAN = .048;
const TRACK_PERIOD = 10.6;

export class SpiralTrack extends Points {
  constructor(phone, flight) {
    const curve = new CatmullRomCurve3(Array.from({ length: 145 }, (_, i) => {
      const height = i / 144;
      const angle = 2.60 - height * 4.18 * 2 * Math.PI;
      const radius = .16 + 2.84 * (1 - .95 * height ** 1.15) ** 1.18;
      return new Vector3(Math.cos(angle) * radius, -2.99 + 6.02 * height, Math.sin(angle) * radius);
    }));
    curve.arcLengthDivisions = 1024;
    const count = TRACK_POINTS + TAIL_POINTS + 1;
    const positions = new Float32Array(count * 3);
    curve.getSpacedPoints(TRACK_POINTS - 1).forEach((p, i) => p.toArray(positions, i * 3));
    const style = new Float32Array(count * 2);
    for (let i = 0; i < TRACK_POINTS; i++) style[i * 2 + 1] = i / (TRACK_POINTS - 1);
    style[TRACK_POINTS * 2] = 2;
    for (let i = 1; i <= TAIL_POINTS; i++) style.set([1, i / TAIL_POINTS], (TRACK_POINTS + i) * 2);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage));
    geometry.setAttribute('style', new BufferAttribute(style, 2));
    super(geometry, new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: AdditiveBlending,
      uniforms: {
        uDpr: { value: 1 }, uAlpha: { value: 0 }, uTravel: { value: 0 },
        uFine: { value: phone ? .89 : 1 },
        ...flight,
      },
      vertexShader: `
        attribute vec2 style;
        uniform float uDpr, uAlpha, uTravel, uFine;
        varying float vLight, vHead, vTail;
        ${treeFlight}
        void main() {
          float spread = uWeights.y + uWeights.z;
          vHead = step(1.5, style.x);
          vTail = step(.5, style.x) - vHead;
          float isRail = 1. - vHead - vTail;
          float piece = fract(floor(style.y * 486.) * .61803399 + style.x * .27);
          vec3 p = flyFromTree(position, piece, .91);
          vec4 eye = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * eye;
          float depth = (eye.z - (modelViewMatrix * vec4(0., position.y, 0., 1.)).z)
            / max(.22, length(position.xz));
          float front = smoothstep(-.33, .55, depth);
          float rail = smoothstep(0., .018, style.y) * (1. - smoothstep(.985, 1., style.y))
            * mix(.11, .46, front);
          // At either end the entire moving highlight is dark before the wrap.
          float cycle = smoothstep(.004, .034, uTravel) * (1. - smoothstep(.947, .992, uTravel));
          float tail = (1. - style.y) * (1. - style.y)
            * smoothstep(0., .016, uTravel - style.y * ${TAIL_SPAN});
          // Triple the rail's core diameter. Divide its point intensity by the
          // most of that factor to account for the extra overlap along the curve.
          float core = mix(2.15 * 3., 1.9, smoothstep(0., .78, spread));
          float size = core * isRail + mix(2.15, 15.65, vHead) * vHead
            + mix(2.4, 6., 1. - style.y) * vTail;
          size *= 1. - .58 * spread * vHead;
          gl_PointSize = max(1., uDpr * size * uFine * clamp(15. / -eye.z, .65, 1.5));
          float filigree = .88 + .12 * sin(style.y * 159.);
          float fleck = mix(filigree, mix(.17, .88, piece * piece), spread);
          vLight = uAlpha * (rail * isRail * fleck / 2.1
            + cycle * mix(.45, 1., front) * (vHead * 3.6 + vTail * tail * .77) * (1. - .70 * spread));
        }`,
      fragmentShader: `
        varying float vLight, vHead, vTail;
        void main() {
          vec2 p = gl_PointCoord * 2. - 1.;
          float d = dot(p, p);
          float profile = exp(-d * mix(4.3, 12., vHead)) + vHead * .16 * exp(-d * 3.3);
          vec3 gold = mix(vec3(1., .86, .66), vec3(1., .76, .49), vTail * .33);
          vec3 color = mix(gold, vec3(1., .98, .88), vHead * exp(-d * 9.));
          gl_FragColor = vec4(color, vLight * profile * (1. - smoothstep(.48, 1., d)));
        }`,
    }));
    this.frustumCulled = false;
    this.curve = curve;
    this.sample = new Vector3();
  }

  update(time, alpha) {
    this.visible = alpha > .01;
    if (!this.visible) return;
    const travel = (time % TRACK_PERIOD) / TRACK_PERIOD;
    this.material.uniforms.uTravel.value = travel;
    this.material.uniforms.uAlpha.value = alpha;
    const positions = this.geometry.attributes.position;
    for (let i = 0; i <= TAIL_POINTS; i++) {
      this.curve.getPointAt(Math.max(0, travel - i / TAIL_POINTS * TAIL_SPAN), this.sample)
        .toArray(positions.array, (TRACK_POINTS + i) * 3);
    }
    positions.clearUpdateRanges();
    positions.addUpdateRange(TRACK_POINTS * 3, (TAIL_POINTS + 1) * 3);
    positions.needsUpdate = true;
  }
}

export function fireflies() {
  const geometry = seeded(56, 4, (r) => [3.1 + r() * 2.4, r() * 6.2832, r() * 6. - 3.2, r()]);
  return points(geometry, { uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 0 } }, `
    attribute vec4 seed;
    uniform float uTime, uDpr, uAlpha;
    varying float vLight;
    void main() {
      float a = seed.y + uTime * (.08 + seed.w * .07);
      float y = seed.z + sin(uTime * (.4 + seed.w * .5) + seed.y * 5.) * .45;
      vec4 view = modelViewMatrix * vec4(cos(a) * seed.x, y, sin(a) * seed.x, 1.);
      gl_Position = projectionMatrix * view;
      float flicker = .55 + .45 * sin(uTime * (2. + seed.w * 3.) + seed.y * 9.);
      gl_PointSize = uDpr * (7. + seed.w * 6.) * clamp(15. / -view.z, .6, 1.7);
      vLight = uAlpha * flicker * .5;
    }`, `
    varying float vLight;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.;
      float d = dot(p, p);
      gl_FragColor = vec4(1., .84, .55, vLight * (exp(-d * 14.) + exp(-d * 3.) * .35));
    }`);
}

function billboard(width, height, uniforms, fragmentShader) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    vertexShader: `varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * ${width.toFixed(2)}, position.y * ${height.toFixed(2)}, 0., 1.);
      }`,
    fragmentShader,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export function floorMirror() {
  const geometry = new PlaneGeometry(15, 15).rotateX(-Math.PI / 2).translate(0, GROUND - .004, 0);
  return new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uAlpha: { value: 0 }, uLow: { value: new Vector3() }, uHigh: { value: new Vector3() } },
    vertexShader: `
      varying vec2 vFloor;
      void main() {
        vFloor = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float uAlpha;
      uniform vec3 uLow, uHigh;
      varying vec2 vFloor;
      void main() {
        vec2 p = vFloor;
        float spread = exp(-dot(p, p) * .090);
        float sheen = exp(-p.x * p.x * .58 - (p.y - 1.2) * (p.y - 1.2) * .36);
        float fade = 1. - smoothstep(4.8, 7.3, length(p));
        gl_FragColor = vec4(mix(uLow, uHigh, .49), (spread * .13 + sheen * .13) * fade * uAlpha);
      }`,
  }));
}

// A soft volumetric glow inside the cone.
export function innerGlow() {
  const mesh = billboard(3.4, 3.7, { uAlpha: { value: 0 }, uLow: { value: new Vector3() }, uHigh: { value: new Vector3() } }, `
    uniform float uAlpha;
    uniform vec3 uLow, uHigh;
    varying vec2 vPos;
    void main() {
      float h = vPos.y * .5 + .5;
      float width = max(.04, (1. - h) * .85);
      float d = abs(vPos.x) / width;
      float glow = exp(-d * d * 2.6) * smoothstep(0., .12, h) * (1. - smoothstep(.85, 1., h));
      // A warm ambient glow inside the tree; warm palettes lean further towards amber.
      float warm = clamp((uLow.r - uLow.b) * 3., 0., 1.);
      vec3 tint = mix(uLow, uHigh, .45) * mix(vec3(1.), vec3(1.08, .9, .78), warm);
      float warmHeart = exp(-d * d * 4.5 - pow((h - .51) * 3.2, 2.)) * smoothstep(.05, .24, h);
      gl_FragColor = vec4(tint, (glow * .09 + warmHeart * .105) * uAlpha);
    }`);
  mesh.position.y = -.1;
  return mesh;
}

// Restrained pearl center glint behind the crisp 8-point crystalline filigree crown star.
export function starFlare() {
  return billboard(2.0, 2.0, {
    uAge: { value: -1 }, uTime: { value: 0 }, uAlpha: { value: 1 }, uSoft: { value: 0 },
    uTint: { value: new Vector3(1, .90, .92) }, uFrontDesign: { value: 0 },
  }, `
    uniform float uAge, uTime, uAlpha, uSoft, uFrontDesign;
    uniform vec3 uTint;
    varying vec2 vPos;
    void main() {
      vec2 p = vPos * 2.0;
      float r = length(p);
      float ignite = uAge < 0. ? 0. : smoothstep(0., .1, uAge) * exp(-uAge * .9);
      float rest = .32 + .03 * sin(uTime * 1.25);
      float k = ignite * .45 + rest;
      float core = exp(-r * r * mix(42., 28., uSoft)) * .95 + exp(-r * r * 6.) * mix(.18, .37, uSoft);
      // Subtle hairline sheen strictly reinforcing the 8 crystalline points without blurring them.
      float cross = (exp(-abs(p.y) * 90.) * exp(-abs(p.x) * 3.2) + exp(-abs(p.x) * 90.) * exp(-abs(p.y) * 2.8)) * .48;
      float diag = (exp(-abs(p.x - p.y) * 85.) + exp(-abs(p.x + p.y) * 85.)) * exp(-r * 3.8) * .36;
      vec3 pearl = mix(vec3(1., .97, .98), vec3(1., .90, .84), uSoft);
      vec3 color = mix(uTint, pearl, .45) * (core + cross + diag);
      if (uFrontDesign > .5) {
        // A luminous core under the filigree keeps the star warm between its rays.
        float filled = 1.90 * exp(-r * r * 11.) + .42 * exp(-r * r * 3.8);
        color = vec3(1., .80, .73) * (filled + (cross + diag) * .85);
      }
      float light = max(color.r, max(color.g, color.b));
      gl_FragColor = vec4(color / max(light, .001), clamp(light * k * uAlpha, 0., 1.) * (1. - smoothstep(1.3, 2.0, r)));
    }`);
}
