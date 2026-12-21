import { classifyHand, pinchSpan, scoreHand } from './gestures.js';

function rendererName(scene) {
  try {
    const gl = scene?.renderer.getContext();
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || 'unavailable';
  } catch { return 'unavailable'; }
}

function counters() {
  return { since: performance.now(), captured: 0, busy: 0, polled: 0, frames: 0, stale: 0,
    hands: 0, handFrames: 0, ms: 0, latency: 0, poses: new Map(), events: new Set(), scores: null, span: null };
}

export function gestureDiagnostics(root, inspect) {
  let panel, timer, counts, session;
  if (new URLSearchParams(location.search).get('debug') === '1') {
    panel = document.createElement('div');
    panel.id = 'gesture-debug';
    panel.textContent = `Camera off · secure ${window.isSecureContext} · getUserMedia ${!!navigator.mediaDevices?.getUserMedia}\n${navigator.userAgent}`;
    root.append(panel);
  }

  function report(state) {
    const { scene, mode } = inspect();
    const { video, backend, pending, recovery } = session;
    const c = counts;
    const seconds = Math.max(.001, (performance.now() - c.since) / 1000);
    const fps = (frames) => +(frames / seconds).toFixed(1);
    const [top, best] = [...c.poses].sort((a, b) => b[1].count - a[1].count)[0] || ['–', { count: 0, score: 0 }];
    const s = {
      state, backend, recovery, pending, mode, scene: scene?.state || 'unavailable',
      weights: scene?.weights.toArray().map((v) => +v.toFixed(2)),
      captureFps: fps(c.captured), fps: fps(c.frames), busy: c.busy, polled: c.polled, stale: c.stale,
      inferMs: Math.round(c.ms / (c.frames || 1)), latencyMs: Math.round(c.latency / (c.frames || 1)),
      hands: c.hands, handFrames: c.handFrames, frames: c.frames, top, topCount: best.count,
      score: +(best.score / (best.count || 1)).toFixed(2), events: [...c.events],
      scores: c.scores, pinchSpan: c.span, scale: scene ? +scene.scaleTarget.toFixed(2) : null,
    };
    const stats = window.everlightGestureStats;
    stats.last = s;
    const env = stats.environment;
    if (env.renderer === 'unavailable') env.renderer = rendererName(scene);
    const lines = [
      `${state} · ${backend} · SIMD ${env.simd}${recovery ? ' · retry ' + recovery : ''}`,
      `video ${video.videoWidth}×${video.videoHeight} t=${video.currentTime.toFixed(1)} ready=${video.readyState} ${video.paused ? 'paused' : ''}`,
      `capture ${s.captureFps} fps (poll ${s.polled}, busy ${s.busy}) · infer ${s.fps} fps ${pending ? 'pending' : ''}`,
      `infer ${s.inferMs} ms · latency ${s.latencyMs} ms · stale ${s.stale}`,
      `hands ${c.hands} · seen ${c.handFrames}/${c.frames} · ${top} ×${s.topCount} score ${s.score}`,
      // Latest single-hand geometry scores for every pose; above 0.5 is a match.
      `scores ${s.scores ? Object.entries(s.scores).map(([pose, v]) => `${pose} ${v.toFixed(2)}`).join(' · ') : '–'}`,
      `pinch gap ${s.pinchSpan ?? '–'} · scale ${s.scale ?? '–'}`,
      `events [${s.events.join(' ')}] · ${mode} · scene ${s.scene} [${s.weights || ''}]`,
      `WebGL ${env.renderer}`, `UA ${env.userAgent}`,
    ];
    if (panel) panel.textContent = lines.join('\n');
    window.everlightLog?.('gestures: ' + lines.join(' | '));
    counts = counters();
  }

  return {
    enabled: Boolean(panel),
    start(camera, simd) {
      if (!panel && !window.everlightLog) return;
      session = camera;
      counts = counters();
      window.everlightGestureStats = { environment: { simd, renderer: rendererName(inspect().scene), userAgent: navigator.userAgent } };
      camera.onCapture = (busy, fromVideo) => {
        counts.captured++;
        if (busy) counts.busy++;
        if (!fromVideo) counts.polled++;
      };
      camera.onStats = ({ hands, ms, latency, stale }) => {
        counts.frames++;
        counts.ms += ms;
        counts.latency += latency;
        if (stale) counts.stale++;
        counts.hands = hands.length;
        if (hands.length) counts.handFrames++;
        const match = hands.length === 1 && classifyHand(hands[0]);
        if (hands.length === 1) {
          counts.scores = scoreHand(hands[0]);
          counts.span = +pinchSpan(hands[0]).toFixed(2);
        }
        const pose = match?.pose ?? (hands.length === 2 ? 'two-hands' : hands.length ? 'none' : 'no-hand');
        const item = counts.poses.get(pose) || { count: 0, score: 0 };
        item.count++;
        item.score += match?.score ?? 0;
        counts.poses.set(pose, item);
      };
      report('starting');
      // Independent of result delivery, so a dead worker or a stalled video still reports.
      timer = setInterval(() => report(root.dataset.camera), 1000);
    },
    event(name) { counts?.events.add(name); },
    stop(state) {
      clearInterval(timer);
      if (session) report(state);
      session = counts = undefined;
    },
  };
}
