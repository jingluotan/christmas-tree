// One in-flight frame. Only the current backend may deliver or schedule retries.
const log = (message) => globalThis.everlightLog?.(`camera: ${message}`);
const stopTracks = (stream) => stream?.getTracks().forEach((track) => track.stop());

export class CameraSession {
  constructor(video, resolveSource, onState, onHands, lite = false) {
    Object.assign(this, { video, resolveSource, onState, onHands, lite });
    this.backend = 'permission';
    this.generation = 0;
    this.lastFrame = -Infinity;
    this.closed = false;
    this.pending = false;
  }

  async start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return this.fail('cameraUnsupported');
    const video = this.video;
    // Set both the properties and attributes before assigning the stream on WebKit.
    video.defaultMuted = video.muted = video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: this.lite
          ? { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 }, facingMode: 'user' }
          : { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });
    } catch (error) {
      const denied = error.name === 'NotAllowedError' || error.name === 'SecurityError';
      log(denied ? 'permission denied' : 'capture unavailable');
      return this.fail(denied ? 'cameraDenied' : 'cameraUnavailable');
    }
    if (this.closed) return stopTracks(stream);
    this.stream = stream;
    this.track = stream.getVideoTracks()[0];
    if (!this.track || this.track.readyState === 'ended') return this.fail('cameraUnavailable');
    this.ended = () => this.fail('cameraUnavailable');
    this.track.addEventListener('ended', this.ended, { once: true });
    this.backend = 'playback';
    this.timer = setTimeout(() => this.fail('cameraUnavailable'), 15000);
    try {
      video.srcObject = stream;
      await video.play();
    } catch {
      return this.fail('cameraUnavailable');
    }
    if (this.closed) return;
    log('video playing');
    this.backend = 'assets';
    try {
      this.source = await this.resolveSource();
    } catch {
      return this.fail('cameraModelError');
    }
    if (this.closed) return;
    const models = this.source.models;
    // A failed SIMD module must not poison the next attempt. Workers get a fresh global.
    this.attempts = [];
    if (typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
      for (const model of models) this.attempts.push({ thread: 'worker', model });
    }
    for (const model of models) this.attempts.push({ thread: 'main', model });
    this.nextBackend();
  }

  releaseBackend() {
    ++this.generation;
    clearTimeout(this.timer);
    clearInterval(this.watch);
    if (this.visibility) document.removeEventListener('visibilitychange', this.visibility);
    this.visibility = undefined;
    if (this.callback != null) {
      try { this.video.cancelVideoFrameCallback?.(this.callback); } catch { /* stream already detached */ }
    }
    this.callback = null;
    this.worker?.terminate();
    this.worker = undefined;
    try { this.detector?.close(); } catch { /* a failed WebGL context may already be gone */ }
    this.detector = undefined;
    this.pending = false;
  }

  async nextBackend(reason) {
    if (this.closed) return;
    this.releaseBackend();
    if (reason) {
      this.recovery = reason;
      log(`retry after ${reason}`);
      this.ready = false;
      this.onReset?.();
    }
    const attempt = this.attempts.shift();
    if (!attempt) return this.fail('cameraModelError');
    const { thread, model } = attempt;
    const generation = this.generation;
    const active = () => this.generation === generation;
    const retry = (why) => { if (active()) void this.nextBackend(why); };
    const name = `${thread}/${model.simd ? 'SIMD' : 'nosimd'}`;
    this.backend = 'loading ' + name;
    this.timer = setTimeout(() => retry('model timeout'), thread === 'worker' ? 12000 : 20000);
    const ready = () => {
      clearTimeout(this.timer);
      this.backend = name;
      log(`model ready ${name}`);
      this.startFrames();
    };
    try {
      if (thread === 'main') {
        const { createHandDetector } = await import('./hand-model.js');
        if (!active()) return;
        const detector = await createHandDetector(model, document.createElement('canvas'));
        if (!active()) return detector.close();
        this.detector = detector;
        ready();
        return;
      }
      const worker = this.worker = new Worker(this.source.worker);
      worker.addEventListener('error', () => retry('worker error'));
      worker.addEventListener('messageerror', () => retry('worker message'));
      worker.addEventListener('message', ({ data }) => {
        if (!active()) return;
        if (data.type === 'ready') ready();
        else if (data.type === 'frame' && this.pending && data.time === this.lastFrame) {
          clearTimeout(this.timer);
          this.pending = false;
          this.deliver(data.hands, data.time, data.ms);
        } else if (data.type === 'error') retry(data.phase === 'init' ? 'worker init' : 'worker frame');
      });
      worker.postMessage({ type: 'init', assets: model });
    } catch {
      retry(`${thread} init`);
    }
  }

  deliver(hands, time, ms) {
    const received = performance.now();
    const latency = received - time;
    const stale = latency >= 900 || document.hidden || time < this.resumeAt;
    this.onStats?.({ hands, ms, latency, stale });
    if (stale) {
      if (!document.hidden && ++this.staleCount >= 3) void this.nextBackend('late frames');
      return;
    }
    this.staleCount = 0;
    if (!this.ready) {
      this.ready = true;
      log('first inference result');
      this.onState('ready');
    }
    // Expiry runs on the display clock. Using capture time here subtracts the entire
    // inference latency from the time the tracker can wait for its next sample.
    this.onHands(hands, received);
  }

  startFrames() {
    const video = this.video;
    const generation = this.generation;
    const active = () => generation === this.generation;
    let callbackAt = performance.now();
    let progressAt = callbackAt;
    let attemptedPlay = false;
    let previousTime = -1;
    let decoded = -1;
    this.staleCount = 0;
    this.resumeAt = 0;
    const interval = this.lite || this.detector || this.backend.endsWith('nosimd') ? 80 : 32;
    const sample = (now, fromVideo) => {
      if (document.hidden) {
        progressAt = this.resumeAt = now;
        return;
      }
      const time = video.currentTime;
      if (video.readyState < 2 || !video.videoWidth || !video.videoHeight || video.paused || this.track.muted
          || !Number.isFinite(time) || time === previousTime) return;
      let total;
      try { total = video.getVideoPlaybackQuality?.()?.totalVideoFrames; } catch { /* media clock only */ }
      // Prefer compositor notifications. If they stop arriving, check decoded frames
      // independently. Some WebKit streams only expose the media clock.
      if (!fromVideo && total && decoded === total) return;
      previousTime = time;
      decoded = total;
      progressAt = now;
      attemptedPlay = false;
      this.onCapture?.(this.pending, fromVideo);
      if (!this.pending && now - this.lastFrame >= interval) this.processFrame(now);
    };
    let hasCallback = typeof video.requestVideoFrameCallback === 'function';
    const schedule = () => {
      try { this.callback = video.requestVideoFrameCallback(frame); } catch { hasCallback = false; }
    };
    const frame = () => {
      if (!active()) return;
      callbackAt = performance.now();
      sample(callbackAt, true);
      if (active()) schedule();
    };
    if (hasCallback) schedule();
    this.visibility = () => {
      progressAt = this.resumeAt = performance.now();
      this.onPause?.();
    };
    document.addEventListener('visibilitychange', this.visibility);
    this.watch = setInterval(() => {
      if (!active()) return;
      const now = performance.now();
      if (document.hidden || !hasCallback || now - callbackAt > 600) sample(now, false);
      if (!active() || document.hidden || this.pending) return;
      if (now - progressAt > 6000) return this.fail('cameraUnavailable');
      if (now - progressAt > 1800 && !attemptedPlay) {
        attemptedPlay = true;
        log('playback stalled, retrying play');
        void video.play().catch(() => { if (active()) this.fail('cameraUnavailable'); });
      }
    }, hasCallback ? 100 : Math.min(interval, 50));
  }

  processFrame(now) {
    this.lastFrame = now;
    if (this.detector) {
      try {
        const { landmarks } = this.detector.detectForVideo(this.video, now);
        this.deliver(landmarks, now, performance.now() - now);
      } catch {
        void this.nextBackend('main frame');
      }
      return;
    }
    this.pending = true;
    this.timer = setTimeout(() => this.nextBackend('frame timeout'), 5000);
    void this.sendFrame(this.worker, now);
  }

  async sendFrame(worker, time) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(this.video);
      if (this.closed || this.worker !== worker) return;
      worker.postMessage({ type: 'frame', bitmap, time }, [bitmap]);
      bitmap = undefined; // The worker now owns it, including on inference failure.
    } catch {
      if (this.worker === worker) {
        this.attempts = this.attempts.filter(({ thread }) => thread === 'main');
        void this.nextBackend('bitmap transfer');
      }
    } finally {
      bitmap?.close();
    }
  }

  fail(key) {
    if (this.closed) return;
    this.stop();
    this.onState(key);
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    this.releaseBackend();
    this.track?.removeEventListener('ended', this.ended);
    stopTracks(this.stream);
    if (this.stream && this.video.srcObject === this.stream) {
      this.video.pause();
      this.video.srcObject = null;
    }
    this.stream = this.track = undefined;
  }
}
