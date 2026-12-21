import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferGeometry,
  InstancedInterleavedBuffer, InterleavedBuffer, InterleavedBufferAttribute,
  Mesh, PlaneGeometry, Points, ShaderMaterial,
} from 'three';
import { GROUND } from './fir.js';
import { treeFlight } from './tree-flight.js';

import FirWorker from './fir-worker.js?worker&inline';
import { buildFirData } from './fir-geometry.js';

export { canopySurfacePoint, canopyPhaseOffset, canopyTiers } from './fir-geometry.js';

function attributes(geometry, data, names, instanced = false) {
  const stride = names.reduce((size, [, width]) => size + width, 0);
  const buffer = instanced ? new InstancedInterleavedBuffer(data, stride) : new InterleavedBuffer(data, stride);
  let offset = 0;
  for (const [name, width] of names) {
    geometry.setAttribute(name, new InterleavedBufferAttribute(buffer, width, offset));
    offset += width;
  }
  return geometry;
}

function firMeshes({ bark, needles, sparks, frost }, uniforms) {
  const shell = attributes(new BufferGeometry(), bark, [['position', 3], ['normal', 3], ['style', 2], ['piece', 4]]);
  // Each needle shares a four-vertex blade and carries its own shape, pigment and launch seed.
  const blade = attributes(new InstancedBufferGeometry(), needles, [['root', 3], ['aim', 3], ['edge', 3], ['needleStyle', 3]], true);
  blade.setAttribute('position', new Float32BufferAttribute([0, 0, 0, .28, -1, 0, .28, 1, 0, 1, 0, 0], 3));
  blade.setIndex([0, 1, 2, 1, 3, 2]);
  blade.instanceCount = needles.length / 12;
  const grain = [['position', 3], ['style', 2], ['piece', 1]];
  return [
    surfaces(shell, uniforms, true), surfaces(blade, uniforms, false),
    frostPoints(attributes(new BufferGeometry(), sparks, grain), uniforms, true),
    frostPoints(attributes(new BufferGeometry(), frost, grain), uniforms, false),
    contactShadow(uniforms),
  ];
}

const visibleHeight = `
  float reveal(float height) {
    return uCover * smoothstep(-.05, .17, uBuild - (height + 3.43) / 6.64);
  }
`;

function surfaces(attributes, uniforms, bark) {
  const mesh = new Mesh(attributes, new ShaderMaterial({
    side: DoubleSide, uniforms,
    vertexShader: `
      ${bark ? 'attribute vec2 style; attribute vec4 piece;' : `
        attribute vec3 root, aim, edge, needleStyle;
        varying float vBlade;
      `}
      varying vec3 vNormal;
      varying vec3 vPosition;
      varying float vShade, vSnow, vNear;
      ${treeFlight}
      void main() {
        ${bark ? `
          vec3 home = position;
          vec3 n = normal;
          vec4 fragment = piece;
          vec2 pigment = style;
        ` : `
          vec3 home = root + aim * position.x + edge * position.y;
          vec3 n = normalize(cross(aim, edge));
          vec4 fragment = vec4(root + .28 * aim, needleStyle.z);
          vec2 pigment = needleStyle.xy;
          vBlade = position.x;
        `}
        vec3 p = home;
        float spread = uWeights.y + uWeights.z;
        if (spread > .0001) {
          float angle = spread * (fragment.w - .5) * 9.;
          mat2 tumble = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
          vec3 offset = home - fragment.xyz;
          offset.xy = tumble * offset.xy;
          n.xy = tumble * n.xy;
          // Pieces keep their full size while they leave, then break into sparks.
          float size = 1. - smoothstep(.22, .74, spread);
          p = flyFromTree(fragment.xyz, fragment.w, 1.) + offset * size;
        }
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        vPosition = home;
        vNormal = n;
        vShade = pigment.x;
        vSnow = pigment.y;
        vNear = eye.z - modelViewMatrix[3].z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float uCover, uBuild;
      uniform vec3 uLow, uHigh;
      varying vec3 vNormal, vPosition;
      varying float vShade, vSnow, vNear;
      ${bark ? '' : 'varying float vBlade;'}
      ${visibleHeight}
      void main() {
        float visibility = reveal(vPosition.y);
        if (visibility < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > visibility) discard;
        vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
        float key = max(0., dot(n, normalize(vec3(-.44, .81, .38))));
        float near = smoothstep(-.95, 1.17, vNear);
        ${bark ? `
          float rill = .84 + .16 * sin(atan(vPosition.z, vPosition.x) * 26. + vPosition.y * 6.);
          float grain = rill * (.92 + .08 * sin(vPosition.y * 62. + vPosition.x * 93.));
          float water = .56 + .44 * smoothstep(-3.43, -3.17, vPosition.y);
          vec3 color = mix(vec3(.126, .068, .092), vec3(.28, .139, .173), key * .52 + vShade * .26);
          color = mix(color, uLow * vec3(.69, .57, .63), .49 * smoothstep(.22, .62, length(vPosition.xz)));
          gl_FragColor = vec4(color * grain * water, 1.);
        ` : `
          float tip = step(.28, vBlade);
          float snow = vSnow * mix(.59, 1., tip);
          float shade = vShade * mix(.79, 1., tip);
          vec3 tone = mix(uLow * vec3(.49, .34, .44), uHigh, clamp(snow * .78 + key * .20, 0., 1.));
          tone += vec3(1., .85, .81) * (.34 * snow * snow + .13 * key * snow);
          float lower = 1. - smoothstep(.75, 1.65, vPosition.y);
          float exposed = smoothstep(.23, .80, .55 * shade + .32 * key + .13 * near);
          // The same sprig carries frosted tips above its shaded base and underside.
          vec3 shadow = mix(vec3(.72, .47, .61), vec3(1.06, 1., 1.), exposed);
          float span = mix(2.20, .23, smoothstep(-2.25, 3.04, vPosition.y));
          float inside = 1. - smoothstep(span * .15, span * .61, length(vPosition.xz));
          vec3 occlusion = mix(vec3(1.), vec3(.86, .71, .81), inside * (1. - .58 * exposed));
          gl_FragColor = vec4(tone * mix(vec3(1.), shadow, lower) * occlusion * (.53 + .43 * near), 1.);
        `}
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

function frostPoints(attributes, uniforms, sparks) {
  return new Points(attributes, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec2 style;
      attribute float piece;
      uniform float uCover, uBuild, uDpr;
      varying float vShade, vShow, vSpark, vMote, vOpen, vAngle;
      ${treeFlight}
      ${visibleHeight}
      void main() {
        float cloud = uWeights.z;
        float heart = uWeights.y;
        vec4 home = modelViewMatrix * vec4(position, 1.);
        vec4 eye = modelViewMatrix * vec4(flyFromTree(position, piece, 1.), 1.);
        float near = smoothstep(-1.54, 1.1, home.z - modelViewMatrix[3].z);
        vShade = style.x * (.54 + .46 * near);
        vSpark = ${sparks ? 'smoothstep(.996, .9996, piece)' : '0.'};
        vOpen = smoothstep(.015, .48, cloud);
        vec2 streak = eye.xy - home.xy;
        vAngle = atan(streak.y, streak.x + .0001);
        float twinkle = .72 + .28 * sin(uFlightTime * (2.1 + style.y * 3.) + piece * 163.);
        float pop = 4. * cloud * (1. - cloud);
        float size = .68 + 1.05 * pow(style.y, 2.2);
        ${sparks ? `
          float mote = smoothstep(.972, .993, piece);
          vMote = mote;
          // Every launched spark reads as a bold grain; a fifth become star flares.
          size += (cloud + heart * .6) * (1.7 + 2.2 * style.y + 6.2 * mote + vSpark * (6.5 + 4.1 * twinkle));
          size += pop * (vSpark * 7.4 + 2.6 * mote + .9);
          vShow = reveal(position.y) * mix(1., .70 + .18 * style.x + .22 * twinkle, vOpen);
        ` : `
          vMote = 0.;
          size += pop * .21 * style.y;
          vShow = reveal(position.y) * (1. - smoothstep(.035 + .10 * piece, .32 + .20 * piece, cloud + heart));
        `}
        gl_Position = projectionMatrix * eye;
        float perspective = mix(clamp(14.5 / -eye.z, .58, 1.22), clamp(15. / -eye.z, .49, 1.83), vOpen);
        gl_PointSize = max(1., uDpr * size * perspective);
      }`,
    fragmentShader: `
      uniform vec3 uLow, uHigh;
      varying float vShade, vShow, vSpark, vMote, vOpen, vAngle;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        float d = dot(p, p);
        vec3 tint = mix(uLow * .90, mix(uHigh, vec3(1., .91, .89), .68), clamp((vShade - .08) * 1.94, 0., 1.));
        tint = mix(tint, vec3(1., .93, .90), .34 * smoothstep(.50, .92, vShade));
        float grain = exp(-3.4 * d) * (1. - smoothstep(.38, .90, d));
        float c = cos(vAngle), s = sin(vAngle);
        vec2 q = abs(mat2(c, -s, s, c) * p);
        float rays = max(exp(-28. * q.y - 4.8 * q.x), .48 * exp(-37. * q.x - 6. * q.y));
        float star = (exp(-24. * d) + .95 * rays + .06 * exp(-6.3 * d)) * (1. - smoothstep(.43, 1., d));
        float spark = vOpen * max(vSpark, .75 * vMote);
        tint = mix(tint, mix(uHigh, vec3(1., .91, .77), .64), spark * .50);
        float alpha = vShow * mix(.22 + .78 * smoothstep(.12, .75, vShade), 1., vOpen * .65) * mix(grain, star * 2.8, spark);
        gl_FragColor = vec4(tint, alpha);
      }`,
  }));
}

function contactShadow(uniforms) {
  const plane = new PlaneGeometry(1.45, 1.30).rotateX(-Math.PI / 2).translate(0, GROUND + .003, 0);
  return new Mesh(plane, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 vFloor;
      void main() {
        vFloor = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vFloor;
      uniform float uCover, uBuild;
      uniform vec3 uWeights;
      ${visibleHeight}
      void main() {
        float spread = dot(vFloor, vFloor);
        gl_FragColor = vec4(.065, .037, .055, reveal(-3.43) * .79 * smoothstep(.73, 1., uWeights.x)
          * exp(-spread * 5.) * (1. - smoothstep(.52, 1., spread)));
      }`,
  }));
}

export class FirCanopy extends Group {
  constructor(phone, field, flight, immediate = false, prepare) {
    super();
    this.uniforms = {
      uCover: { value: 1 }, uBuild: field.uBuild, uDpr: field.uDpr,
      uLow: field.uLow, uHigh: field.uHigh,
      ...flight,
    };
    const show = (meshes) => {
      this.add(...meshes);
      this.update(this.uniforms.uCover.value, flight.uWeights.value.y + flight.uWeights.value.z);
    };
    const attach = (data) => {
      const meshes = firMeshes(data, this.uniforms);
      // A still has exactly one draw. Even an already resolved prepare() defers show to a microtask.
      if (immediate || !prepare) return show(meshes);
      // Link the canopy shaders off the main thread before the first frame draws them.
      const staging = new Group().add(...meshes);
      void prepare(staging).finally(() => show(meshes));
    };
    if (immediate) {
      attach(buildFirData(phone));
      return;
    }
    try {
      const worker = new FirWorker();
      worker.onmessage = ({ data }) => {
        worker.terminate();
        attach(data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        worker.terminate();
        attach(buildFirData(phone));
      };
      worker.postMessage(phone);
    } catch {
      attach(buildFirData(phone));
    }
  }

  update(cover, spread) {
    this.visible = cover > .001;
    this.uniforms.uCover.value = cover;
    if (!this.children.length) return;
    this.children[0].visible = this.children[1].visible = spread < .74;
    this.children[3].visible = spread < .52;
    this.children[4].visible = spread < .27;
  }
}
