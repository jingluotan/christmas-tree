import { folderAssets, fontPaths } from './assets.js';
import { backdrops, giftData } from './gift-data.js';
import { mountGift } from './gift-view.js';
import { profileOptions } from './profile.js';

const payload = window.everlightGift;
delete window.everlightGift;
const medians = window.everlightStrokeMedians;
delete window.everlightStrokeMedians;
const root = document.getElementById('app');

if (payload?.card && payload.folderPaths && medians && document.querySelector('#gift-css:not([data-failed])')?.sheet &&
    Object.values(fontPaths).every((path) => payload.fonts?.[path])) {
  const assets = folderAssets(payload.fonts, payload.folderPaths);
  const card = giftData(payload.card);
  const background = payload.folderPaths['custom-background'] ? assets.url('custom-background') : undefined;
  const music = payload.folderPaths['custom-music'] ? assets.url('custom-music') : undefined;
  mountGift(root, card, assets, {
    custom: { background, music }, medians, autoplay: true, hosted: Boolean(payload.hosted), ...profileOptions(),
  });
  root.setAttribute('data-gift-ready', '');

  // A local HTML file cannot fetch its siblings in some browsers. An image
  // probe works in both modes, including when a ZIP tool extracted HTML alone.
  const artwork = card.background === 'custom' ? background : assets.url(backdrops[card.background]);
  const requiredImages = [artwork, ...card.photos.map((photo) => assets.url(photo))];
  for (const url of requiredImages) {
    void Promise.resolve(url).then((source) => {
      const image = new Image();
      image.onerror = () => window.dispatchEvent(new Event('everlight:incomplete'));
      image.src = source;
    });
  }

  if (!payload.hosted && location.protocol === 'http:' && location.hostname === '127.0.0.1') {
    // The local launcher serves this gift for as long as the page sends heartbeats, and
    // writes anything sent to _log into launcher.log beside the gift for troubleshooting.
    const send = (path, body) => {
      if (navigator.sendBeacon?.(path, body)) return;
      void fetch(path, { method: 'POST', body, cache: 'no-store', keepalive: true }).catch(() => {});
    };
    window.everlightLog = (message) => send('./_log', String(message).slice(0, 2000));
    window.everlightLog(`opened ${navigator.userAgent}`);
    // URLs and exception text can contain the launcher path or private gift data.
    addEventListener('error', (event) => window.everlightLog(`script error at line ${event.lineno}`));
    addEventListener('unhandledrejection', () => window.everlightLog('unhandled promise rejection'));
    let timer, closing = false;
    const beat = () => { if (!closing) send('./_alive', document.hidden ? 'hidden' : 'visible'); };
    const resume = () => {
      closing = false;
      clearInterval(timer);
      beat();
      timer = setInterval(beat, 5_000);
    };
    window.addEventListener('pageshow', resume);
    window.addEventListener('pagehide', () => {
      clearInterval(timer);
      closing = true;
      send('./_alive', 'bye');
    });
    document.addEventListener('visibilitychange', beat);
    resume();
  }
}
