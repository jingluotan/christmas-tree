import {
  BackSide, BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Points,
  Scene, ShaderMaterial, SphereGeometry,
} from 'three';

// A night-studio sky for the small metal and glass objects: a warm horizon glow from the tree lights,
// a few soft boxes for the long highlights, and a field of tiny lamps that read as glints in chrome and crystal.
export function showEnvironment(renderer, phone = false) {
  const studio = new Scene();
  const sky = new Mesh(new SphereGeometry(20, 32, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 zenith = vec3(.085, .095, .16);
        vec3 horizon = vec3(.46, .36, .30);
        vec3 floorGlow = vec3(.30, .20, .16);
        vec3 c = mix(horizon, zenith, smoothstep(.02, .62, y));
        c = mix(c, floorGlow, smoothstep(.0, -.35, y));
        c += vec3(.95, .70, .42) * exp(-pow(y * 7.5, 2.)) * .55;
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  studio.add(sky);
  const cards = [
    [[-4, 7, 3], [6, 2.4], [7.2, 6.4, 5.2]],
    [[6, 2.5, 2], [.8, 7.5], [3.6, 4.4, 5.6]],
    [[1, 6, -5], [7, 1.6], [5.6, 5.0, 4.4]],
    [[-6, .5, -3], [.7, 6], [3.2, 2.5, 1.6]],
  ];
  for (const [position, size, rgb] of cards) {
    const card = new Mesh(new PlaneGeometry(...size), new MeshBasicMaterial({ color: new Color(...rgb), side: 2 }));
    card.position.fromArray(position);
    card.lookAt(0, 0, 0);
    studio.add(card);
  }
  // Tiny lamps: each lands as a pin-point highlight on every curved facet.
  const count = phone ? 140 : 260;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let state = 4127;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const y = random() * 1.4 - .45;
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y) * 9;
    positions.set([Math.cos(a) * r, y * 9, Math.sin(a) * r], i * 3);
    const warm = random() < .7;
    const level = 3 + random() * 9;
    colors.set(warm ? [level, level * .82, level * .55] : [level * .6, level * .82, level], i * 3);
  }
  const lampGeometry = new BufferGeometry();
  lampGeometry.setAttribute('position', new BufferAttribute(positions, 3));
  lampGeometry.setAttribute('color', new BufferAttribute(colors, 3));
  const lamps = new Points(lampGeometry, new ShaderMaterial({
    vertexShader: `attribute vec3 color; varying vec3 vColor;
      void main() { vColor = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 3.; }`,
    fragmentShader: `varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.); }`,
  }));
  studio.add(lamps);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(studio, 0, .1, 30, { size: phone ? 128 : 256 });
  generator.dispose();
  studio.traverse((node) => {
    node.geometry?.dispose();
    node.material?.dispose();
  });
  return target;
}
