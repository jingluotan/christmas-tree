import { PhotoFlight, photoFrame, photoSize } from './photo-flight.js';

// The dialog stays in the top layer for the whole round trip. Its own backdrop is
// transparent so that both the dim and the moving print can fade from the first frame.
export function createPhotoViewer(dialog, orbs, reduced) {
  const flight = new PhotoFlight(reduced);
  const print = dialog.querySelector('figure');
  const mat = dialog.querySelector('.memory-mat');
  const crop = dialog.querySelector('.memory-crop');
  const shade = dialog.querySelector('.memory-shade');
  const footer = dialog.querySelector('.memory-footer');
  let orb, image, size, offset;

  function layout() {
    if (!dialog.open) return;
    offset = orbs.getBoundingClientRect();
    size = photoSize(dialog.clientWidth, dialog.clientHeight, image.naturalWidth / image.naturalHeight);
    print.style.width = size.width + 'px';
    print.style.height = size.height + 'px';
    footer.style.top = (size.y + size.height / 2 + 8) + 'px';
  }

  function anchor() {
    return {
      x: offset.left + orb.x, y: offset.top + orb.y, tilt: orb.tilt,
      scale: orb.scale, opacity: orb.opacity,
    };
  }

  function paint(sample) {
    const f = photoFrame(sample, size);
    const { width, height } = size;
    const sx = f.innerWidth / width;
    const sy = f.innerHeight / height;
    // Scale the mask and counter-scale the photo. Only the centre crop changes,
    // never the aspect ratio, even for a panorama flying out of a square thumbnail.
    const cover = Math.max(sx, sy);
    print.style.transform = `translate3d(${f.x - width / 2}px,${f.y - height / 2}px,0) perspective(450px) rotateY(${f.tilt}deg)`;
    mat.style.transform = `scale(${f.outerWidth / (width + 16)},${f.outerHeight / (height + 16)})`;
    crop.style.transform = `scale(${sx},${sy})`;
    image.style.transform = `scale(${cover / sx},${cover / sy})`;
    print.style.opacity = f.opacity;
    shade.style.opacity = sample.amount;
  }

  function dismiss() {
    orb?.button.classList.remove('in-flight');
    orb = image = null;
    delete dialog.dataset.flight;
    dialog.close();
  }

  function centre() {
    paint({ orb: { ...size, tilt: 0, opacity: 1, scale: 1 }, amount: 1 });
  }

  // GiftScene calls this immediately after positioning this frame's carousel.
  function frame(now) {
    if (!orb || flight.phase === 'open' || flight.phase === 'closed') return;
    const sample = flight.sample(now, anchor());
    if (flight.phase === 'closed') return dismiss();
    paint(sample);
    if (flight.phase === 'open') dialog.dataset.flight = 'open';
  }

  function show(next, decoded, byHand) {
    const switching = dialog.open;
    orb?.button.classList.remove('in-flight');
    orb = next;
    image = decoded;
    const bright = byHand || orb?.button.matches(':hover, :focus-visible, .targeted');
    if (!switching) dialog.showModal();
    layout();
    orb?.button.classList.add('in-flight');
    if (!orb?.scale || switching) {
      // Navigation inside the viewer keeps the viewer open, changing the return destination.
      centre();
      dialog.dataset.flight = 'open';
      return;
    }
    const start = anchor();
    if (bright) start.opacity = 1;
    const now = performance.now();
    flight.open(start, now);
    dialog.dataset.flight = 'opening';
    frame(now);
  }

  function close() {
    if (!dialog.open || flight.phase === 'closing') return;
    if (!orb?.scale || flight.phase === 'closed') return dismiss();
    const now = performance.now();
    flight.close(now);
    dialog.dataset.flight = 'closing';
    frame(now);
  }

  window.addEventListener('resize', () => {
    if (!dialog.open) return;
    layout();
    if (dialog.dataset.flight === 'open') centre();
  });
  window.addEventListener('scroll', () => {
    if (dialog.open) offset = orbs.getBoundingClientRect();
  }, { passive: true });
  return {
    show, close, dismiss, frame,
    get settled() { return dialog.dataset.flight === 'open'; },
    get flying() { return dialog.dataset.flight === 'opening' || dialog.dataset.flight === 'closing'; },
  };
}
