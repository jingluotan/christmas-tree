import {
  Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Group, IcosahedronGeometry,
  InstancedMesh, LatheGeometry, MathUtils, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Path,
  Shape, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crossFlares } from './cross-flares.js';
import { canopySurfacePoint } from './fir-canopy.js';
import { crystalGlass } from './gift-materials.js';

const TAU = Math.PI * 2;
const { lerp, smoothstep } = MathUtils;
const drop = .288;
const glows = [[1, .837, .59], [1, .63, .77], [.65, .88, 1]];
// Tier, limb, and ornament kind. Leave the waterline and the crown clear.
const mainBranches = [
  [3, 1, 3], [3, 4, 0], [4, 2, 1], [4, 6, 3], [5, 0, 2], [5, 4, 3],
  [6, 2, 0], [6, 6, 1], [7, 1, 3], [7, 5, 2], [8, 3, 1], [8, 6, 3],
  [9, 1, 2], [9, 5, 0], [10, 3, 3], [11, 1, 1], [11, 5, 3],
  [12, 3, 2], [13, 0, 3], [14, 4, 0], [15, 2, 3], [16, 4, 1],
];
// Smaller pieces fill the gaps between the original hanging positions.
const accentBranches = [
  [3, 0, 2], [4, 4, 0], [5, 1, 1], [5, 3, 2], [6, 1, 0], [7, 7, 2],
  [8, 4, 3], [9, 0, 0], [10, 2, 2], [10, 6, 1], [11, 4, 0], [12, 6, 2],
  [12, 2, 0], [13, 1, 1], [14, 2, 2], [15, 0, 0], [17, 0, 0],
];
const branches = [...mainBranches, ...accentBranches].map(([tier, limb, kind], index) => {
  const point = canopySurfacePoint(tier, limb, .985, 0);
  const accent = index >= mainBranches.length;
  const size = (.96 - tier * .012 + .045 * (index % 3)) * (accent ? .72 : 1);
  const flightSize = .58 + .055 * (index % 4);
  return { point, size, flightSize, kind, color: index % 3, yaw: -Math.atan2(point.z, point.x) + .42 };
});

function starPath(contour, scale, reverse) {
  for (let i = 0; i < 10; i++) {
    const r = (i % 2 ? .056 : .113) * scale;
    const a = i * TAU / 10 * (reverse ? -1 : 1) + Math.PI / 2;
    if (i === 0) contour.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else contour.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  contour.closePath();
  return contour;
}

function star(bezel = false) {
  const contour = starPath(new Shape(), bezel ? 1.12 : .92);
  if (bezel) contour.holes.push(starPath(new Path(), .86, true));
  return new ExtrudeGeometry(contour, {
    depth: bezel ? .052 : .051, bevelEnabled: true, bevelThickness: .009,
    bevelSize: bezel ? .004 : .009, bevelSegments: 1, steps: 1,
  }).translate(0, 0, -.025);
}

function bell() {
  const profile = [
    [0, .104], [.030, .106], [.041, .083], [.055, .064], [.065, .016], [.075, -.035],
    [.097, -.069], [.098, -.081], [.084, -.088], [.056, -.046], [.045, .029], [0, .075],
  ];
  return new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 20);
}

function hanger(kind) {
  const cap = new CylinderGeometry(.024, .028, .027, 9).translate(0, .106, 0);
  const cord = new CylinderGeometry(.0038, .0038, drop - .113, 5).translate(0, (drop + .113) / 2, 0);
  const loop = new TorusGeometry(.020, .0036, 5, 12).translate(0, .136, 0);
  const metal = [cap, cord, loop];
  if (kind === 2) metal.push(star(true));
  if (kind === 3) metal.push(new TorusGeometry(.094, .0075, 5, 24).rotateX(Math.PI / 2).translate(0, -.078, 0),
    new SphereGeometry(.023, 10, 7).translate(0, -.093, 0));
  const pieces = metal.map((g) => g.index ? g.toNonIndexed() : g);
  const geometry = mergeGeometries(pieces);
  for (const g of new Set([...metal, ...pieces])) g.dispose();
  return geometry;
}

export class BranchOrnaments extends Group {
  constructor(preset, phone = false) {
    super();
    this.pose = new Object3D();
    this.anchors = new Float32Array(branches.length * 3);
    this.scatterGlintSize = phone ? 2.85 : 2.65;
    this.flares = crossFlares(
      Float32Array.from(branches.flatMap(({ size }, i) => [i * 1.873, 18 * size + 6, .9 + (i % 9) * .17])),
      Float32Array.from(branches.flatMap(({ color }) => glows[color])),
    );
    const silver = new MeshStandardMaterial({
      color: preset.ornament.silver, metalness: 1, roughness: .09, envMapIntensity: 1.26,
    });
    const crystal = crystalGlass({
      ...preset, glass: { ...preset.glass, thickness: .13, envMapIntensity: 1.5 },
    }, { phone });
    const gold = new MeshStandardMaterial({
      ...preset.ribbon, color: preset.ornament.rim, side: DoubleSide,
    });
    const bodies = [new IcosahedronGeometry(.106, 1), new SphereGeometry(.098, 18, 14), star(), bell()];
    this.batches = bodies.map((body, kind) => {
      const indices = branches.flatMap((item, i) => item.kind === kind ? [i] : []);
      const mesh = new InstancedMesh(body, [crystal, silver, crystal, gold][kind], indices.length);
      const trim = new InstancedMesh(hanger(kind), gold, indices.length);
      mesh.frustumCulled = false;
      trim.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      trim.instanceMatrix.setUsage(DynamicDrawUsage);
      if (mesh.material === crystal) indices.forEach((i, slot) => mesh.setColorAt(slot, new Color(preset.ornament.crystal[branches[i].color])));
      this.add(mesh, trim);
      return { indices, mesh, trim };
    });
    this.add(this.flares);
  }

  update(time, carousel, weights, build, canopy) {
    const scatter = weights.z;
    const presence = 1 - smoothstep(weights.y, .04, .66);
    this.visible = (canopy + scatter) * presence > .001;
    if (!this.visible) return;
    const glints = this.flares.material.uniforms;
    glints.uTime.value = time;
    glints.uAlpha.value = lerp(.24, .94, scatter);
    glints.uFloor.value = lerp(.18, .42, scatter);
    glints.uSize.value = lerp(1, this.scatterGlintSize, scatter);
    const positions = this.flares.geometry.attributes.position;
    const opacity = this.flares.geometry.attributes.visibility;
    const { spin, sin, cos, radiusX, radiusZ } = carousel;
    for (const { indices, mesh, trim } of this.batches) {
      indices.forEach((index, slot) => {
        const { point, size, flightSize, yaw } = branches[index];
        const flight = spin + index * TAU / branches.length + .75;
        const lane = index % 2 ? .88 : 1.02;
        const x = Math.sin(flight) * radiusX * lane;
        const z = Math.cos(flight) * radiusZ * lane;
        const drift = .36 + Math.sin(index * 2.4) * 1.25 + Math.sin(time * .76 + index) * .12;
        const swing = Math.sin(time * (1.17 + (index % 5) * .11) + index * 1.873) * lerp(.095, .38, scatter);
        const branchReveal = smoothstep(build - (point.y + 3.43) / 6.64, -.05, .17);
        const reveal = lerp(branchReveal, 1, scatter) * presence;
        const scale = lerp(size, flightSize, scatter) * reveal;
        // The glass body, cap and cord take the same short outward arc before reaching the orbit.
        const arc = scatter * (1 - scatter) * (1 - scatter);
        const recoil = arc * (2.6 + index % 5 * .55) + weights.y * presence * 1.5;
        const launch = recoil / Math.max(.35, Math.hypot(point.x, point.z));
        this.pose.position.set(
          lerp(point.x, x * cos + z * sin, scatter) + point.x * launch,
          lerp(point.y, drift, scatter) + arc * (1.3 + point.y * .66),
          lerp(point.z, z * cos - x * sin, scatter) + point.z * launch,
        );
        this.pose.position.toArray(this.anchors, index * 3);
        this.pose.rotation.set(0, yaw + scatter * Math.sin(time * .62 + index) * 1.2, swing, 'YXZ');
        this.pose.translateY(-drop * scale);
        this.pose.scale.setScalar(scale);
        this.pose.updateMatrix();
        mesh.setMatrixAt(slot, this.pose.matrix);
        trim.setMatrixAt(slot, this.pose.matrix);
        // Shift the bright core onto the cap as the ornament enters the open orbit.
        positions.setXYZ(index, this.pose.position.x + sin * .125 * scale,
          this.pose.position.y + lerp(.013, .13 * scale, scatter), this.pose.position.z + cos * .125 * scale);
        opacity.setX(index, reveal * lerp(1, .59 + .41 * (1 + Math.cos(flight)) / 2, scatter));
      });
      mesh.instanceMatrix.needsUpdate = trim.instanceMatrix.needsUpdate = true;
    }
    positions.needsUpdate = opacity.needsUpdate = true;
  }
}
