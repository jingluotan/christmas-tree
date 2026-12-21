import {
  Group, MathUtils, PerspectiveCamera, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { BranchOrnaments } from './branch-ornaments.js';
import { FirCanopy } from './fir-canopy.js';
import { CAPACITY, LightField } from './light-field.js';
import { giftForeground, giftPlacements, giftRadius, GiftBox } from './gift-boxes.js';
import { defaultGiftMaterials, giftMaterialPresets } from './gift-materials.js';
import { GROUND } from './fir.js';
import { clampScale } from './gestures.js';
import { showEnvironment } from './show-environment.js';
import { atmosphere, heartOutline } from './particles.js';
import { checkPosterBlob } from './poster-tree.js';
import { figure, luminousFigure } from './topper.js';

const WHITE = new Vector3(1, 1, 1);
const CHAMPAGNE = new Vector3(1, .82, .77);
import {
  GALAXY_MAX, RING_COUNT, SNOW_MAX, SpiralTrack, boughFlares, boughStreams, canopyMotifs, cometTrails, distantFirework, fireflies, groundRipples,
  galaxyStream, floorMirror, innerGlow, lightRibbons, lightStreaks,
  sparkleBurst, starFlare, swirlSnow,
} from './tree-fx.js';

export const CREDIT_MS = 2300;
export const CLIMB_MS = 3850;
export const BUILD_MS = CREDIT_MS + CLIMB_MS + 450;
const states = { tree: [1, 0, 0], heart: [0, 1, 0], cloud: [0, 0, 1] };
// The nearest yaw that faces the front, even after several full turns.
export const frontYaw = (yaw) => Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
const defaultDistance = 16.62;
const halfFov = Math.tan(Math.PI * 35 / 360);
const HIDDEN_LAYER = .002;
const PHONE_FILL = 1.57;
const LOW_POWER_DPR = .8;
const { clamp, damp, euclideanModulo, lerp, smoothstep } = MathUtils;

export class GiftScene {
  constructor(stage, canvas, settings = {}) {
    this.stage = stage;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.settings = settings;
    this.phone = Boolean(settings.phone);
    const materials = giftMaterialPresets[settings.materialPreset] ?? giftMaterialPresets[defaultGiftMaterials];
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.transmissionResolutionScale = this.phone ? .50 : .78;
    this.renderer.setClearColor(0, 0);
    this.world = new Scene();
    this.environment = showEnvironment(this.renderer, this.phone);
    this.world.environment = this.environment.texture;
    this.camera = new PerspectiveCamera(35, 1, .1, 75);
    this.field = new LightField(this.renderer);
    this.weights = this.field.uniforms.uWeights.value;
    this.flight = {
      uWeights: this.field.uniforms.uWeights,
      uFlightTime: this.field.uniforms.uTime,
      uFlightWidth: { value: 1 }, uFlightScale: { value: 1 },
    };
    this.fir = new FirCanopy(this.phone, this.field.uniforms, this.flight, settings.still,
      (group) => this.prepare(group));
    this.targetWeights = new Vector3(1, 0, 0);
    this.low = this.field.uniforms.uLow.value.clone();
    this.high = this.field.uniforms.uHigh.value.clone();
    this.display = new Group();
    this.world.add(this.display);
    this.air = atmosphere();
    this.world.add(this.air);
    this.wakes = cometTrails();
    this.stars = Array.from({ length: 5 }, () => luminousFigure('star', 350));
    this.topper = luminousFigure('heart', undefined, this.flight);
    this.swirl = swirlSnow();
    this.streaks = lightStreaks(this.flight);
    this.burst = sparkleBurst();
    this.galaxy = galaxyStream();
    this.ribbons = lightRibbons();
    this.ribbons.material.depthTest = true;
    this.track = new SpiralTrack(this.phone, this.flight);
    this.ornaments = new BranchOrnaments(materials, this.phone);
    this.boughs = boughFlares(this.flight);
    this.motifs = canopyMotifs(this.flight, this.phone);
    this.streams = boughStreams();
    this.rings = groundRipples();
    this.firework = distantFirework();
    this.flies = fireflies();
    this.glow = innerGlow();
    this.mirror = floorMirror();
    this.flare = starFlare();
    this.gifts = giftPlacements.map((placement, index) => new GiftBox(materials, this.phone, placement, index));
    this.fx = [this.swirl, this.streaks, this.burst, this.galaxy, this.ribbons, this.track, this.flies, this.rings, this.wakes,
      this.firework, this.boughs, this.motifs, this.streams, this.ornaments.flares, ...this.gifts.map((gift) => gift.sparks)];
    this.display.add(this.mirror, this.rings, this.firework, this.glow, this.swirl, this.galaxy, this.fir,
      this.field.boughCores, this.field.points, this.ribbons, this.track, this.streams, this.motifs, this.boughs, this.ornaments,
      ...this.gifts.flatMap((gift) => [gift, gift.reflection]), this.streaks, this.wakes,
      ...this.stars, this.topper, this.flies, this.burst, this.flare);
    this.state = 'tree';
    this.snow = 0;
    this.pointer = this.turn = 0;
    this.spin = this.spinVelocity = 0;
    this.giftTurn = 0;
    this.orbit = new Vector2();
    this.orbitGoal = new Vector2();
    this.cameraDistance = defaultDistance;
    this.gestureScale = this.scaleTarget = this.zoom = 1;
    // Phones start lighter and cap the budget; desktop starts lush right away while still adapting.
    this.count = settings.fixedCount || (this.phone ? 24_000 : 140_000);
    this.dprScale = settings.dprScale || 1;
    this.bloomScale = settings.bloomScale || .38;
    this.intervals = [];
    this.orbs = [];
    this.carousel = { spin: 0, sin: 0, cos: 1, radiusX: 4.65, radiusZ: 5.35 };
    this.photoPosition = new Vector3();
    this.dock = stage.querySelector?.('.gift-dock');
    this.started = this.previous = performance.now();
    this.resize();
    if (settings.still) return;
    const stageObserver = new ResizeObserver(() => this.resize());
    stageObserver.observe(stage);
    if (this.dock) new ResizeObserver(() => {
      this.dockTop = this.dock.offsetTop;
    }).observe(this.dock);
    document.addEventListener('visibilitychange', () => {
      this.previous = performance.now();
      this.intervals.length = 0;
    });
    // Link every shader before the first frame. Linking lazily on first use blocked the main
    // thread for over a second at startup.
    void this.prepare(this.world, [this.field.simulation, this.field.glowScene, this.field.spread, this.field.composite])
      .finally(() => {
        this.previous = performance.now();
        this.renderer.setAnimationLoop((now) => this.frame(now));
      });
  }

  // Compiles shaders with KHR_parallel_shader_compile, including objects that are hidden
  // until a transition, so the first burst or regather never waits on a shader link.
  async prepare(root, extra = []) {
    if (this.settings.still) return;
    try {
      const jobs = [root, ...extra.filter(Boolean)].map((scene) => {
        const hidden = [];
        scene.traverse((object) => {
          if (!object.visible) {
            hidden.push(object);
            object.visible = true;
          }
        });
        // compileAsync gathers its programs synchronously, so visibility can be restored at once.
        const job = this.renderer.compileAsync(scene, this.camera, scene === root || !scene.isScene ? this.world : scene);
        for (const object of hidden) object.visible = false;
        return job;
      });
      await Promise.all(jobs);
    } catch (error) {
      console.warn('Shader warm-up skipped.', error);
    }
  }

  setTopper(kind, custom) {
    this.topper.geometry.dispose();
    this.topper.geometry = figure(kind, custom);
    this.topper.material.uniforms.bold.value = kind === 'heart' || kind === 'snowflake' ? 1 : 0;
    this.topperKind = kind;
  }

  setColors(colors, immediate = false) {
    for (const [index, target] of [this.low, this.high].entries()) {
      const value = Number.parseInt(colors[index].slice(1), 16);
      target.set((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
    }
    const rose = this.low.x > this.low.y * 1.35 && this.low.z > this.low.y;
    const gold = this.low.x > this.low.z * 1.3 && this.low.y > this.low.z;
    for (const gift of this.gifts) gift.setPalette(rose, gold, this.high);
    if (immediate) {
      this.field.uniforms.uLow.value.copy(this.low);
      this.field.uniforms.uHigh.value.copy(this.high);
    }
  }

  setState(state) {
    // The cloud particles respond to the burst while the water keeps its running phase.
    if (state === 'cloud' && this.state !== 'cloud') this.waveAt = (performance.now() - this.started) / 1000;
    this.state = state;
    this.targetWeights.fromArray(states[state]);
    // The heart is drawn in the front plane: turn the view to face it, level, by the shortest way.
    if (state === 'heart') this.faceFront();
  }

  faceFront() {
    this.orbitGoal.x = frontYaw(this.orbit.x);
    this.orbitGoal.y = 0;
  }

  setBackground(key) { this.snow = Number(key === 'snow'); }

  setFrontDesign(active) {
    if (Boolean(this.frontDesign) === active) return;
    this.frontDesign = active;
    for (const uniforms of [this.field.uniforms, this.ribbons.material.uniforms,
      this.flare.material.uniforms, ...this.gifts.map((gift) => gift.longLight.material.uniforms)]) {
      uniforms.uFrontDesign.value = Number(active);
    }
    this.updateLens();
  }

  updateLens() {
    this.camera.aspect = this.width / this.height;
    // Reserve room for the gifts at the widest point of a narrow view.
    // Phones fill the portrait frame: the cone spans the width and only the outermost gifts
    // meet the screen edges, with the ripples running past them.
    const fit = this.phone ? PHONE_FILL : 1;
    this.camera.zoom = this.frontDesign || this.phone ? Math.min(1, this.camera.aspect * 1.90 / (16 / 9) * fit) : 1;
    this.camera.updateProjectionMatrix();
    this.frameDistance = this.frontDesign || this.phone ? defaultDistance
      : defaultDistance * Math.max(1, .8 / this.camera.aspect);
  }

  resetView() {
    this.zoom = this.scaleTarget = 1;
    // Return to the front by the shortest way, even after several full turns.
    this.faceFront();
  }

  orbitBy(dx, dy) {
    // After a burst a sideways drag spins the photo carousel: direction and speed follow the hand.
    if (this.state === 'cloud') {
      this.spinVelocity = clamp(this.spinVelocity + dx * 16, -7, 7);
      return;
    }
    // The heart stays front-on to the viewer while it is the heart.
    if (this.state === 'heart') return;
    // Grab-style: moving left turns the front of the tree to the left.
    // Free all the way round, so the back of the tree and its gifts can be seen.
    this.orbitGoal.x -= dx * 7.8;
    this.orbitGoal.y = clamp(this.orbitGoal.y + dy * 4.6, -.23, .35);
  }

  scaleBy(ratio) { this.setScale(this.scaleTarget * ratio); }
  setScale(value) { this.scaleTarget = clampScale(value); }
  zoomBy(delta) { this.zoom = clamp(this.zoom * Math.exp(delta * .00085), .69, 1.60); }

  setOrbs(buttons) {
    this.orbs = buttons.map((button) => ({ button, x: 0, y: 0, radius: 0, depth: 0, active: false }));
  }

  findOrb(x, y) {
    let best;
    for (const orb of this.orbs) {
      if (orb.active && Math.hypot(x - orb.x, y - orb.y) <= orb.radius + 11 && (!best || orb.depth < best.depth)) best = orb;
    }
    return best?.button;
  }

  replay(now) {
    this.showStart = now;
    this.burstAt = undefined;
    this.trackStart = undefined;
    this.field.previousCount = 0;
    this.setState('tree');
    this.weights.copy(this.targetWeights);
    this.resetView();
  }

  skip() {
    this.showStart = undefined;
    this.field.previousCount = 0;
  }

  resize(force = true) {
    this.width = Math.max(1, this.stage.clientWidth);
    this.height = Math.max(1, this.stage.clientHeight);
    this.dockTop = this.dock?.offsetTop;
    this.updateLens();
    const ideal = Math.min(devicePixelRatio, this.phone ? 1.75 : 2.0, Math.sqrt(3_400_000 / (this.width * this.height)));
    const dpr = Math.max(.48, Math.round(ideal * this.dprScale * 100) / 100);
    // Reallocating the canvas stalls the GPU for a frame. Adaptive quality only does so for a
    // meaningful step, and never in the middle of a shape change.
    const moving = this.weights && this.targetWeights && this.weights.distanceTo(this.targetWeights) > .01;
    const drawing = this.renderer.getDrawingBufferSize(this.bufferSize ??= new Vector2());
    const sized = drawing.x === Math.floor(this.width * (this.dpr ?? dpr)) && drawing.y === Math.floor(this.height * (this.dpr ?? dpr));
    if (!force && sized && (moving || Math.abs(dpr - this.dpr) < .08)) return;
    this.dpr = dpr;
    this.renderer.setDrawingBufferSize(this.width, this.height, this.dpr);
    this.resizeGlow();
    this.air.material.uniforms.uDpr.value = this.dpr;
    for (const star of [...this.stars, this.topper]) star.material.uniforms.dpr.value = this.dpr;
    for (const effect of this.fx) effect.material.uniforms.uDpr.value = this.dpr;
  }

  // While a phone runs hand tracking, the scene draws at a lower resolution and particle budget.
  setLowPower(on) {
    this.lowPower = on;
    if (!on) return;
    this.count = Math.min(this.count, 15_000);
    if (this.dprScale > LOW_POWER_DPR) {
      this.dprScale = LOW_POWER_DPR;
      this.resize(true);
    }
  }

  resizeGlow() {
    this.field.resize(this.width, this.height, this.dpr, this.bloomScale);
  }

  adapt(ms, now) {
    if (this.settings.fixedCount || ms <= 0) return;
    // Ignore the first frames after the canopy arrives: one-time uploads would otherwise
    // lower the quality and trigger a chain of canvas reallocations later on.
    if (!this.fir.children.length) return;
    this.canopyAt ??= now;
    if (now - this.canopyAt < 1200) return;
    this.intervals.push(ms + (this.settings.simulatedFrameCost || 0));
    if (this.intervals.length < 10 || now - (this.lastQuality ?? this.started) < 275) return;
    this.lastQuality = now;
    this.intervals.sort((a, b) => a - b);
    const p85 = this.intervals[Math.floor(this.intervals.length * .85)];
    this.intervals.length = 0;
    const previousDpr = this.dprScale;
    const previousBloom = this.bloomScale;
    const budget = Math.min(this.field.gpu ? CAPACITY : 300_000, this.phone ? 140_000 : Infinity);
    if (p85 > 20.7) {
      this.count = Math.max(15_000, Math.round(this.count * (p85 > 29 ? .61 : .79) / 1000) * 1000);
      this.bloomScale = Math.max(.23, this.bloomScale - .032);
      this.dprScale = Math.max(.63, this.dprScale - .055);
      this.slowUntil = now + 950;
    } else if (p85 < 17.65 && now > (this.slowUntil || 0)) {
      this.count = Math.min(this.lowPower ? 40_000 : budget, Math.round((this.count * 1.31 + 9_000) / 1000) * 1000);
      this.bloomScale = Math.min(.44, this.bloomScale + .018);
      this.dprScale = Math.min(this.lowPower ? LOW_POWER_DPR : 1, this.dprScale + .028);
    }
    if (previousBloom !== this.bloomScale) this.resizeGlow();
    if (previousDpr !== this.dprScale) this.resize(false);
  }

  frame(now) {
    if (document.hidden && !this.settings.still) return;
    const ms = now - this.previous;
    const dt = clamp(ms / 1000, 0, .05);
    this.previous = now;
    // Paused: the clock stops (twinkles, turning, travelling light) while touch and shape changes still respond.
    // On a renderer already missing frames, hold the last particle frame during the
    // short flight. Keep projecting the carousel so the return target never freezes.
    const flying = this.photoViewer?.flying;
    this.holdParticles = flying && (this.holdParticles || now < this.slowUntil || ms > 33);
    if (this.paused || this.holdParticles) this.started += ms;
    const time = this.reduced ? 12 : (now - this.started) / 1000;
    const show = this.showStart === undefined ? Infinity : now - this.showStart;
    const build = this.reduced ? 2 : clamp((show - CREDIT_MS) / CLIMB_MS * 1.10, -.07, 2);
    if (!flying) this.adapt(ms, now);
    // Entrance camera: close in during the build, then a slow pull back and a small orbit after ignition.
    const ignited = this.burstAt === undefined ? 0 : smoothstep(time - this.burstAt, 0, 4.2);
    const showing = this.showStart !== undefined;
    const pull = showing ? lerp(.95, 1, ignited) : 1;
    const sweep = showing ? lerp(lerp(-.32, .14, clamp(build, 0, 1)), 0, ignited) : 0;
    // Ease round to face the heart more gently than a hand-driven orbit.
    const orbitRate = this.state === 'heart' ? 3.6 : 9;
    this.orbit.x = damp(this.orbit.x, this.orbitGoal.x, orbitRate, dt);
    this.orbit.y = damp(this.orbit.y, this.orbitGoal.y, orbitRate, dt);
    this.sweep = damp(this.sweep ?? 0, sweep, 3, dt);
    this.gestureScale = damp(this.gestureScale, this.scaleTarget, 7, dt);
    this.display.scale.setScalar(this.gestureScale);
    const aim = -.098;
    const groundY = GROUND * this.gestureScale - aim;
    const distance = this.frameDistance * pull * this.zoom;
    this.cameraDistance = damp(this.cameraDistance, distance, showing ? 2.2 : 7, dt);
    // View the circular ripples just above the waterline without crossing the floor while orbiting.
    const lowPitch = Math.asin(clamp((groundY + .46) / this.cameraDistance, -.95, .95));
    const levelPitch = Math.asin(clamp(groundY / this.cameraDistance + .100, -.95, .95));
    const pitch = Math.max(lowPitch, levelPitch + this.orbit.y);
    const sin = Math.sin(pitch), cos = Math.cos(pitch);
    const yaw = this.orbit.x + this.sweep;
    // Use the fitted desktop pose for a level orbit. When the scene is closer,
    // or the phone dock takes up more of the frame, allow room for the nearest gift.
    const needsGiftClearance = this.phone || this.zoom < .99 || this.gestureScale > 1.01 || Math.abs(this.orbit.y) > .001;
    const foot = (needsGiftClearance ? giftForeground(Math.sin(yaw), Math.cos(yaw)) : giftRadius) * this.gestureScale;
    const dockLine = clamp(2 * ((this.dockTop ?? this.height - 65) - 4) / this.height - 1, .40, .90);
    const viewHalfFov = halfFov / this.camera.zoom;
    this.clearance = foot * cos + groundY * sin + (foot * sin - groundY * cos) / (viewHalfFov * dockLine);
    this.cameraDistance = Math.max(this.cameraDistance, this.clearance * smoothstep(this.weights.x, .12, .97));
    const r = this.cameraDistance * cos;
    this.camera.position.set(Math.sin(yaw) * r, aim + sin * this.cameraDistance, Math.cos(yaw) * r);
    this.camera.lookAt(0, aim, 0);
    this.camera.updateMatrixWorld();
    const blend = this.reduced ? 1 : 1 - Math.exp(-4.5 * dt);
    if (this.fir.children.length) this.weights.lerp(this.targetWeights, blend);
    this.turn = damp(this.turn, time * .068 + this.pointer * .33, 3.1, dt);
    const field = this.field.uniforms;
    field.uBuild.value = build;
    field.uTime.value = time;
    field.uTurn.value = this.turn;
    // The burst cloud widens with the window so ultra-wide screens fill to both edges.
    field.uWide.value = Math.max(1, this.camera.aspect / 1.6);
    this.flight.uFlightWidth.value = this.phone ? .82 : Math.min(1.5, field.uWide.value);
    this.flight.uFlightScale.value = this.gestureScale;
    field.uRim.value = this.phone ? .45 : 1;
    field.uBurstAge.value = this.waveAt === undefined ? 99 : Math.max(0, time - this.waveAt);
    // Carousel: photos and gift boxes circle the tree axis after a burst; drags add momentum.
    this.spinVelocity *= Math.exp(-dt * 1.1);
    const spinStep = (.2 + this.spinVelocity) * dt;
    this.spin += spinStep;
    if (this.state !== 'tree' && !this.holdParticles) {
      this.giftTurn += spinStep;
      // At full spread the poses are periodic. Keep the nearest turn for the return to the water.
      if (this.weights.x < .012) this.giftTurn = euclideanModulo(this.giftTurn + Math.PI, 2 * Math.PI) - Math.PI;
    } else if (this.weights.x > .988) {
      this.giftTurn = 0;
    }
    this.carousel.spin = this.spin;
    this.carousel.sin = Math.sin(yaw);
    this.carousel.cos = Math.cos(yaw);
    this.carousel.radiusX = Math.min(4.65, this.cameraDistance * viewHalfFov * this.camera.aspect * (this.phone ? .74 : .76));
    field.uLow.value.lerp(this.low, blend);
    field.uHigh.value.lerp(this.high, blend);
    this.air.material.uniforms.uTime.value = time;
    this.air.material.uniforms.uSnow.value = damp(this.air.material.uniforms.uSnow.value, this.snow, 2, dt);
    // This is the entrance handoff only. Once built, the real canopy owns the
    // three shape states and the legacy light field stays out of the render.
    const cover = smoothstep(build, .12, 1.19);
    this.fir.update(cover, this.weights.y + this.weights.z);
    field.uCanopyBlend.value = cover;
    this.updateStars(time, build);
    this.updateEffects(time, build, cover);
    if (!this.holdParticles) this.field.render(this.world, this.camera, this.count, this.gestureScale, dt);
    this.positionOrbs(time);
    this.photoViewer?.frame(now);
    this.onFrame?.(now, dt, show);
  }

  updateStars(time, build) {
    const visible = build > -.046 && build < 1.15;
    const alpha = smoothstep(build, -.045, .03) * (1 - smoothstep(build, 1.045, 1.15));
    this.wakes.visible = visible;
    this.wakes.material.uniforms.uBuild.value = build;
    this.wakes.material.uniforms.uTime.value = time;
    this.wakes.material.uniforms.uAlpha.value = alpha;
    for (const [i, star] of this.stars.entries()) {
      const h = clamp(build - i * .034, 0, 1);
      const rotation = build * Math.PI * 6.5 + i * Math.PI * .4 + .6;
      const radius = (2.9 * (1 - h) ** .84 + .07) * (1 - smoothstep(build, 1.05, 1.14));
      const creditProgress = smoothstep(build, -.045, .034);
      star.visible = visible;
      star.position.set(lerp((i - 2) * .32, Math.cos(rotation) * radius, creditProgress),
        lerp(-.80, -3.42 + 6.56 * h, creditProgress), Math.sin(rotation) * radius * creditProgress);
      star.scale.setScalar(.25 + (1 - h) * .075);
      star.rotation.set(star.position.z * -.017, this.orbit.x, time * .6 + i * 2.1);
      const u = star.material.uniforms;
      u.opacity.value = alpha;
      u.time.value = time;
      u.flare.value = .83;
      u.tint.value.set(1, .85 - i * .053, .49 + i * .065);
    }
    const settle = smoothstep(build, 1.025, 1.25);
    this.topper.visible = settle > .001;
    this.topper.position.set(0, 3.44 - (1 - settle) * .49, 0);
    // Crisp ornate 8-point crystalline filigree crown; other figures keep their full size.
    this.topper.scale.setScalar((this.topperKind === 'star' ? .49 : .68) * (.55 + .45 * settle));
    this.topper.rotation.y = this.orbit.x + Math.sin(time * .56) * .12;
    const u = this.topper.material.uniforms;
    u.time.value = time;
    u.opacity.value = (this.topperKind === 'star' ? 1.12 : 1.65) * settle;
    u.flare.value = this.topperKind === 'star' ? .28 : .79;
    // The topper takes the palette's rim colour, so each preset ends in a matching star.
    u.tint.value.copy(this.field.uniforms.uHigh.value).lerp(WHITE, .56);
    if (this.frontDesign) {
      u.opacity.value *= .30;
      u.tint.value.lerp(CHAMPAGNE, .78);
    }
  }

  updateEffects(time, build, cover) {
    const tree = this.weights.x;
    const attached = 1 - smoothstep(0, .15, this.weights.y + this.weights.z);
    const finished = smoothstep(build, 1.0, 1.3) * tree;
    // Snow shares the adaptive budget with the light field.
    const budget = clamp(this.count / 160_000, .25, 1);
    this.swirl.geometry.setDrawRange(0, Math.round(SNOW_MAX * budget * lerp(.25, 1, this.snow)));
    this.air.geometry.setDrawRange(0, Math.round(this.air.geometry.attributes.position.count * lerp(.33, 1, this.snow)));
    const snow = this.swirl.material.uniforms;
    snow.uTime.value = time;
    snow.uAlpha.value = smoothstep(build, .15, .9) * lerp(.22, 1, this.snow);
    snow.uFocus.value = this.cameraDistance;
    const streak = this.streaks.material.uniforms;
    streak.uTime.value = time;
    streak.uAlpha.value = smoothstep(build, 1.0, 1.3);
    streak.uLow.value.copy(this.field.uniforms.uLow.value);
    streak.uHigh.value.copy(this.field.uniforms.uHigh.value);
    if (this.showStart !== undefined && build >= 1.07 && this.burstAt === undefined) this.burstAt = time;
    const burst = this.burst.material.uniforms;
    const age = this.burstAt === undefined ? -1 : time - this.burstAt;
    this.burst.visible = age >= 0 && age < 4.5;
    burst.uTime.value = age;
    burst.uClock.value = time;
    burst.uOrigin.value.set(0, 3.5, 0);
    const low = this.field.uniforms.uLow.value;
    const high = this.field.uniforms.uHigh.value;
    const galaxy = this.galaxy.material.uniforms;
    this.galaxy.visible = this.showStart !== undefined && build > -.07 && build < 1.12;
    this.galaxy.geometry.setDrawRange(0, Math.round(GALAXY_MAX * budget));
    galaxy.uBuild.value = build;
    galaxy.uTime.value = time;
    const ribbon = this.ribbons.material.uniforms;
    ribbon.uBuild.value = build;
    ribbon.uTime.value = time;
    const spiralWidth = this.cameraDistance * halfFov * this.camera.aspect / (this.gestureScale * this.camera.zoom);
    ribbon.uRadiusScale.value = this.phone && !this.frontDesign ? Math.min(1, spiralWidth * .89 / 2.75) : 1;
    ribbon.uFine.value = this.phone ? .86 : 1;
    const ribbonLight = this.phone ? lerp(.43, .57, smoothstep(this.count, 24_000, 105_000)) : .74;
    const trackBlend = smoothstep(build, 1.10, 1.19);
    if (trackBlend > 0) this.trackStart ??= time;
    const trackTime = this.reduced || this.settings.still ? 2.2 : time - (this.trackStart ?? time);
    ribbon.uAlpha.value = smoothstep(build, .18, .92) * tree * ribbonLight * (1 - trackBlend);
    this.ribbons.visible = ribbon.uAlpha.value > .01;
    this.track.update(trackTime, trackBlend * ribbonLight);
    this.ornaments.update(time, this.carousel, this.weights, build, cover);
    const boughs = this.boughs.material.uniforms;
    boughs.uTime.value = time;
    boughs.uSpin.value = this.turn;
    boughs.uAlpha.value = smoothstep(build, 1.0, 1.3) * lerp(.15, .05, 1 - tree);
    this.boughs.visible = boughs.uAlpha.value > .01;
    const motifs = this.motifs.material.uniforms;
    motifs.uTime.value = time;
    motifs.uTint.value.copy(high).lerp(WHITE, .32);
    motifs.uAlpha.value = smoothstep(build, .38, 1.18) * (this.phone ? .90 : 1.);
    this.motifs.visible = motifs.uAlpha.value > .01;
    // Disable horizontal tier streak/drip comets so the tree stays pure feathery particle-cloud.
    this.streams.visible = false;
    const flies = this.flies.material.uniforms;
    flies.uTime.value = time;
    flies.uAlpha.value = finished * .34;
    galaxy.uLow.value.copy(low);
    galaxy.uHigh.value.copy(high);
    const glow = this.glow.material.uniforms;
    glow.uAlpha.value = smoothstep(build, .2, 1.1) * attached * (this.frontDesign ? 1.20 : 1);
    this.glow.visible = glow.uAlpha.value > .001;
    glow.uLow.value.copy(low);
    glow.uHigh.value.copy(high);
    this.glow.quaternion.copy(this.camera.quaternion);
    const mirror = this.mirror.material.uniforms;
    mirror.uAlpha.value = finished * (this.frontDesign ? 1.20 : 1);
    mirror.uLow.value.copy(low);
    mirror.uHigh.value.copy(high);
    this.mirror.visible = finished > .01;
    const flare = this.flare.material.uniforms;
    this.flare.position.copy(this.topper.position);
    this.flare.quaternion.copy(this.camera.quaternion);
    this.flare.visible = this.topper.visible && attached > .001;
    flare.uAge.value = age;
    flare.uTime.value = time;
    flare.uAlpha.value = attached * (this.topperKind === 'star' ? .82 : 1);
    flare.uSoft.value = this.topperKind === 'star' ? 1 : 0;
    flare.uTint.value.copy(high).lerp(WHITE, .3);
    for (const gift of this.gifts) gift.update(time, this.carousel, this.giftTurn, tree, finished, this.camera.position, this.gestureScale);
    const rings = this.rings.material.uniforms;
    this.rings.geometry.setDrawRange(0, Math.round(RING_COUNT * (this.phone ? .48 : .72 + .28 * budget)));
    rings.uTime.value = time;
    rings.uAlpha.value = smoothstep(build, -.06, .57) * (.15 + .85 * tree);
    const openWater = this.phone ? 0 : smoothstep(this.camera.aspect, 1.10, 2.36);
    rings.uReach.value = 2.65 * openWater;
    rings.uGain.value = lerp(this.phone ? .05 : .14, .42, openWater);
    rings.uTint.value.copy(low).lerp(high, this.phone ? .81 : .68);
    rings.uEye.value.copy(this.camera.position).divideScalar(this.gestureScale);
    rings.uGift.value = this.gifts[0].grounded.value;
    const episode = (time + 1.5) % 11.7;
    this.firework.visible = !this.reduced && !this.settings.still && build > 1.05 && tree > .96 && episode < 1.85;
    if (this.firework.visible) {
      const bank = Math.floor((time + 1.5) / 11.7) % 2 ? 1 : -1;
      const { sin, cos } = this.carousel;
      const side = bank * (this.phone ? 2.75 : 5.2);
      this.firework.position.set(side * cos - 5.3 * sin, 1.6 + bank * .55, -5.3 * cos - side * sin);
      this.firework.material.uniforms.uTime.value = episode;
      this.firework.material.uniforms.uAlpha.value = .49;
    }
  }

  positionOrbs(time) {
    const count = this.orbs.length;
    const openness = 1 - this.weights.x;
    if (openness < 0.012 && this.state === 'tree') {
      if (this.orbsVisible) {
        for (const orb of this.orbs) {
          orb.active = false;
          // Not quite zero: the compositor drops the raster of fully transparent layers,
          // and re-rasterising six frames on the next burst cost a visible hitch.
          orb.button.style.opacity = HIDDEN_LAYER;
        }
      }
      this.orbsVisible = false;
      return;
    }
    this.orbsVisible = true;
    const inHeart = this.weights.y / Math.max(openness, 0.001);
    const focal = this.height * this.camera.zoom / (2 * halfFov);
    const { spin, sin, cos, radiusX, radiusZ } = this.carousel;
    const density = Math.min(1, 4 / Math.sqrt(count));

    for (let i = 0; i < count; i++) {
      const orb = this.orbs[i];
      const phase = i * 2.39996;
      const [heartX, heartY] = heartOutline((i + 0.53) / count);
      const ring = spin + i * Math.PI * 2 / count + .38;
      const side = Math.sin(ring), front = Math.cos(ring);
      const cloudX = side * radiusX, cloudZ = front * radiusZ;
      const cloudY = ((i % 3) - 1) * .50 + Math.sin(time * .7 + phase) * .13;
      const z = lerp(cloudZ * cos - cloudX * sin, 1.5 + Math.cos(phase + time * .42) * .33, inHeart);
      const x = lerp(cloudX * cos + cloudZ * sin, heartX * .91, inHeart);
      const y = lerp(cloudY, heartY * .9 + .13, inHeart);
      this.photoPosition.set(x * openness, y * openness, z)
        .multiplyScalar(this.gestureScale).applyMatrix4(this.camera.matrixWorldInverse);
      const depth = -this.photoPosition.z;
      this.photoPosition.applyMatrix4(this.camera.projectionMatrix);
      const radius = clamp(focal * .48 * this.gestureScale / depth * density, 13, this.phone ? 46 : 76);
      orb.x = (this.photoPosition.x * 0.5 + 0.5) * this.width;
      orb.y = (-this.photoPosition.y * 0.5 + 0.5) * this.height;
      orb.radius = radius;
      orb.depth = this.photoPosition.z;
      orb.active = openness > 0.62 && this.state !== 'tree';
      const scale = radius / 45 * (0.28 + openness * 0.72);
      const opacity = smoothstep(openness, .14, .72) * lerp(.58 + .42 * smoothstep(front, -1, .78), 1, inHeart);
      const tilt = side * -25 * (1 - inHeart);
      // The viewer follows these same projected coordinates, including perspective and depth.
      orb.scale = scale;
      orb.tilt = tilt;
      orb.opacity = opacity;
      orb.button.style.transform = `translate3d(${orb.x - 45}px,${orb.y - 45}px,0) perspective(450px) rotateY(${tilt}deg) scale(${scale})`;
      orb.button.style.opacity = Math.max(HIDDEN_LAYER, opacity).toFixed(3);
      orb.button.style.zIndex = Math.round((1 - orb.depth) * 10000);
    }
  }
}

// The wide frame includes the outer water rings without shrinking the fir.
async function renderTree(card) {
  const canvas = document.createElement('canvas');
  const still = new GiftScene({ clientWidth: 1160, clientHeight: 760 }, canvas, {
    still: true, fixedCount: 156_000, dprScale: 1 / Math.min(devicePixelRatio, 1.5),
  });
  try {
    still.setColors(card.colors, true);
    still.setTopper(card.topper, card.shape);
    still.setBackground(card.background);
    const parts = still.fir.children;
    if (!parts.some((part) => part.geometry.instanceCount > 0)) throw new Error('Fir needles are not mounted.');
    const pending = new Set(parts);
    for (const part of parts) part.onAfterRender = () => pending.delete(part);
    still.frame(still.started + 1000);
    if (pending.size || still.renderer.getContext().isContextLost()) throw new Error('Incomplete fir draw.');
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    still.environment.dispose();
    still.renderer.dispose();
    still.renderer.forceContextLoss();
  }
}

export class PosterCaptureError extends Error {}

export async function captureTree(card) {
  try {
    const blob = await renderTree(card);
    await checkPosterBlob(blob);
    return blob;
  } catch (cause) {
    throw new PosterCaptureError('Could not capture the complete poster tree.', { cause });
  }
}
