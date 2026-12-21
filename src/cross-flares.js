import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial, Vector3,
} from 'three';
import { treeFlight } from './tree-flight.js';

// style holds an independent pulse phase, apparent size, and pulse rate for every star.
export function crossFlares(style, colors, positions = new Float32Array(style.length), flight) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('style', new BufferAttribute(style, 3));
  geometry.setAttribute('hue', new BufferAttribute(colors, 3));
  geometry.setAttribute('visibility', new BufferAttribute(new Float32Array(style.length / 3).fill(1), 1)
    .setUsage(DynamicDrawUsage));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uDpr: { value: 1 }, uAlpha: { value: 1 },
      uSpin: { value: 0 }, uTint: { value: new Vector3(1, 1, 1) }, uFloor: { value: .18 }, uSize: { value: 1 },
      ...flight,
    },
    vertexShader: `
      attribute vec3 style, hue;
      attribute float visibility;
      uniform float uTime, uDpr, uAlpha, uSpin, uFloor, uSize;
      varying float vLight;
      varying vec3 vHue;
      ${flight ? treeFlight : ''}
      void main() {
        float c = cos(uSpin), s = sin(uSpin);
        vec3 p = position;
        p.xz = mat2(c, s, -s, c) * p.xz;
        ${flight ? 'p = flyFromTree(p, fract(style.x * .381966), 1.);' : ''}
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        float wave = .5 + .5 * sin(uTime * style.z + style.x);
        float pulse = pow(wave, 3.4);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = uDpr * uSize * style.y * (.58 + .44 * pulse) * clamp(15.5 / -eye.z, .57, 1.42);
        vLight = (uFloor + (1. - uFloor) * pulse) * visibility * uAlpha;
        vHue = hue;
      }`,
    fragmentShader: `
      varying float vLight;
      varying vec3 vHue;
      uniform vec3 uTint;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = length(p);
        // Crisp four-point diamond starburst: sharp slender beams, bright pinpoint core, subtle halo.
        float beam = exp(-abs(p.x) * 26. - abs(p.y) * 3.1) + exp(-abs(p.y) * 26. - abs(p.x) * 3.1);
        float diagonal = exp(-abs(p.x + p.y) * 32. - abs(p.x - p.y) * 9.5) + exp(-abs(p.x - p.y) * 32. - abs(p.x + p.y) * 9.5);
        float halo = exp(-r * r * 24.) * .16;
        float core = exp(-r * r * 74.) * 1.38;
        vec3 color = mix(vHue * uTint, vec3(1., .98, .96), min(1., core * 1.12));
        gl_FragColor = vec4(color * 1.52, (core + halo + beam * 1.12 + diagonal * .22) * vLight * (1. - smoothstep(.76, 1., r)));
      }`,
  });
  const flares = new Points(geometry, material);
  flares.frustumCulled = false;
  flares.renderOrder = 2;
  return flares;
}
