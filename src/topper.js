import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three';
import { heartOutline, randomSource } from './particles.js';
import { treeFlight } from './tree-flight.js';

const TAU = 2 * Math.PI;
const starVertices = Array.from({ length: 10 }, (_, i) => {
  const theta = i * TAU / 10;
  const r = i % 2 ? .39 : 1;
  return [Math.sin(theta) * r, Math.cos(theta) * r];
});

// Ornate crystalline 8-point filigree starburst matching Option-B:
// crisp diamond ray outlines, central faceted spine on each ray, delicate inner star webbing,
// and tiny sparkling dust particles along the edges.
export function starPoint(random) {
  const mode = random();
  if (mode < .22) {
    // Soft glittering pearl-pink diamond core filling the center of the 8-point crown.
    const a = random() * TAU;
    const r = Math.pow(random(), 1.3) * .24;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  const ray = Math.floor(random() * 8);
  const cardinal = ray % 2 === 0;
  const maxR = cardinal ? (ray === 0 || ray === 4 ? 1.15 : 1.02) : .78;
  const halfBase = cardinal ? .17 : .125;
  const a = ray * TAU / 8;
  const sa = Math.sin(a), ca = Math.cos(a);
  if (mode < .56) {
    // Crisp diamond ray edge outline.
    const side = random() < .5 ? -1 : 1;
    const t = Math.pow(random(), .92);
    const r = .12 + t * (maxR - .12);
    const edgeW = (1 - t) * halfBase;
    const jitter = (random() - .5) * .014;
    return [sa * r + ca * (side * edgeW + jitter), ca * r - sa * (side * edgeW + jitter)];
  }
  if (mode < .76) {
    // Glittering crystalline fill inside each diamond ray facet.
    const side = random() < .5 ? -1 : 1;
    const t = Math.pow(random(), .95);
    const r = .12 + t * (maxR - .12);
    const innerW = (1 - t) * halfBase * Math.pow(random(), .7);
    return [sa * r + ca * side * innerW, ca * r - sa * side * innerW];
  }
  if (mode < .89) {
    // Inner geometric filigree cross-web connecting adjacent rays around the octagonal waist.
    const nextA = (ray + 1) * TAU / 8;
    const mixT = random();
    const r0 = cardinal ? .36 : .29;
    const r1 = cardinal ? .29 : .36;
    const x = (Math.sin(a) * r0) * (1 - mixT) + (Math.sin(nextA) * r1) * mixT;
    const y = (Math.cos(a) * r0) * (1 - mixT) + (Math.cos(nextA) * r1) * mixT;
    return [x + (random() - .5) * .012, y + (random() - .5) * .012];
  }
  // Delicate short secondary hairline needles halfway between the 8 main rays.
  const midA = (ray + .5) * TAU / 8;
  const t = Math.pow(random(), .95);
  const r = .16 + t * .30;
  return [Math.sin(midA) * r + (random() - .5) * .008, Math.cos(midA) * r + (random() - .5) * .008];
}

export function heartPoint(index, count, outline = false) {
  // Equal arc-length steps keep the lobes, cleft and point equally well sampled.
  const [x, y] = heartOutline((index + .5) / count);
  const band = (index * .61803398875) % 1;
  // A decorrelated hash for the inner fill avoids radial stripes along the arc.
  const fill = Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1;
  const r = outline ? .67 + .33 * band : index % 5 ? .78 + .22 * band : .30 + .48 * Math.sqrt(fill);
  return [x * .35 * r, ((y - .46) * (5.55 / 16) + .125) * r];
}

function snowPoint(index, count) {
  const arm = index % 6;
  const a = arm * TAU / 6;
  const row = Math.floor(index / 6);
  const band = (row * .61803398875 + arm * .133) % 1 - .5;
  const lane = row % 6;
  const t = (Math.floor(row / 6) + .5) / Math.ceil(count / 36);
  let x = band * .10;
  let y = .035 + .97 * t;
  if (lane >= 2) {
    const outer = lane >= 4;
    const side = lane % 2 ? 1 : -1;
    x = side * (outer ? .225 : .27) * t + band * .068;
    y = (outer ? .64 : .36) + (outer ? .19 : .215) * t;
  }
  return [Math.sin(a) * y + Math.cos(a) * x, Math.cos(a) * y - Math.sin(a) * x];
}

const denseFigure = (kind) => kind === 'heart' || kind === 'snowflake';

export function figure(kind, custom, count = kind === 'star' ? 2400 : denseFigure(kind) ? 2880 : 1450) {
  const random = randomSource(937153);
  const positions = new Float32Array((count + 1) * 3);
  const seeds = new Float32Array(count + 1);
  const sampler = kind === 'heart' ? heartPoint : snowPoint;
  const dense = denseFigure(kind);
  seeds[0] = -1;
  for (let i = 1; i <= count; i++) {
    const [x, y] = kind === 'custom' && custom?.length
      ? custom[Math.floor(random() * custom.length)] : dense ? sampler(i - 1, count) : starPoint(random);
    positions.set([x, y, (random() - .5) * (dense ? .004 : .012)], i * 3);
    seeds[i] = random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 1));
  return geometry;
}

export function luminousFigure(kind, count, flight) {
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: {
      time: { value: 0 }, opacity: { value: 1 }, dpr: { value: 1 },
      tint: { value: new Vector3(1, .72, .44) }, flare: { value: 1 },
      bold: { value: denseFigure(kind) ? 1 : 0 },
      ...flight,
    },
    vertexShader: `attribute float seed;
      uniform float time, dpr, flare, bold;
      varying float vSeed, vLight;
      ${flight ? `${treeFlight}
        uniform float uFlightScale;` : ''}
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        float spread = 0.;
        ${flight ? `
          spread = uWeights.y + uWeights.z;
          if (spread > .0001) {
            vec3 home = (modelMatrix * vec4(position, 1.)).xyz / uFlightScale;
            eye = viewMatrix * vec4(flyFromTree(home, abs(seed), .91) * uFlightScale, 1.);
          }` : ''}
        gl_Position = projectionMatrix * eye;
        float s = .5 + .5 * sin(seed * 291. + time * (3. + seed * 4.));
        float spark = smoothstep(.94, .998, seed);
        // Heart and snowflake outlines use thicker, brighter grains so the motif reads at a glance.
        float size = (.9 + s * 1.15) * (1. + .62 * bold) * mix(1., clamp(15. / -eye.z, .55, 1.60), spread);
        gl_PointSize = (seed < 0. ? 34. * flare : size * (1. + spread * (.42 + 2.2 * spark))) * dpr;
        vSeed = seed;
        vLight = (.32 + s * .42) * (1. + .22 * bold) * mix(1., .42 + .32 * spark, spread);
      }`,
    fragmentShader: `uniform float opacity, flare;
      uniform vec3 tint;
      varying float vSeed, vLight;
      ${flight ? 'uniform vec3 uWeights;' : ''}
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float d = dot(p,p);
        float a = vLight * exp(-d*2.) * (1.-smoothstep(.45,1.,d));
        if (vSeed < 0.) {
          float halo = exp(-d * 5.);
          float cross = exp(-min(abs(p.x), abs(p.y))*91. - sqrt(d)*5.);
          a = (halo * .25 + cross * .55) * flare * (1.-smoothstep(.45,1.,d));
          ${flight ? 'a *= 1. - smoothstep(0., .24, uWeights.y + uWeights.z);' : ''}
        }
        gl_FragColor = vec4(tint, a * opacity);
      }`,
  });
  const points = new Points(figure(kind, null, count), material);
  points.frustumCulled = false;
  return points;
}

export async function importSilhouette(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 72;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const scale = 68 / Math.max(bitmap.width, bitmap.height);
  const width = bitmap.width * scale, height = bitmap.height * scale;
  ctx.drawImage(bitmap, (72 - width) / 2, (72 - height) / 2, width, height);
  bitmap.close();
  const pixels = ctx.getImageData(0, 0, 72, 72).data;
  const candidates = [];
  for (let y = 0; y < 72; y++) {
    for (let x = 0; x < 72; x++) {
      const i = (y * 72 + x) * 4;
      if (pixels[i + 3] > 128 && Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 235) candidates.push([x, y]);
    }
  }
  // A light silhouette on a transparent background is also a usable shape.
  if (candidates.length < 12) {
    for (let i = 0; i < 72 * 72; i++) {
      if (pixels[i * 4 + 3] > 128) candidates.push([i % 72, Math.floor(i / 72)]);
    }
    if (candidates.length > width * height * .86) throw new Error('Upload a shape with a visible silhouette.');
  }
  if (candidates.length < 12) throw new Error('The shape has too few visible pixels.');
  const xs = candidates.map(([x]) => x), ys = candidates.map(([, y]) => y);
  const left = Math.min(...xs), top = Math.min(...ys), right = Math.max(...xs), bottom = Math.max(...ys);
  const radius = Math.max(right - left, bottom - top, 1) / 2;
  return candidates.map(([x, y]) => [
    Math.round((x - (left + right) / 2) / radius * 1000) / 1000,
    Math.round(((top + bottom) / 2 - y) / radius * 1000) / 1000,
  ]);
}
