import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, MathUtils, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, Points, ShaderMaterial, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GROUND } from './fir.js';
import { crystalGlass } from './gift-materials.js';

const WIDTH = .642;
const HEIGHT = .647;
const LID = .155;
const BAND = .085;
const TURN = Math.PI / 4;
const { lerp, smoothstep } = MathUtils;

export const giftPlacements = [
  { x: -1.18, z: 3.26, size: [.96, .95, .91], yaw: .57, lean: .057, glow: .88, rise: 1.24,
    ribbon: ['#d39882', '#e1aa79', '#d7a4aa'] },
  { x: 1.38, z: 3.18, size: [1.13, .54, .77], yaw: -.31, lean: .019, glow: .65, rise: 1.08,
    ribbon: ['#e6c087', '#f0ca7b', '#e8d3a6'] },
  { x: 3.06, z: 1.42, size: [.66, 1.12, .69], yaw: .28, lean: -.034, glow: .56, rise: 1.21,
    ribbon: ['#9dbfda', '#a7c1c9', '#adcaff'] },
  { x: .20, z: -3.45, size: [.74, .81, .69], yaw: -.52, lean: .026, glow: .56, rise: 1.18,
    ribbon: ['#bd95b8', '#cb9eac', '#c0ace7'] },
  { x: -3.28, z: -.74, size: [.77, .92, .69], yaw: .31, lean: -.036, glow: .54, rise: 1.24,
    ribbon: ['#b78f9a', '#bf9b78', '#9eb1cf'] },
  { x: -2.62, z: 2.36, size: [.78, .53, .68], yaw: -.24, lean: .023, glow: .59, rise: 1.13,
    ribbon: ['#91bab5', '#a1b983', '#a2cad2'] },
  { x: -2.28, z: -2.64, size: [.60, .64, .65], yaw: .74, lean: .019, glow: .51, rise: 1.09,
    ribbon: ['#d49f74', '#d6a58e', '#b799c2'] },
  { x: 2.35, z: -2.61, size: [.97, .61, .64], yaw: -.47, lean: -.027, glow: .55, rise: 1.08,
    ribbon: ['#a99ec8', '#d7aace', '#b2b8ed'] },
  { x: 3.38, z: -.63, size: [.54, .69, .61], yaw: .48, lean: .024, glow: .51, rise: 1.11,
    ribbon: ['#d3a5a0', '#e8bf96', '#d4b4c9'] },
  { x: -2.02, z: 3.08, size: [.49, .48, .49], yaw: -.30, lean: .013, glow: .45, rise: 2.03, inner: true,
    ribbon: ['#a896bb', '#c8a5bc', '#b5b8e6'] },
  { x: -.43, z: 3.18, size: [.43, .47, .46], yaw: .29, lean: -.017, glow: .45, rise: 2.06, inner: true,
    ribbon: ['#d7b68e', '#dbad75', '#c8d7d5'] },
  { x: 2.12, z: 2.81, size: [.51, .72, .46], yaw: .14, lean: .019, glow: .51, rise: 2.19, inner: true,
    ribbon: ['#c18fae', '#bd8d94', '#c89dd9'] },
  { x: 3.35, z: .46, size: [.72, .42, .47], yaw: -.72, lean: -.012, glow: .43, rise: 1.94, inner: true,
    ribbon: ['#acadcf', '#c0c3aa', '#9cb7d6'] },
  { x: 3.00, z: -1.72, size: [.52, .57, .54], yaw: .45, lean: .021, glow: .47, rise: 2.08, inner: true,
    ribbon: ['#c78b7c', '#d58a70', '#d48ca3'] },
  { x: 1.30, z: -3.17, size: [.59, .51, .53], yaw: .53, lean: -.019, glow: .41, rise: 2.12, inner: true,
    ribbon: ['#a6b9a8', '#b4bd89', '#a0c2bd'] },
  { x: -.89, z: -3.22, size: [.58, .42, .49], yaw: -.16, lean: .011, glow: .40, rise: 2.02, inner: true,
    ribbon: ['#d0aaa9', '#e1b3a1', '#c5a5d0'] },
  { x: -2.98, z: -1.70, size: [.48, .65, .48], yaw: .22, lean: -.015, glow: .44, rise: 2.15, inner: true,
    ribbon: ['#9aaac9', '#bbb6b1', '#94b8df'] },
  { x: -3.36, z: .40, size: [.52, .53, .51], yaw: .49, lean: .016, glow: .43, rise: 2.04, inner: true,
    ribbon: ['#c8b58b', '#d5c58c', '#b8ccc8'] },
  { x: -3.14, z: 1.44, size: [.57, .46, .51], yaw: -.52, lean: .020, glow: .50, rise: 1.98, inner: true,
    ribbon: ['#b3829a', '#c998a1', '#b597cc'] },
].map((gift) => ({
  ...gift,
  footprint: .346 * Math.hypot(gift.size[0], gift.size[2]) + .042,
}));

export function giftForeground(sin, cos) {
  return giftPlacements.reduce((depth, { x, z, footprint }) => Math.max(depth, x * sin + z * cos + footprint), 0);
}

export const giftRadius = Math.max(...giftPlacements.map(({ x, z, footprint }) => Math.hypot(x, z) + footprint));

function satinStrip(steps, point, halfWidth) {
  const vertices = [], uv = [], colors = [], indices = [];
  const sides = 4;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y, z, roll, axis = [0, Math.sin(roll), Math.cos(roll)]] = point(t);
    for (let side = 0; side <= sides; side++) {
      const edge = 2 * side / sides - 1;
      const width = halfWidth(t) * edge;
      const fold = (1 - edge * edge) * .014 * Math.sin(Math.PI * t);
      vertices.push(x + axis[0] * width, y + axis[1] * width + Math.cos(roll) * fold,
        z + axis[2] * width - Math.sin(roll) * fold);
      uv.push(edge * .5 + .5, t);
      const sheen = .74 + .43 * edge * edge + .15 * Math.sin(t * 17 + edge * 2.4);
      colors.push(sheen, sheen * .99, sheen * .96);
      if (i === 0 || side === sides) continue;
      const a = (i - 1) * (sides + 1) + side;
      const b = a + sides + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const strip = new BufferGeometry();
  strip.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3));
  strip.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  strip.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  strip.setIndex(indices);
  strip.computeVertexNormals();
  return strip;
}

function joined(pieces) {
  const surfaces = pieces.map((piece) => piece.index ? piece.toNonIndexed() : piece);
  const geometry = mergeGeometries(surfaces);
  for (const piece of surfaces) piece.dispose();
  for (const piece of pieces) if (piece.index) piece.dispose();
  return geometry;
}

function giftGeometry() {
  const box = (w, h, d, bevel, x, y, z) => new RoundedBoxGeometry(w, h, d, 2, bevel).translate(x, y, z);
  const lidWidth = WIDTH + .045;
  const shell = box(WIDTH, HEIGHT - LID, WIDTH, .022, 0, (HEIGHT - LID) / 2, 0);
  // The body is open under the fitted lid, so its top is not a second reflective pane.
  const top = shell.groups.find(({ materialIndex }) => materialIndex === 2);
  const walls = [];
  for (let i = 0; i < shell.attributes.position.count; i++) {
    if (i < top.start || i >= top.start + top.count) walls.push(i);
  }
  shell.setIndex(walls);
  shell.clearGroups();
  const lid = box(lidWidth, LID, lidWidth, .023, 0, HEIGHT - LID / 2 + .003, 0);

  const bands = [
    box(lidWidth, .009, BAND, .003, 0, HEIGHT + .005, 0),
    box(BAND, .009, lidWidth, .003, 0, HEIGHT + .008, 0),
    box(BAND, .052, BAND * .78, .017, 0, HEIGHT + .030, 0),
  ];
  const frame = [];
  for (const side of [-1, 1]) {
    const face = side * (WIDTH / 2 + .004);
    const lidFace = side * (lidWidth / 2 + .003);
    const bodyHeight = HEIGHT - LID;
    bands.push(
      box(.011, bodyHeight, BAND, .004, face, bodyHeight / 2, 0),
      box(BAND, bodyHeight, .011, .004, 0, bodyHeight / 2, face),
      box(.010, LID, BAND, .004, lidFace, HEIGHT - LID / 2, 0),
      box(BAND, LID, .010, .004, 0, HEIGHT - LID / 2, lidFace),
    );
    // Polished edges trace the lid and the thin glass walls.
    for (const y of [.014, bodyHeight, HEIGHT - .012]) {
      const span = y >= bodyHeight ? lidWidth : WIDTH;
      const edge = side * (span / 2 - .004);
      frame.push(box(span, .009, .009, .003, 0, y, edge), box(.009, .009, span, .003, edge, y, 0));
    }
    for (const other of [-1, 1]) {
      frame.push(box(.011, bodyHeight - .018, .011, .003,
        side * (WIDTH / 2 - .005), bodyHeight / 2, other * (WIDTH / 2 - .005)));
      frame.push(box(.008, LID - .027, .008, .003,
        side * (lidWidth / 2 - .009), HEIGHT - LID / 2, other * (lidWidth / 2 - .009)));
    }
    // The two rolled loops face the front corner and sit lightly over the folded tails.
    const span = side > 0 ? .298 : .280;
    bands.push(satinStrip(42, (t) => {
      const angle = t * 2 * Math.PI;
      const c = Math.cos(angle), s = Math.sin(angle);
      const lean = .36;
      const cs = Math.cos(lean), sn = Math.sin(lean);
      const rx = span * .48, ry = .056;
      const x = -rx * c, y = ry * s;
      const axis = new Vector3(side * (-c * ry * cs - s * rx * sn), -c * ry * sn + s * rx * cs,
        .062 + .024 * Math.cos(angle * 2)).normalize().toArray();
      return [side * (.159 + x * cs - y * sn), HEIGHT + .079 + x * sn + y * cs,
        .064 * s + side * .023 * (1 - c), side * (.35 + .71 * s), axis];
    }, (t) => BAND * (.28 + .14 * Math.sin(Math.PI * t))).rotateY(-TURN));
    bands.push(satinStrip(18, (t) => [
      side * t * (span + .014), HEIGHT + .024 + .030 * Math.sin(Math.PI * t) - t * t * .019,
      t * (side > 0 ? .146 : .11), side * (.29 + t * .53),
    ], (t) => BAND * (t > .90 ? .22 : .37)).rotateY(-TURN));
  }
  for (const band of bands) {
    if (!band.attributes.color) {
      band.setAttribute('color', new BufferAttribute(new Float32Array(band.attributes.position.count * 3).fill(1), 3));
    }
  }
  return { shell, lid, bands: joined(bands), frame: joined(frame) };
}

function giftLights(color, strength) {
  const count = Math.round(215 * strength ** 1.4);
  const positions = [], styles = [];
  const pearl = new Color(color);
  for (let i = 0; i < count; i++) {
    const layer = (i % 3) - 1;
    const side = i >= count * .80;
    const sign = i % 2 ? -1 : 1;
    const u = ((i * 47) % 223) / 223, v = ((i * 61) % 223) / 223;
    const x = side ? sign * (.177 + u * .119) : (u - .5) * .519 + .033 * layer;
    const z = side ? sign * (.180 + v * .113) : (v - .5) * .528 + .012 * layer;
    const height = ((i * 97) % 223) / 223;
    const y = side ? .068 + height * .369 : .042 + Math.pow(height, 1.24) * .435;
    positions.push(x, y, z);
    const size = i % 14 === 0 ? 10.8 : 4.0 + (i % 13) * .44;
    styles.push(size * (1 - .32 * height), i * 1.43, .53 + .46 * ((i * 11) % 17) / 16, Number(side));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aStar', new BufferAttribute(new Float32Array(styles), 4));
  const lights = new Points(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: {
      uAlpha: { value: 0 }, uTime: { value: 0 }, uDpr: { value: 1 },
      uTint: { value: new Vector3(pearl.r, .79 + .17 * pearl.g, .73 + .18 * pearl.b) },
    },
    vertexShader: `
      attribute vec4 aStar;
      uniform float uAlpha, uTime, uDpr;
      varying float vLight, vFlash, vRose;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        float pulse = pow(.5 + .5 * sin(aStar.y + uTime * aStar.z), 2.);
        float layer = .72 + .28 * sin(8. * position.z + aStar.y);
        vFlash = smoothstep(7.9, 10.7, aStar.x);
        vRose = aStar.w;
        float baseFade = mix(.48, 1., smoothstep(.015, .24, position.y));
        vLight = uAlpha * (.45 + .55 * pulse) * layer * baseFade * (1. - .39 * smoothstep(.18, .49, position.y))
          * mix(1., .84, vRose);
        gl_PointSize = aStar.x * (.79 + .27 * pulse) * uDpr * clamp(14.5 / -eye.z, .62, 1.32);
      }`,
    fragmentShader: `
      uniform vec3 uTint;
      varying float vLight, vFlash, vRose;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float d = dot(p, p);
        float bloom = exp(-d * 7.8) * .40;
        float pin = exp(-d * 32.) * .46;
        float rays = vFlash * .18 * (exp(-22. * abs(p.x) - 6. * abs(p.y)) + exp(-22. * abs(p.y) - 6. * abs(p.x)));
        vec3 color = mix(uTint, vec3(1., .66, .66), vRose * .36);
        gl_FragColor = vec4(mix(color, vec3(1., .97, .91), pin * .65), (bloom + pin + rays) * vLight * (1. - smoothstep(.56, 1., d)));
      }`,
  }));
  lights.renderOrder = 3;
  return lights;
}

// Integrate warm light through the glass volume along each view ray. Soft interior falloff keeps
// the corners transparent and lets the individual stars carry the brightest highlights.
function innerLantern() {
  const halfWidth = WIDTH / 2 - .015;
  const height = HEIGHT - LID - .001;
  const geometry = new BoxGeometry(halfWidth * 2, height, halfWidth * 2).translate(0, height / 2, 0);
  const glow = new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uAlpha: { value: 0 }, uTint: { value: new Vector3(1, .77, .69) }, uEye: { value: new Vector3() } },
    vertexShader: `varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float uAlpha;
      uniform vec3 uTint, uEye;
      varying vec3 vLocal;
      void main() {
        const vec3 boxMin = vec3(-${halfWidth.toFixed(4)}, 0., -${halfWidth.toFixed(4)});
        const vec3 boxMax = vec3(${halfWidth.toFixed(4)}, ${height.toFixed(4)}, ${halfWidth.toFixed(4)});
        vec3 ray = normalize(vLocal - uEye);
        vec3 farSide = mix(boxMin, boxMax, step(vec3(0.), ray));
        vec3 distance = abs(farSide - vLocal) / max(vec3(.0001), abs(ray));
        float lengthInGlass = min(distance.x, min(distance.y, distance.z));
        float radiance = 0., coreLight = 0.;
        for (int i = 0; i < 6; i++) {
          vec3 p = vLocal + ray * (lengthInGlass * (float(i) + .5) / 6.);
          float lateral = 1. - smoothstep(.245, ${halfWidth.toFixed(4)}, max(abs(p.x), abs(p.z)));
          float headroom = 1. - smoothstep(.27, .50, p.y);
          float center = exp(-5.7 * dot(p.xz, p.xz));
          float fold = .82 + .18 * sin(25. * p.x + 11. * p.y) * sin(23. * p.z - 8. * p.y);
          radiance += center * lateral * headroom * fold;
          coreLight += exp(-19. * p.y) * center * lateral;
        }
        float volume = 1. - exp(-lengthInGlass * (.67 * radiance + .47 * coreLight) / 6.);
        float hot = min(.62, coreLight * lengthInGlass * .26);
        gl_FragColor = vec4(mix(uTint, vec3(1., .94, .84), hot), volume * uAlpha * 1.38);
      }`,
  }));
  glow.renderOrder = 2;
  return glow;
}

function contactLight(grounded) {
  const geometry = new PlaneGeometry(4.2, 10.5).rotateX(-Math.PI / 2).translate(0, .005, 1.7);
  const mesh = new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: {
      uAlpha: grounded, uTint: { value: new Vector3(.91, .66, .61) },
      uRibbon: { value: new Vector3(1., .71, .53) }, uTime: { value: 0 },
    },
    vertexShader: `varying vec2 vLocal;
      void main() {
        vLocal = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float uTime, uAlpha;
      uniform vec3 uTint, uRibbon;
      varying vec2 vLocal;
      float streak(float x, float center, float width) {
        float q = (x - center) / width;
        return exp(-q * q);
      }
      void main() {
        float x = vLocal.x, z = vLocal.y;
        float reach = max(0., z - .31);
        float contact = exp(-5.4 * x * x - 13. * (z - .24) * (z - .24)) * .42;
        float phase = uTime * .18;
        float drift = sin(reach * 8.6 + phase) * .014 + sin(reach * 19. - x * 38. + phase) * .009;
        float blur = .018 + reach * .024;
        float s = x + drift * smoothstep(0., .46, reach);
        // The streaks soften and merge with travel, mirroring the base, satin and stars.
        float diffuse = exp(-5.7 * s * s / (1. + reach * .28)) * .29;
        float glass = streak(s, -.076, blur * 1.05) * .74 + streak(s, .049, blur * .77) * .88
          + (streak(s, -.34, blur * .95) + streak(s, .33, blur * 1.05)) * .42;
        float satin = streak(s, -.189, blur * 1.37) * .57 + streak(s, .202, blur * 1.52) * .67;
        float fade = smoothstep(.28, .86, z) * exp(-reach * .39) * (1. - smoothstep(4.25, 6.7, reach));
        float ripple = .83 + .17 * cos(reach * 7.1 - phase + x * 3.);
        float farSheen = .095 * exp(-pow((abs(s) - 1.03) * 2.15, 2.) - pow((reach - 3.5) * .56, 2.));
        float shimmer = fade * ripple * (glass * .32 + satin * .34 + diffuse);
        float alpha = contact + shimmer + farSheen * smoothstep(.75, 1.9, reach);
        vec3 color = mix(uTint, uRibbon, satin / max(.40, 2.8 * (glass + satin)));
        gl_FragColor = vec4(color, min(.72, alpha) * uAlpha);
      }`,
  }));
  mesh.renderOrder = 1;
  return mesh;
}

// A rough mirror shows virtual light below the waterline. These diffused streaks carry the
// highlights of the glass edges and ribbons across the planar contact glow.
function reflectedGlow(grounded) {
  const height = 1.15;
  const geometry = new PlaneGeometry(2.3, height).translate(0, -height / 2, .20);
  const mesh = new Mesh(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uAlpha: grounded, uTint: { value: new Vector3(1., .76, .67) }, uTime: { value: 0 }, uFrontDesign: { value: 0 } },
    vertexShader: `varying vec2 vLocal;
      void main() {
        vLocal = vec2(position.x, 1. - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float uAlpha, uTime, uFrontDesign;
      uniform vec3 uTint;
      varying vec2 vLocal;
      float streak(float x, float center, float width) {
        float d = (x - center) / width;
        return exp(-d * d);
      }
      void main() {
        float drop = vLocal.y;
        float drift = sin(drop * 42. - uTime * .37) * .012 + sin(drop * 68. + vLocal.x * 18.) * .008;
        float x = vLocal.x + drift * smoothstep(.02, .24, drop);
        float w = .022 + .079 * drop;
        float rays = .82 * streak(x, -.073, w * .83) + .78 * streak(x, .052, w * .82)
          + .54 * streak(x, -.19, w * 1.36) + .49 * streak(x, .193, w * 1.36)
          + .34 * streak(x, -.34, w * .68) + .34 * streak(x, .33, w * .68);
        float overcast = .48 * exp(-mix(8.3, 6.8, uFrontDesign) * x * x / (1. + 1.4 * drop));
        float pool = .115 * exp(-18. * drop) * exp(-18. * x * x);
        float fall = smoothstep(0., .037, drop) * exp(-drop * mix(2.38, 1.78, uFrontDesign)) * (1. - smoothstep(.62, 1., drop));
        float alpha = pool + (mix(.35, .23, uFrontDesign) * rays + overcast * mix(.75, .99, uFrontDesign)) * fall;
        vec3 warm = mix(uTint, vec3(1., .91, .83), .41 * (1. - drop));
        gl_FragColor = vec4(warm, alpha * uAlpha);
      }`,
  }));
  mesh.renderOrder = 1;
  return mesh;
}

const sharedGeometry = giftGeometry();

export class GiftBox extends Group {
  constructor(preset, phone, placement, index) {
    super();
    this.layout = placement;
    this.restAngle = Math.atan2(placement.x, placement.z);
    this.restRadius = Math.hypot(placement.x, placement.z);
    this.phone = phone;
    this.phase = index * 2.4;
    this.satin = new Color();
    this.grounded = { value: 0 };
    this.contact = contactLight(this.grounded);
    this.longLight = reflectedGlow(this.grounded);
    this.reflection = new Group();
    this.reflection.position.set(placement.x, GROUND, placement.z);
    this.reflection.add(this.contact, this.longLight);
    const [width, height, depth] = placement.size;
    const reflectionWidth = Math.sqrt(width * depth);
    this.contact.scale.set(reflectionWidth, 1, .66 + .34 * placement.glow);
    this.longLight.scale.set(reflectionWidth, height, 1);

    this.glass = crystalGlass({
      ...preset, glass: { ...preset.glass, ior: 1.39, thickness: .11, dispersion: .006,
        envMapIntensity: .68, roughness: .16, clearcoat: .26, specularIntensity: .63 },
    }, { phone, phoneOpacity: .21, core: .128, coreStrength: .13, rim: '#f1baa9', rimStrength: .36 });
    this.lidGlass = crystalGlass({
      ...preset, glass: { ...preset.glass, transmission: .93, ior: 1.40, thickness: .078,
        roughness: .21, envMapIntensity: .52, dispersion: 0, clearcoat: .17, specularIntensity: .48 },
    }, { phone, phoneOpacity: .29, rim: '#f5c3b5', rimStrength: .40 });
    this.gold = new MeshPhysicalMaterial({
      ...preset.ribbon, color: '#cb8f7a', metalness: .55, roughness: .31,
      envMapIntensity: 1.0, clearcoat: .31, side: DoubleSide, vertexColors: true,
    });
    this.frame = new MeshBasicMaterial({ color: '#e5b9ac', transparent: true, opacity: .56, depthWrite: false });
    const { shell, lid, bands, frame } = sharedGeometry;
    this.shell = new Mesh(shell, this.glass);
    this.lid = new Mesh(lid, this.lidGlass);
    this.ribbon = new Mesh(bands, this.gold);
    this.edges = new Mesh(frame, this.frame);
    this.edges.renderOrder = 1;
    this.sparks = giftLights(preset.spark.color, placement.glow);
    this.lantern = innerLantern();
    this.add(this.shell, this.lid, this.ribbon, this.edges, this.lantern, this.sparks);
  }

  setPalette(rose, gold, tint) {
    this.gold.color.set(this.layout.ribbon[rose ? 0 : gold ? 1 : 2]);
    this.satin.copy(this.gold.color).convertLinearToSRGB();
    this.glass.color.set(rose ? '#f4ded8' : gold ? '#fff2db' : '#e5f1ff');
    this.lidGlass.color.set(rose ? '#eed2cd' : gold ? '#efd8b7' : '#c3dbf4');
    this.lidGlass.emissive.copy(this.lidGlass.color).multiplyScalar(.029);
    this.glass.userData.rimColor.set(rose ? '#f4c3b4' : gold ? '#ffefd0' : '#cfe6ff');
    this.lidGlass.userData.rimColor.copy(this.glass.userData.rimColor);
    this.frame.color.copy(this.glass.userData.rimColor);
    this.contact.material.uniforms.uTint.value.copy(tint).lerp(new Vector3(1, .80, .72), .53);
    this.contact.material.uniforms.uRibbon.value.set(this.satin.r, this.satin.g, this.satin.b).lerp(tint, .22);
    this.longLight.material.uniforms.uTint.value.copy(tint).lerp(new Vector3(1, .82, .72), .59);
    this.lantern.material.uniforms.uTint.value.copy(tint).lerp(new Vector3(1, .84, .72), .72);
  }

  update(time, carousel, flightTurn, tree, settled, eye, sceneScale) {
    const { x, z, yaw, lean, glow, rise, inner, size: [width, height, depth] } = this.layout;
    const open = smoothstep(1 - tree, .012, .988);
    const reveal = Math.max(settled, open);
    // Turn every gift by the same angle. Their angular gaps stay open all the way down.
    const angle = this.restAngle + open * flightTurn;
    const side = Math.sin(angle), front = Math.cos(angle);
    const { sin, cos, radiusX, radiusZ } = carousel;
    const screenX = side * cos - front * sin;
    const screenZ = front * cos + side * sin;
    // Smaller parcels take the inner, higher track so the two groups can pass in depth.
    const ellipseX = lerp(this.restRadius, radiusX * (inner ? .73 : .99), open);
    const ellipseZ = lerp(this.restRadius, radiusZ * (inner ? .62 : .78), open);
    const scale = reveal * lerp(1, this.phone ? .69 : .84, open);
    const riseBlend = inner ? open * lerp(1.29, 1, open) : open;
    const tilt = lean * (1 - open);
    const heading = yaw + open * (2 * Math.sin(flightTurn + this.phase));
    const lift = Math.abs(Math.sin(tilt)) * WIDTH / 2
      * (width * Math.abs(Math.sin(heading)) + depth * Math.abs(Math.cos(heading))) * scale;
    this.position.set(screenX * ellipseX * cos + screenZ * ellipseZ * sin,
      GROUND + lift + riseBlend * (rise + Math.sin(time * .81 + this.phase) * .11),
      screenZ * ellipseZ * cos - screenX * ellipseX * sin);
    this.rotation.set(tilt, heading, 0);
    this.scale.set(width * scale, height * scale, depth * scale);
    this.visible = reveal > .015;
    this.grounded.value = glow * settled * smoothstep(tree, .91, .998);
    this.reflection.visible = this.grounded.value > .01;
    this.sparks.material.uniforms.uAlpha.value = reveal * .82;
    this.lantern.material.uniforms.uAlpha.value = reveal * (.37 + .63 * glow);
    if (this.visible) this.worldToLocal(this.lantern.material.uniforms.uEye.value.copy(eye));
    this.sparks.material.uniforms.uTime.value = time;
    this.contact.material.uniforms.uTime.value = time;
    this.longLight.material.uniforms.uTime.value = time;
    this.reflection.rotation.y = Math.atan2(eye.x - x * sceneScale, eye.z - z * sceneScale);
  }
}
