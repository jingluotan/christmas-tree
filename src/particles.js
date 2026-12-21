import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';

const TAU = Math.PI * 2;

export function randomSource(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function heartPoint(angle) {
  const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle)
    - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
  return [16 * Math.sin(angle) ** 3 / 5.6, y / 5.55 + 0.46];
}

const heartSamples = Array.from({ length: 257 }, (_, index) => heartPoint(index / 256 * TAU));
const heartDistances = [0];
for (let index = 1; index < heartSamples.length; index++) {
  const [x, y] = heartSamples[index];
  const [previousX, previousY] = heartSamples[index - 1];
  heartDistances.push(heartDistances[index - 1] + Math.hypot(x - previousX, y - previousY));
}

export function heartOutline(fraction) {
  const distance = fraction * heartDistances[256];
  let left = 0;
  let right = 256;
  while (right - left > 1) {
    const middle = (left + right) >>> 1;
    if (heartDistances[middle] < distance) left = middle;
    else right = middle;
  }
  const blend = (distance - heartDistances[left]) / (heartDistances[right] - heartDistances[left]);
  return heartSamples[left].map((value, axis) => value + (heartSamples[right][axis] - value) * blend);
}

export function atmosphere() {
  const random = randomSource(2736);
  const count = 520;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([(random() - 0.5) * 19, (random() - 0.5) * 14, random() * 16 - 10], i * 3);
    sizes[i] = random() ** 4;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
  const material = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uSnow: { value: 1 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute float aSize;
      uniform float uTime, uDpr, uSnow;
      varying float vLight;
      void main() {
        vec3 p = position;
        p.x += uSnow * sin(uTime * .32 + p.y) * .42;
        p.y = mix(p.y, mod(p.y + 7. - uTime * (.22 + aSize * .36), 14.) - 7., uSnow);
        vec4 view = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = (1.25 + aSize * (1.7 + 3.3 * uSnow))
          * clamp(15. / -view.z, .55, 1.5) * uDpr;
        vLight = (.19 + aSize * .43) * (.76 + .24 * sin(aSize * 177. + uTime));
      }
    `,
    fragmentShader: `
      uniform float uSnow;
      varying float vLight;
      void main() {
        vec2 uv = gl_PointCoord - .5;
        float r = dot(uv, uv) * 4.;
        float alpha = exp(-r * 3.2) * (1. - smoothstep(.55, 1., r));
        gl_FragColor = vec4(mix(vec3(1., .79, .57), vec3(.72, .85, .99), uSnow),
          alpha * vLight);
      }
    `,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
