const DURATION = 700;
const mix = (a, b, t) => a * (1 - t) + b * t;
const interpolateOrb = (a, b, t) => ({
  x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), scale: mix(a.scale, b.scale, t),
  tilt: mix(a.tilt, b.tilt, t), opacity: mix(a.opacity, b.opacity, t),
});

export class PhotoFlight {
  constructor(reduced = false) {
    this.reduced = reduced;
    this.phase = 'closed';
    this.amount = 0;
  }

  open(orb, now) {
    this.origin = { ...orb };
    this.start = now;
    this.amount = 0;
    this.phase = 'opening';
  }

  close(now) {
    if (this.phase !== 'open' && this.phase !== 'opening') return;
    this.start = now;
    this.departure = this.amount;
    this.phase = 'closing';
  }

  sample(now, live) {
    let orb = this.origin;
    if (this.phase === 'opening') {
      const t = this.progress(now, DURATION);
      this.amount = 1 - (1 - t) ** 3;
      if (t === 1) this.phase = 'open';
    } else if (this.phase === 'closing') {
      const t = this.progress(now, DURATION * this.departure);
      const ease = t * t * (3 - 2 * t);
      // If interrupted, start exactly on the displayed frame before taking up the live track.
      orb = this.departure === 1 ? live : interpolateOrb(this.origin, live, ease);
      this.amount = this.departure * (1 - ease);
      if (t === 1) this.phase = 'closed';
    }
    return { orb, amount: this.amount };
  }

  progress(now, duration) {
    return this.reduced || !duration ? 1 : Math.min(1, Math.max(0, (now - this.start) / duration));
  }
}

// Keep the photo centred, shifting up only on short screens to clear the controls.
export function photoSize(w, h, ratio) {
  const height = Math.min(h * .66, Math.max(1, h - 154), Math.min(w - 44, 920) / ratio);
  return { width: height * ratio, height, x: w / 2, y: Math.min(h / 2, h - 124 - height / 2) };
}

// The orb is 90px square with an 8px mat. Reveal the full image from its centre crop.
export function photoFrame({ orb, amount }, target) {
  const innerWidth = mix(74 * orb.scale, target.width, amount);
  const innerHeight = mix(74 * orb.scale, target.height, amount);
  return {
    x: mix(orb.x, target.x, amount), y: mix(orb.y, target.y, amount),
    tilt: mix(orb.tilt, 0, amount), opacity: mix(orb.opacity, 1, Math.min(1, amount * 4)),
    outerWidth: mix(90 * orb.scale, target.width + 16, amount),
    outerHeight: mix(90 * orb.scale, target.height + 16, amount),
    innerWidth, innerHeight,
  };
}
