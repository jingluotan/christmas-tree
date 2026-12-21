import { CameraSession } from './camera.js';
import { HandTracking, PhotoSelection } from './gestures.js';
import { CardRelease, cardAfter } from './card-policy.js';
import { createPhotoViewer } from './photo-viewer.js';
import { backdrops, cleanCaption, giftData, inks, letterContent, palettes, t, tracks } from './gift-data.js';
import { BUILD_MS, CLIMB_MS, CREDIT_MS, GiftScene } from './gift-scene.js';

import { handSource, loadFonts, wasmSimd } from './assets.js';
import { InkLetter, renderInkCaption } from './ink.js';
import { gestureDiagnostics } from './gesture-diagnostics.js';
import { mountGuide } from './gesture-guide/index.js';
import { icon } from './icons.js';
import { isMobileDevice } from './viewer-device.js';

const CHROME_IDLE_MS = 2200;

const topperNames = {
  star: ['Star', '经典星星', 'sparkle'],
  heart: ['Heart topper', '爱心树顶', 'heart'],
  snowflake: ['Snowflake', '雪花', 'snow'],
  custom: ['My shape', '自定义形状', 'image'],
};

function options(keys) {
  return keys.map((key) => `<option value="${key}" data-text="${key}"></option>`).join('');
}

function button(name, symbol, key = name) {
  return `<button class="round-action" type="button" id="${name}" data-label="${key}">${icon(symbol)}</button>`;
}


function shell(creator, viewer = false) {
  return `
    <div class="gift-backdrop" aria-hidden="true"><span class="shooting-star"></span></div>
    <header class="gift-header">
      <div class="brand">${icon('sparkle')}<span>Everlight</span>
        <button type="button" id="gesture-help" aria-haspopup="dialog" aria-controls="gesture-guide"></button>
      </div>
      <div class="gift-header-actions">
        ${creator ? '<button type="button" id="leave-preview" data-text="back" hidden></button>' : ''}
        <button type="button" id="skip-show" data-text="skip" hidden></button>
      </div>
    </header>
    <main class="gift-layout">
      ${creator ? '<aside id="studio-slot" class="studio-slot"></aside>' : ''}
      <section class="gift-stage" id="gift-stage" aria-label="Everlight">
        <canvas id="gift-world" aria-hidden="true"></canvas>
        <div id="gift-orbs" class="gift-orbs" inert></div>
        <div class="gesture-cursor" id="gesture-cursor" hidden aria-hidden="true"></div>
        <p id="stage-error" data-text="webgl" role="status" hidden></p>
        <div class="gesture-preview" id="gesture-preview" hidden>
          <video autoplay muted playsinline id="gesture-video" aria-hidden="true"></video>
          <span id="gesture-status" role="status"></span>
          ${button('stop-camera', 'close', 'stop')}
        </div>
        <div class="gift-dock" id="gift-dock">
          ${creator ? `<div class="dock-settings" id="dock-settings" hidden>
            <label data-label="color">${icon('sparkle')}
              <select id="gift-palette" data-label="color">${options([...Object.keys(palettes), 'custom'])}</select>
            </label>
            <span id="gift-colors" class="swatches" hidden>
              <input type="color" id="gift-low" data-label="low" />
              <input type="color" id="gift-high" data-label="high" />
            </span>
            <label data-label="background">${icon('moon')}
              <select id="gift-background" data-label="background">${options([...Object.keys(backdrops), 'custom'])}</select>
            </label>
            <label data-label="music">${icon('volume')}
              <select id="gift-track" data-label="music">${options([...Object.keys(tracks), 'custom'])}</select>
            </label>
            <label data-label="ink">${icon('sparkle')}
              <select id="gift-ink" data-label="ink">${Object.keys(inks).map((key) => `<option value="${key}"></option>`).join('')}<option value="custom" data-text="custom"></option></select>
              <input type="color" id="gift-ink-color" data-label="ink" />
            </label>
            <label data-label="topper">${icon('sparkle')}
              <select id="gift-topper" data-label="topper">${Object.keys(topperNames).map((name) => `<option value="${name}"></option>`).join('')}</select>
            </label>
          </div>` : ''}
          <button type="button" class="swipe-hint" id="swipe-hint" data-text="swipeUp" aria-controls="gift-letter" hidden></button>
          <div class="dock-actions">
            ${creator ? button('dock-toggle', 'sliders', 'settings') : ''}
            ${viewer ? button('motion-toggle', 'pause', 'motionPause') : ''}
            ${button('play-audio', 'play', 'play')}
            ${button('meteor-toggle', 'meteor', 'meteor')}
            ${button('gesture-toggle', 'hand', 'camera')}
            <button class="round-action" type="button" id="letter-toggle" data-label="card" aria-controls="gift-letter" hidden>
              ${icon('email')}<span data-text="card"></span>
            </button>
            ${button('shape-heart', 'heart', 'heart')}
            ${button('shape-burst', 'burst', 'burst')}
            ${button('view-reset', 'refresh', 'reset')}
            ${button('replay-show', 'replay', 'replay')}
          </div>
          <p class="gesture-hint" id="gesture-hint" hidden></p>
          <div class="mouse-instructions" data-text="hints"></div>
          <div class="touch-instructions" data-text="touchHints"></div>
          <span id="input-status" role="status" hidden></span>
        </div>
      </section>
      <aside class="letter-slot">
        <article class="gift-letter" id="gift-letter" aria-labelledby="letter-heading">
          <div class="letter-content">
            <h2 class="sr-only" id="letter-heading" data-text="edition"></h2>
            <div class="letter-writing">
              <div class="letter-scroll" id="letter-scroll" tabindex="0" aria-label="Letter">
                <div class="ink" aria-hidden="true"></div>
              </div>
              <span class="ink-quill" aria-hidden="true"></span>
            </div>
            <div class="letter-text sr-only"></div>
          </div>
        </article>
      </aside>
    </main>
    <div class="show-credit" id="show-credit" hidden aria-live="off">
      <div class="credit-ornament" aria-hidden="true">${icon('sparkle')}</div>
      <p class="credit-brand">Everlight</p>
      <p class="credit-name" data-text="credit"></p>
      <p class="credit-open" id="credit-open" data-text="openGift" hidden></p>
      <div class="credit-lights" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    </div>
    <dialog id="gesture-dialog" class="gift-dialog">
      <h2 data-text="cameraTitle"></h2>
      <p data-text="cameraNote"></p><p data-text="cameraPoses"></p><p data-text="cameraFile" hidden></p>
      <div class="dialog-actions">
        <button data-text="close" type="button" data-close="gesture-dialog"></button>
        <button data-text="enable" id="start-camera" type="button"></button>
      </div>
    </dialog>
    <dialog id="memory-dialog" class="memory-dialog" aria-label="Photo">
      <div class="memory-shade" aria-hidden="true"></div>
      <figure>
        <div class="memory-mat"></div>
        <div class="memory-crop"><img id="memory-image" alt="" /></div>
      </figure>
      <div class="memory-footer">
        <div id="memory-caption" class="memory-caption" hidden></div>
        <div class="memory-controls">
          ${button('memory-previous', 'left', 'previous')}
          <output id="memory-counter"></output>
          ${button('memory-next', 'right', 'next')}
          ${button('memory-close', 'close', 'close')}
        </div>
      </div>
    </dialog>
    <p class="brand-credit" data-text="brandCredit"></p>
    <audio id="gift-audio" preload="none" loop></audio>`;
}

export function mountGift(root, initial, assets, options = {}) {
  // Phones (mostly inside WeChat): touch controls, a letter that swipes up and optional camera input.
  const phone = isMobileDevice();
  const creator = Boolean(options.creator) && !phone;
  root.classList.add('everlight');
  root.dataset.device = phone && !creator ? 'phone' : 'desktop';
  root.dataset.card = cardAfter(undefined, creator ? 'edit' : 'intro');
  root.dataset.view = creator ? 'studio' : 'gift';
  root.dataset.phase = creator ? 'complete' : 'credit';
  root.innerHTML = shell(creator, phone && !creator);
  const el = (id) => root.querySelector(`#${id}`);
  const stage = el('gift-stage');
  const hover = matchMedia('(hover: hover)');
  const backdrop = root.querySelector('.gift-backdrop');
  const letter = new InkLetter(el('gift-letter'));
  const materialPreset = new URLSearchParams(location.search).get('gifts') === 'amethyst' ? 'amethystNebula' : undefined;
  const photoDialog = el('memory-dialog');
  const cameraDialog = el('gesture-dialog');
  if (assets.offline && location.protocol === 'file:') {
    cameraDialog.querySelector('[data-text="cameraFile"]').hidden = false;
    cameraDialog.querySelector('[data-text="cameraNote"]').hidden = true;
    cameraDialog.querySelector('[data-text="cameraPoses"]').hidden = true;
    el('start-camera').hidden = true;
  }
  // Phone recipients may opt in to hand gestures: nothing loads until the hand button is tapped.
  const phoneViewer = phone && !creator;
  const phoneGestures = phoneViewer && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia)
    && location.protocol !== 'file:';
  const wechat = phoneViewer && /MicroMessenger/i.test(navigator.userAgent);
  const hint = location.protocol === 'file:' ? 'file' : phoneViewer && !phoneGestures ? 'unavailable' : 'hint';
  const guide = mountGuide(root, hint, () => tracker.lose());
  if (wechat) showWeChatGuide();

  // WeChat's in-app browser often blocks autoplay and the camera, so point to a real browser first.
  function showWeChatGuide(force = false) {
    const key = 'everlight-wechat-stay';
    try { if (!force && sessionStorage.getItem(key)) return; } catch { /* storage may be blocked */ }
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const guide = document.createElement('div');
    guide.className = 'wechat-guide';
    guide.setAttribute('role', 'dialog');
    guide.setAttribute('aria-modal', 'true');
    guide.innerHTML = `<svg class="wechat-arrow" viewBox="0 0 120 120" aria-hidden="true">
        <path d="M18 108C40 70 66 44 104 18" /><path d="M76 14l30 3-6 29" /></svg>
      <p data-text="${ios ? 'wechatIos' : 'wechatAndroid'}"></p>
      <button type="button" data-text="wechatStay"></button>`;
    if (force) guide.querySelectorAll('[data-text]').forEach((node) => { node.textContent = tr(node.dataset.text); });
    root.append(guide);
    guide.querySelector('button').addEventListener('click', () => {
      try { sessionStorage.setItem(key, '1'); } catch { /* the overlay still closes */ }
      guide.remove();
    });
  }
  const orbs = el('gift-orbs');
  const audio = el('gift-audio');
  const dock = el('dock-settings');
  const swipeHint = el('swipe-hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const meteorButton = el('meteor-toggle');
  const meteor = root.querySelector('.shooting-star');
  let meteorEnabled = !reduced;
  let meteorTimer, meteorFlight;
  let current = giftData(initial);
  let custom = { ...options.custom };
  let medians = options.medians;
  let scene, camera, showStart, showStage;
  const viewer = createPhotoViewer(photoDialog, orbs, reduced);
  let shape = 'tree';
  let media = [];
  // Decoded photos stay referenced so opening one does not decode it again.
  const decodedPhotos = new Map();
  let selected = -1;
  let backdropRequest = 0;
  let mediaRequest = 0;
  let trackRequest = 0;
  let lastFrame;
  let controlsUntil = 0;
  const tr = (key) => key === 'topper' ? (current.language === 'zh' ? '树顶装饰' : 'Tree topper') : t(current.language, key);
  const frontDesign = () => root.dataset.view !== 'studio' && !materialPreset && current.palette === 'rose'
    && current.background === 'night' && current.topper === 'star'
    && current.colors.every((color, index) => color.toLowerCase() === palettes.rose[index]);

  function wakeControls() {
    controlsUntil = performance.now() + CHROME_IDLE_MS;
    root.dataset.chrome = 'shown';
  }

  function updatePresentation(now) {
    const design = frontDesign();
    root.toggleAttribute('data-front-design', design);
    if (scene) scene.setFrontDesign(design);
    const focused = document.activeElement;
    const keepControls = !design || phone || shape !== 'tree' || showStage !== 'complete' || now < controlsUntil || (dock && !dock.hidden)
      || photoDialog.open || cameraDialog.open || guide.dialog.open || camera || root.dataset.card === 'shown' || root.dataset.hint === 'shown'
      || (root.contains(focused) && focused.matches(':focus-visible'))
      || (hover.matches && root.querySelector('.gift-header-actions button:hover, .gift-dock button:hover'));
    const chrome = keepControls ? 'shown' : 'idle';
    if (root.dataset.chrome !== chrome) root.dataset.chrome = chrome;
  }

  for (const event of ['pointermove', 'pointerdown', 'keydown', 'focusin']) {
    root.addEventListener(event, wakeControls, { capture: true, passive: true });
  }

  function setLabel(node, key) {
    const label = tr(key);
    node.dataset.label = key;
    node.setAttribute('aria-label', label);
    if (node.closest('.dock-actions')) node.dataset.tooltip = label;
    else if (node.tagName !== 'LABEL') node.title = label;
  }

  function stopMeteors() {
    clearTimeout(meteorTimer);
    meteorFlight?.cancel();
  }

  function scheduleMeteor() {
    stopMeteors();
    meteorButton.setAttribute('aria-pressed', String(meteorEnabled));
    if (!meteorEnabled || document.hidden) return;
    meteorTimer = setTimeout(() => {
      scheduleMeteor();
      // Random start in the upper sky and a random downward heading either way.
      // The head leads at the element's left end, so the trail points back along the path.
      const down = 14 + Math.random() * 42;
      const heading = Math.random() < .5 ? down : 180 - down;
      const travel = 22 + Math.random() * 20;
      const dx = Math.cos(heading * Math.PI / 180) * travel;
      const dy = Math.sin(heading * Math.PI / 180) * travel;
      const turn = heading + 180;
      meteor.style.left = `${8 + Math.random() * 84}%`;
      meteor.style.top = `${4 + Math.random() * 42}%`;
      meteor.style.width = `${70 + Math.random() * 150}px`;
      meteorFlight = meteor.animate([
        { transform: `translate3d(0, 0, 0) rotate(${turn}deg)`, opacity: 0 },
        { opacity: .72, offset: .22 },
        { opacity: .5, offset: .6 },
        { transform: `translate3d(${dx}vw, ${dy}vw, 0) rotate(${turn}deg)`, opacity: 0 },
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.3, .1, .5, 1)' });
    }, 2000);
  }
  meteorButton.addEventListener('click', () => {
    meteorEnabled = !meteorEnabled;
    scheduleMeteor();
  });
  document.addEventListener('visibilitychange', scheduleMeteor);
  window.addEventListener('pagehide', stopMeteors);
  window.addEventListener('pageshow', scheduleMeteor);
  scheduleMeteor();

  function translate() {
    document.documentElement.lang = current.language === 'zh' ? 'zh-CN' : 'en';
    root.querySelectorAll('[data-text]').forEach((node) => { node.textContent = tr(node.dataset.text); });
    root.querySelectorAll('[data-label]').forEach((node) => setLabel(node, node.dataset.label));
    for (const button of orbs.children) button.setAttribute('aria-label', photoLabel(Number(button.dataset.index)));
    const inkNames = { gold: 'inkGold', rose: 'inkRose', ice: 'inkIce', champagne: 'champagne' };
    if (creator) {
      for (const option of el('gift-ink').options) if (inkNames[option.value]) option.textContent = tr(inkNames[option.value]);
      for (const option of el('gift-topper').options) option.textContent = topperNames[option.value][current.language === 'zh' ? 1 : 0];
    }
    if (phone) el('credit-open').textContent = tr('tapGift');
    renderGestureHint();
    updateMusic();
    guide.translate(current.language);
    if (!creator) document.title = current.language === 'zh' ? 'Everlight · 圣诞来信' : 'Everlight · A Christmas letter';
  }

  let writingStart;
  const cardRelease = new CardRelease();
  function updateLetter() {
    letter.update(letterContent(current), medians);
    if (writingStart === undefined) letter.finish();
  }

  async function setBackdrop(key) {
    const request = ++backdropRequest;
    const url = await (key === 'custom' ? custom.background : assets.url(backdrops[key]));
    if (request !== backdropRequest) return;
    root.dataset.background = key;
    if (url) backdrop.style.setProperty('--scenery', `url("${url}")`);
    scene?.setBackground(key);
  }

  async function setTrack(key, play = false) {
    const request = ++trackRequest;
    const url = await (key === 'custom' ? custom.music : assets.url(tracks[key]));
    if (request !== trackRequest || !url) return;
    if (audio.getAttribute('src') !== url) audio.src = url;
    if (!play) return false;
    try {
      await audio.play();
      return true;
    } catch (error) {
      if (error.name !== 'NotAllowedError') announce('muteError');
      return false;
    }
  }

  let fade;
  async function startMusic() {
    // Fade the opening track in over two seconds.
    cancelAnimationFrame(fade);
    audio.volume = 0;
    const playing = await setTrack(current.track, true);
    const from = performance.now();
    const step = (now) => {
      audio.volume = Math.max(0, Math.min(1, (now - from) / 2000));
      if (audio.volume < 1) fade = requestAnimationFrame(step);
    };
    if (playing) fade = requestAnimationFrame(step);
    else audio.volume = 1;
    return playing;
  }

  let gated = false;
  let cancelOpening;
  async function beginShow() {
    cancelOpening?.();
    if (frontDesign()) {
      replay();
      const controller = new AbortController();
      cancelOpening = () => controller.abort();
      if (await startMusic() || controller.signal.aborted) return;
      // Restrictive autoplay policies can leave the show silent until a real interaction.
      const unlockMusic = (event) => {
        if (event.target.closest?.('#play-audio, #gesture-help, #gesture-guide') || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
        controller.abort();
        void startMusic();
      };
      for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, unlockMusic, {
        capture: true, signal: controller.signal,
      });
      return;
    }
    if (await startMusic() || reduced) {
      if (creator && root.dataset.view !== 'preview') return;
      replay();
      return;
    }
    if (creator && root.dataset.view !== 'preview') return;
    // The browser blocked sound: hold on the credit until the first click or key.
    replay();
    gated = true;
    root.dataset.gate = 'waiting';
    el('credit-open').hidden = false;
    const open = (event) => {
      if (event.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
      cancelOpening();
      void startMusic();
      replay();
    };
    cancelOpening = () => {
      window.removeEventListener('pointerdown', open, true);
      window.removeEventListener('keydown', open, true);
      gated = false;
      delete root.dataset.gate;
      el('credit-open').hidden = true;
    };
    window.addEventListener('pointerdown', open, true);
    window.addEventListener('keydown', open, true);
  }

  function announce(key) {
    const status = el('input-status');
    status.textContent = key ? tr(key) : '';
    status.hidden = !key;
  }

  function updateMusic() {
    const playButton = el('play-audio');
    const key = audio.paused ? 'play' : 'pause';
    playButton.innerHTML = icon(phone && !creator ? (audio.paused ? 'mute' : 'volume') : key);
    playButton.toggleAttribute('data-playing', !audio.paused);
    setLabel(playButton, key);
  }

  function renderLetterStyle() {
    root.style.setProperty('--ink', current.ink);
    if (!creator) return;
    el('gift-ink').value = Object.keys(inks).find((key) => inks[key] === current.ink) ?? 'custom';
    el('gift-ink-color').value = current.ink;
  }

  function renderSettings() {
    renderLetterStyle();
    if (!creator) return;
    el('gift-palette').value = current.palette;
    el('gift-low').value = current.colors[0];
    el('gift-high').value = current.colors[1];
    el('gift-colors').hidden = current.palette !== 'custom';
    for (const [id, key, choice] of [
      ['gift-background', 'background', current.background],
      ['gift-track', 'music', current.track],
      ['gift-topper', 'shape', current.topper],
    ]) {
      const select = el(id);
      select.querySelector('option[value="custom"]').hidden = key === 'shape' ? !current.shape.length && !custom.shape?.length : !custom[key];
      select.value = choice;
    }
  }

  let shapeCache = current.shape;
  const customShape = () => custom.shape?.length ? custom.shape : shapeCache;

  function updateSettings(patch) {
    current = giftData({
      ...current, ...patch,
      shape: customShape(),
    });
    renderSettings();
    updateSwipeHint();
    options.onSettings?.(current);
  }

  let pinchBase;

  function setShape(next) {
    shape = next;
    if (root.dataset.card) root.dataset.card = cardAfter(root.dataset.card, 'reshape');
    root.dataset.shape = next;
    scene?.setState(next);
    orbs.inert = next === 'tree';
    el('shape-heart').setAttribute('aria-pressed', String(next === 'heart'));
    el('shape-burst').setAttribute('aria-pressed', String(next === 'cloud'));
    const key = next === 'cloud' ? 'gather' : 'burst';
    setLabel(el('shape-burst'), key);
    updateSwipeHint();
    selection.clear();
  }

  const diagnostics = gestureDiagnostics(root, () => ({
    scene, mode: guide.dialog.open ? 'guide' : photoDialog.open ? 'photo'
      : camera ? shape === 'cloud' ? 'carousel' : 'gestures' : 'manual',
  }));
  const selection = new PhotoSelection((target, old) => {
    old?.classList.remove('targeted');
    target?.classList.add('targeted');
    if (target) diagnostics.event('point:highlight');
  });
  const tracker = new HandTracking({
    onPose(pose) {
      if (guide.dialog.open || cameraDialog.open) return;
      if (photoDialog.open) {
        if (pose === 'fist') {
          closePhoto();
          diagnostics.event('fist:close');
        }
        return;
      }
      if (pose === 'palm' && shape === 'cloud') {
        const selectedOrb = selection.consume(performance.now());
        if (selectedOrb) {
          openPhoto(Number(selectedOrb.dataset.index), true);
          diagnostics.event('palm:photo');
        }
        return;
      }
      if (pose === 'three') {
        revealLetter(true);
        diagnostics.event('three:card');
        return;
      }
      const next = { palm: 'cloud', fist: 'tree', peace: 'heart' }[pose];
      if (next) {
        changeShape(next);
        diagnostics.event(pose + ':' + next);
      }
    },
    onRelease(pose) {
      if (pose !== 'three' || photoDialog.open) return;
      requestCardHide();
    },
    onPinch(factor, started) {
      if (!scene) return;
      if (factor === null) {
        pinchBase = undefined;
        diagnostics.event('pinch:end');
        return;
      }
      if (started || pinchBase === undefined) pinchBase = scene.scaleTarget;
      scene.setScale(pinchBase * factor);
      diagnostics.event(started ? 'pinch:start' : factor > 1 ? 'pinch:enlarge' : 'pinch:shrink');
    },
    pinch: phoneViewer,
    onOrbit(x, y) {
      if (!scene) return;
      scene.orbitBy(x, y);
      diagnostics.event(shape === 'cloud' ? 'spin' : 'orbit');
    },
    onScale(ratio) {
      if (!scene) return;
      scene.scaleBy(ratio);
      diagnostics.event(ratio > 1 ? 'enlarge' : 'shrink');
    },
    onLost() { selection.clear(); },
  });

  function cameraState(state) {
    window.everlightLog?.(`camera state ${state}`);
    if (state === 'ready') {
      root.dataset.camera = 'ready';
      el('gesture-status').textContent = tr(phoneViewer ? 'posesShort' : 'ready');
      return;
    }
    stopCamera(state);
    el('gesture-preview').hidden = false;
    const error = phoneViewer && state !== 'cameraDenied' ? 'cameraPhoneError' : state;
    el('gesture-status').textContent = tr(error);
    root.dataset.camera = 'error';
    if (wechat) showWeChatGuide(true);
  }

  function stopCamera(state = 'off') {
    camera?.stop();
    camera = undefined;
    diagnostics.stop(typeof state === 'string' ? state : 'off');
    root.dataset.camera = 'off';
    el('gesture-preview').hidden = true;
    el('gesture-toggle').setAttribute('aria-pressed', 'false');
    el('gesture-cursor').hidden = true;
    tracker.stop();
    if (phoneViewer) scene?.setLowPower(false);
  }

  function startCamera() {
    stopCamera();
    announce();
    el('gesture-preview').hidden = false;
    el('gesture-status').textContent = tr('starting');
    el('gesture-toggle').setAttribute('aria-pressed', 'true');
    root.dataset.camera = 'starting';
    // Phones, and browsers stuck on the slow nosimd build, infer on a 320 px stream at about 10 fps.
    const simd = wasmSimd();
    const receive = (hands, time) => {
      if (!guide.dialog.open && !cameraDialog.open) tracker.receive(hands, time, shape === 'cloud', photoDialog.open);
    };
    let injected = -Infinity;
    camera = new CameraSession(el('gesture-video'), () => handSource(assets, simd), cameraState, (hands, time) => {
      if (time - injected > 1000) receive(hands, time);
    }, phoneViewer || !simd);
    if (diagnostics.enabled) {
      // ?debug=1 only: feed synthetic 21-point landmarks through the same path as the model,
      // so every pose can be checked without a real hand. Real results pause meanwhile.
      window.everlightInjectHands = (hands) => {
        injected = performance.now();
        camera?.onStats?.({ hands, ms: 0, latency: 0, stale: false });
        receive(hands, injected);
      };
    }
    camera.onPause = () => tracker.lose();
    camera.onReset = () => {
      tracker.lose();
      root.dataset.camera = 'recovering';
      el('gesture-status').textContent = tr('starting');
    };
    diagnostics.start(camera, simd);
    if (phoneViewer) scene?.setLowPower(true);
    void camera.start();
  }

  function cursorFrame(now, dt) {
    if (!camera || !scene) return;
    const pointer = tracker.frame(now, dt);
    const cursor = el('gesture-cursor');
    cursor.hidden = !pointer || shape !== 'cloud' || photoDialog.open;
    if (cursor.hidden) {
      selection.hide(now);
      return;
    }
    const x = pointer.x * scene.width;
    const y = pointer.y * scene.height;
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    const target = scene.findOrb(x, y);
    selection.update(target ?? null, now);
  }

  function updateSwipeHint() {
    // Phones always say how to reach the blessing: swipe up to show it, down to hide it.
    swipeHint.hidden = !phone || shape !== 'tree' || showStage !== 'complete';
    const hintKey = root.dataset.card === 'shown' ? 'swipeDown' : 'swipeUp';
    if (swipeHint.dataset.text !== hintKey) {
      swipeHint.dataset.text = hintKey;
      swipeHint.textContent = tr(hintKey);
    }
    swipeHint.setAttribute('aria-expanded', String(root.dataset.card === 'shown'));
    const button = el('letter-toggle');
    button.hidden = phone || root.dataset.view === 'studio';
    button.setAttribute('aria-expanded', String(root.dataset.card === 'shown'));
  }

  // Curling the fingers, or a burst, while the card is still writing waits for the last character.
  function requestCardHide() {
    if (root.dataset.card !== 'shown') return;
    if (cardRelease.request(writingStart !== undefined)) {
      revealLetter(false);
      diagnostics.event('card:hide');
    } else diagnostics.event('card:hide-after-writing');
  }

  function revealLetter(shown) {
    if (showStart !== undefined) return;
    cardRelease.cancel();
    if (shown) delete root.dataset.cardExit;
    root.dataset.card = cardAfter(root.dataset.card, shown ? 'show' : 'hide');
    if (shown && !reduced) {
      letter.start();
      writingStart = performance.now();
    } else {
      writingStart = undefined;
      if (shown) letter.finish();
      else letter.parkQuill();
    }
    updateSwipeHint();
  }

  // First load: once the controls appear, point at the hand button for a few seconds.
  let hintShown = false;
  let hintTimer;
  function renderGestureHint() {
    const node = el('gesture-hint');
    node.innerHTML = tr('gestureHint').replace('{hand}', `<span class="hint-icon" role="img" aria-label="${tr('camera')}">${icon('hand')}</span>`);
  }
  function showGestureHint() {
    if (hintShown || (phoneViewer && !phoneGestures)) return;
    hintShown = true;
    el('gesture-hint').hidden = false;
    root.dataset.hint = 'shown';
    hintTimer = setTimeout(hideGestureHint, 6500);
  }
  function hideGestureHint() {
    clearTimeout(hintTimer);
    if (root.dataset.hint !== 'shown') return;
    root.dataset.hint = 'fading';
    hintTimer = setTimeout(() => {
      el('gesture-hint').hidden = true;
      delete root.dataset.hint;
    }, 650);
  }

  function enterPhase(phase) {
    if (showStage === phase) return;
    showStage = phase;
    if (phase === 'complete') showGestureHint();
    root.dataset.phase = phase;
    if (phase === 'complete' && phoneViewer && !phoneGestures) announce('cameraTouchOnly');
    el('show-credit').hidden = phase !== 'credit' && phase !== 'dissolve';
    el('skip-show').hidden = phase === 'complete';
    updateSwipeHint();
  }

  function replay() {
    announce();
    if (dock && !dock.hidden) el('dock-toggle').click();
    root.dataset.card = cardAfter(root.dataset.card, 'intro');
    writingStart = undefined;
    cardRelease.cancel();
    letter.parkQuill();
    setShape('tree');
    scene?.resetView();
    if (reduced) {
      finishShow();
      return;
    }
    showStart = performance.now();
    scene?.replay(showStart);
    enterPhase('credit');
  }

  function finishShow() {
    showStart = undefined;
    scene?.skip();
    enterPhase('complete');
    if (frontDesign()) controlsUntil = 0;
  }

  function tick(now) {
    const dt = Math.min(.05, (now - (lastFrame ?? now)) / 1000);
    lastFrame = now;
    if (gated && showStart !== undefined) {
      // Keep the show parked on the credit while waiting for the first gesture.
      showStart = now;
      if (scene) scene.showStart = now;
    }
    if (showStart !== undefined && !document.hidden) {
      const elapsed = now - showStart;
      if (elapsed < CREDIT_MS - 200) enterPhase('credit');
      else if (elapsed < CREDIT_MS + 100) enterPhase('dissolve');
      else if (elapsed < BUILD_MS) enterPhase('climb');
      else finishShow();
    }
    // Handwriting has its own clock. Finishing a card never restarts or ends the tree show.
    if (writingStart !== undefined && !document.hidden) {
      const written = Math.max(0, now - writingStart);
      if (written < (letter.total ?? 2000)) letter.setElapsed(written);
      else {
        writingStart = undefined;
        letter.finish();
        el('letter-scroll').scrollTop = 0;
        cardRelease.written(now);
      }
    }
    if (cardRelease.due(now)) {
      revealLetter(false);
      root.dataset.cardExit = 'slow';
      diagnostics.event('card:hide');
    }
    updatePresentation(now);
    cursorFrame(now, dt);
    requestAnimationFrame(tick);
  }

  function changeShape(next) {
    if (showStart !== undefined) finishShow();
    if (next === 'cloud' && root.dataset.view !== 'studio') requestCardHide();
    setShape(next);
  }

  const photoLabel = (index) => `${tr('photo')} ${index + 1}`;

  function renderPhotoCaption(caption) {
    const box = el('memory-caption');
    const text = cleanCaption(caption || '');
    if (!text) {
      box.hidden = true;
      box.replaceChildren();
      box.removeAttribute('aria-label');
      return;
    }
    box.hidden = false;
    box.setAttribute('aria-label', text);
    const maxW = Math.max(180, Math.min(window.innerWidth * 0.72, 760) - 48);
    renderInkCaption(box, text, maxW);
  }

  function openPhoto(index, byHand = false) {
    const item = media[index];
    const image = item && decodedPhotos.get(item.url);
    if (!image || guide.dialog.open || (photoDialog.open && !viewer.settled)) return;
    if (photoDialog.open && selected === index) return;
    selected = index;
    image.id = 'memory-image';
    image.alt = item.caption || photoLabel(index);
    el('memory-image').replaceWith(image);
    el('memory-counter').value = `${index + 1} / ${media.length}`;
    el('memory-previous').hidden = el('memory-next').hidden = media.length < 2;
    viewer.show(scene?.orbs[index], image, byHand);
    selection.clear();
    renderPhotoCaption(item.caption);
  }

  function closePhoto() {
    selection.clear();
    viewer.close();
  }

  async function orbThumbnail(url, canvas) {
    try {
      let image = decodedPhotos.get(url);
      if (!image) {
        image = new Image();
        image.decoding = 'async';
        image.src = url;
        await image.decode();
        if (!canvas.isConnected) return;
        decodedPhotos.set(url, image);
      }
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      canvas.getContext('2d').drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
        side, side, 0, 0, canvas.width, canvas.height);
      canvas.parentElement.disabled = false;
    } catch { /* the orb keeps its frame */ }
  }

  async function updatePhotos(photos) {
    const request = ++mediaRequest;
    const resolved = (await Promise.all(photos.map(async (photo, index) => {
      if (typeof photo === 'object' && photo) {
        const url = photo.url;
        return url ? { url, caption: cleanCaption(photo.caption || '') } : null;
      }
      const url = await assets.url(photo);
      return url ? { url, caption: cleanCaption(current.captions?.[index] || '') } : null;
    }))).filter(Boolean);
    if (request !== mediaRequest) return;
    selection.clear();
    if (photoDialog.open) viewer.dismiss();
    media = resolved;
    for (const url of decodedPhotos.keys()) if (!media.some((item) => item.url === url)) decodedPhotos.delete(url);
    const nodes = media.map((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'memory-orb';
      button.dataset.index = index;
      button.setAttribute('aria-label', item.caption ? `${photoLabel(index)}: ${item.caption}` : photoLabel(index));
      // A small canvas thumbnail: decoding and uploading six full-size photos on the first
      // burst stalled the GPU for about 80 ms.
      const thumb = document.createElement('canvas');
      thumb.width = thumb.height = 192;
      button.append(thumb);
      button.disabled = true;
      void orbThumbnail(item.url, thumb);
      button.addEventListener('click', () => openPhoto(index));
      return button;
    });
    orbs.replaceChildren(...nodes);
    scene?.setOrbs(nodes);
  }

  function setData(next, images, local = {}) {
    const old = current;
    const previous = custom;
    custom = { ...custom, ...local };
    current = giftData(next);
    if (current.shape.length) shapeCache = current.shape;
    if (old.language !== current.language) translate();
    if (old.topper !== current.topper || (current.topper === 'custom' && previous.shape !== custom.shape)) scene?.setTopper(current.topper, customShape());
    scene?.setColors(current.colors);
    renderSettings();
    updateSwipeHint();
    updateLetter();
    if (old.background !== current.background || previous.background !== custom.background) void setBackdrop(current.background);
    if ((old.track !== current.track || previous.music !== custom.music) && audio.hasAttribute('src')) void setTrack(current.track, !audio.paused);
    if (images) void updatePhotos(images);
  }

  if (creator) {
    el('gift-palette').addEventListener('change', (event) => {
    const palette = event.target.value;
    const colors = palettes[palette] ?? current.colors;
    updateSettings({ palette, colors });
    scene?.setColors(colors);
  });
  for (const id of ['gift-low', 'gift-high']) el(id).addEventListener('input', () => {
    const colors = [el('gift-low').value, el('gift-high').value];
    updateSettings({ colors, palette: 'custom' });
    scene?.setColors(colors);
  });
  el('gift-ink').addEventListener('change', (event) => {
    if (inks[event.target.value]) updateSettings({ ink: inks[event.target.value] });
    else el('gift-ink-color').click();
  });
  el('gift-ink-color').addEventListener('input', (event) => updateSettings({ ink: event.target.value }));
  el('gift-background').addEventListener('change', (event) => {
    updateSettings({ background: event.target.value });
    void setBackdrop(current.background);
  });
  el('gift-track').addEventListener('change', (event) => {
    updateSettings({ track: event.target.value });
    void setTrack(current.track, !audio.paused);
  });
  el('gift-topper').addEventListener('change', (event) => {
    updateSettings({ topper: event.target.value });
    scene?.setTopper(current.topper, customShape());
  });
  el('dock-toggle').setAttribute('aria-expanded', 'false');
  el('dock-toggle').setAttribute('aria-controls', 'dock-settings');
    el('dock-toggle').addEventListener('click', () => {
      dock.hidden = !dock.hidden;
      el('dock-toggle').setAttribute('aria-expanded', String(!dock.hidden));
    });
  }
  el('play-audio').addEventListener('click', () => {
    announce();
    if (audio.paused) void setTrack(current.track, true);
    else audio.pause();
  });
  audio.addEventListener('play', updateMusic);
  audio.addEventListener('pause', updateMusic);
  audio.addEventListener('error', () => announce('muteError'));
  el('skip-show').addEventListener('click', finishShow);
  el('motion-toggle')?.addEventListener('click', () => {
    const paused = !scene?.paused;
    if (scene) scene.paused = paused;
    const button = el('motion-toggle');
    button.innerHTML = icon(paused ? 'play' : 'pause');
    button.setAttribute('aria-pressed', String(paused));
    setLabel(button, paused ? 'motionPlay' : 'motionPause');
  });
  el('letter-toggle').addEventListener('click', () => revealLetter(root.dataset.card !== 'shown'));
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.dataset.view !== 'studio' && !photoDialog.open && !cameraDialog.open && !guide.dialog.open && root.dataset.card === 'shown') {
      revealLetter(false);
      el('letter-toggle').focus();
    }
  });
  el('replay-show').addEventListener('click', replay);
  el('shape-heart').addEventListener('click', () => changeShape(shape === 'heart' ? 'tree' : 'heart'));
  el('shape-burst').addEventListener('click', () => changeShape(shape === 'cloud' ? 'tree' : 'cloud'));
  el('view-reset').addEventListener('click', () => scene?.resetView());
  el('gesture-toggle').addEventListener('click', () => {
    hintShown = true;
    hideGestureHint();
    if (camera) stopCamera();
    else if (phone && location.protocol !== 'file:') startCamera();
    else cameraDialog.showModal();
  });
  el('start-camera').addEventListener('click', () => {
    cameraDialog.close();
    startCamera();
  });
  el('stop-camera').addEventListener('click', stopCamera);
  root.querySelector('[data-close="gesture-dialog"]').addEventListener('click', () => cameraDialog.close());
  el('memory-close').addEventListener('click', closePhoto);
  el('memory-previous').addEventListener('click', () => openPhoto((selected + media.length - 1) % media.length));
  el('memory-next').addEventListener('click', () => openPhoto((selected + 1) % media.length));
  photoDialog.addEventListener('click', (event) => { if (event.target === photoDialog) closePhoto(); });
  photoDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closePhoto();
  });
  photoDialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') el('memory-previous').click();
    if (event.key === 'ArrowRight') el('memory-next').click();
  });
  photoDialog.addEventListener('close', () => { if (!photoDialog.open) selection.clear(); });
  window.addEventListener('resize', () => {
    if (photoDialog.open && media[selected]) renderPhotoCaption(media[selected].caption);
  });

  // One pointer orbits; two touch pointers pinch to zoom; a quick double tap scatters.
  const canvas = el('gift-world');
  const touches = new Map();
  let pinch, lastTap, touchToggled = -Infinity;
  const spread = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (camera || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY, t0: event.timeStamp });
    pinch = touches.size === 2 ? spread() : undefined;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!scene || camera) return;
    const point = touches.get(event.pointerId);
    if (!point) {
      scene.pointer = (event.offsetX / stage.clientWidth - .5) * 2;
      return;
    }
    const [dx, dy] = [event.clientX - point.x, event.clientY - point.y];
    point.x = event.clientX;
    point.y = event.clientY;
    if (touches.size === 2 && pinch) {
      const next = spread();
      scene.zoomBy(-Math.log(next / pinch) / .00085);
      pinch = next;
    } else if (touches.size === 1) {
      if (phone) {
        // A vertical letter swipe should leave the view where the viewer put it.
        if (Math.abs(point.x - point.x0) > Math.abs(point.y - point.y0)) scene.orbitBy(dx / stage.clientWidth, 0);
      } else scene.orbitBy(dx / stage.clientWidth, dy / stage.clientHeight);
    }
  });
  const release = (event) => {
    const point = touches.get(event.pointerId);
    if (!point) return;
    touches.delete(event.pointerId);
    pinch = undefined;
    if (event.type !== 'pointerup' || event.pointerType !== 'touch' || touches.size) return;
    const moved = Math.hypot(event.clientX - point.x0, event.clientY - point.y0);
    const quick = event.timeStamp - point.t0 < 280;
    if (quick && moved < 14) {
      if (lastTap && event.timeStamp - lastTap.t < 340 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 40) {
        lastTap = undefined;
        touchToggled = event.timeStamp;
        changeShape(shape === 'cloud' ? 'tree' : 'cloud');
      } else lastTap = { t: event.timeStamp, x: event.clientX, y: event.clientY };
    }
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, release);

  // Phones: a vertical swipe anywhere shows (up) or hides (down) the letter.
  if (phone) {
    let swipe;
    swipeHint.addEventListener('click', () => revealLetter(root.dataset.card !== 'shown'));
    root.addEventListener('touchstart', (event) => {
      swipe = !guide.dialog.open && !event.target.closest('dialog, button, .wechat-guide') && event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY, t: event.timeStamp } : undefined;
    }, { passive: true });
    root.addEventListener('touchend', (event) => {
      const touch = event.changedTouches[0];
      if (guide.dialog.open || !swipe || !touch || event.touches.length) return;
      const dx = touch.clientX - swipe.x;
      const dy = touch.clientY - swipe.y;
      const slow = event.timeStamp - swipe.t > 900;
      swipe = undefined;
      if (root.dataset.view === 'studio') return;
      if (slow || Math.abs(dy) < 56 || Math.abs(dy) < Math.abs(dx) * 1.6) return;
      if (['credit', 'dissolve', 'climb'].includes(showStage) || photoDialog.open) return;
      revealLetter(dy < 0);
    }, { passive: true });
  }
  stage.addEventListener('wheel', (event) => {
    if (!scene || event.ctrlKey || event.target.closest('.gift-dock')) return;
    event.preventDefault();
    scene.zoomBy(event.deltaY * (event.deltaMode ? 18 : 1));
  }, { passive: false });
  stage.addEventListener('dblclick', (event) => {
    // Touch browsers also send dblclick after a double tap, which the touch handler already used.
    if (event.timeStamp - touchToggled < 800) return;
    if (!camera && !event.target.closest('button, .gift-dock')) changeShape(shape === 'cloud' ? 'tree' : 'cloud');
  });
  canvas.addEventListener('contextmenu', (event) => {
    if (camera) return;
    event.preventDefault();
    changeShape(shape === 'heart' ? 'tree' : 'heart');
  });
  window.addEventListener('pagehide', stopCamera);

  function preview(active) {
    if (!creator) return;
    root.dataset.view = active ? 'preview' : 'studio';
    root.dataset.card = cardAfter(root.dataset.card, active ? 'intro' : 'edit');
    writingStart = undefined;
    cardRelease.cancel();
    if (!active) letter.finish();
    el('leave-preview').hidden = !active;
    updateSwipeHint();
    if (active) void beginShow();
    else {
      cancelOpening?.();
      finishShow();
      stopCamera();
      setShape('tree');
      audio.pause();
    }
  }

  el('leave-preview')?.addEventListener('click', () => preview(false));
  translate();
  renderSettings();
  updateLetter();
  setShape('tree');
  void setBackdrop(current.background);
  void updatePhotos(current.photos);
  if (!creator) void beginShow();
  // The studio opens on a still tree with no show, so its hint appears shortly after load.
  else setTimeout(() => { if (showStart === undefined) showGestureHint(); }, 1500);
  const fontsReady = loadFonts(assets).then(() => {
    updateLetter();
    if (photoDialog.open && media[selected]) renderPhotoCaption(media[selected].caption);
  });
  requestAnimationFrame(tick);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try {
      scene = new GiftScene(stage, canvas, { ...options.performance, phone, materialPreset });
      scene.photoViewer = viewer;
      scene.setTopper(current.topper, customShape());
      scene.setColors(current.colors, true);
      scene.setBackground(current.background);
      scene.setState(shape);
      scene.setOrbs([...orbs.children]);
      if (showStart !== undefined) scene.replay(showStart);
      if (options.profile) options.profile(scene);
    } catch (error) {
      console.warn(error);
      el('stage-error').hidden = false;
    }
  }));

  return {
    preview, setData, setMedians(value) { medians = value; updateLetter(); }, fontsReady,
    get data() { return current; },
  };
}
