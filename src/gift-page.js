export function indexPage(language) {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const bilingual = (en, zh) => {
    const first = '<p lang="en">' + en + '</p>';
    const second = '<p lang="zh-CN">' + zh + '</p>';
    return language === 'zh' ? second + first : first + second;
  };
  // Keep the inline bootstrap independent of the bundle and its modern JS syntax.
  return `<!doctype html>
<html lang="${language === 'zh' ? 'zh-CN' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="dark">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file: 'nonce-${nonce}' 'wasm-unsafe-eval'; style-src 'self' file: 'unsafe-inline'; img-src 'self' file: blob: data:; font-src blob:; media-src 'self' file: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'">
  <title>Everlight</title>
  <style>
    #load-notice { position:fixed; inset:0; z-index:100; overflow:auto; padding:14vh 24px 2rem; text-align:center;
      color:#fae6ce; background:#1e1421; font:1rem/1.55 system-ui,sans-serif; }
    #load-notice [hidden], #load-notice[hidden] { display:none; }
    #load-notice h1 { font:italic 2.3rem Georgia,serif; color:#ffdda8; }
    #load-notice p { max-width:34rem; margin:.6rem auto; }
    #load-notice p + p { color:#d7bdc9; font-size:.9em; }
    #load-notice button { margin:.7rem .25rem 0; padding:.6rem 1rem; background:#ffdda8; color:#301f29;
      border-radius:2rem; border:1px solid #ffdda8; cursor:pointer; font:inherit; }
    #load-notice.partial { inset:auto 12px 15% 12px; margin:auto; max-width:28rem; padding:.7rem; border-radius:1rem;
      box-shadow:0 4px 24px #0006; font-size:.9rem; }
    #load-notice.partial h1 { display:none; }
    #load-notice #dismiss-notice { background:transparent; color:inherit; }
  </style>
  <script nonce="${nonce}">
    (function () {
      var local = location.protocol === 'file:';
      var missing = false;
      var shown = false;
      function byId(id) { return document.getElementById(id); }
      function show(network, partial) {
        if (shown) return;
        shown = true;
        var notice = byId('load-notice');
        var message = local ? 'extract-notice' : partial ? 'image-notice' : network ? 'network-notice' : 'browser-notice';
        byId(message).hidden = false;
        if (network && !local) {
          byId('refresh-gift').hidden = false;
          byId('refresh-gift').addEventListener('click', function () { location.reload(); });
        }
        if (partial && !local) {
          notice.className = 'partial';
          byId('dismiss-notice').hidden = false;
          byId('dismiss-notice').addEventListener('click', function () { notice.hidden = true; });
        } else {
          byId('app').hidden = true;
        }
        notice.hidden = false;
      }
      // Capture non-bubbling resource errors before parsing any required tags.
      window.addEventListener('error', function (event) {
        var target = event.target;
        if (!target) return;
        if (target.id === 'gift-css') {
          // A failed stylesheet can still expose a CSSStyleSheet in Chromium.
          target.setAttribute('data-failed', '');
          missing = true;
        } else if (target.tagName === 'SCRIPT' && target.src) missing = true;
      }, true);
      window.addEventListener('DOMContentLoaded', function () {
        if (missing || !byId('gift-css').sheet) show(true, false);
        else if (!byId('app').hasAttribute('data-gift-ready')) show(false, false);
      });
      window.addEventListener('everlight:incomplete', function () { show(true, true); });
    }());
  </script>
  <link rel="icon" href="./art/favicon.svg" type="image/svg+xml">
  <link id="gift-css" rel="stylesheet" href="./assets/gift.css">
  <script defer src="./assets/card-data.js"></script>
  <script defer src="./assets/stroke-data.js"></script>
  <script defer src="./assets/runtime.js"></script>
</head>
<body style="background:#1e1421;color:#fae6ce">
  <main id="load-notice" hidden role="alert">
    <h1>Everlight</h1>
    <div id="extract-notice" hidden>${bilingual('Extract the entire ZIP first. Open the extracted Everlight folder and keep all its files together.', '请先完整解压 ZIP 压缩包。打开解压后的 Everlight 文件夹，并将所有文件放在一起。')}</div>
    <div id="network-notice" hidden>${bilingual('Could not load, check your connection and refresh.', '加载失败，请检查网络后刷新。')}</div>
    <div id="browser-notice" hidden>${bilingual('Please open in the latest Chrome, Edge or Safari.', '请用最新版 Chrome / Edge / Safari 打开。')}</div>
    <div id="image-notice" hidden>${bilingual('Some images could not load. Refresh to retry or keep viewing the gift.', '部分图片加载失败。请刷新重试，或继续查看礼物。')}</div>
    <button id="refresh-gift" hidden>${language === 'zh' ? '刷新 / Refresh' : 'Refresh / 刷新'}</button>
    <button id="dismiss-notice" hidden>${language === 'zh' ? '继续 / Continue' : 'Continue / 继续'}</button>
  </main>
  <div id="app"></div>
  <noscript>Enable JavaScript to open Everlight. 请启用 JavaScript 以打开礼物。</noscript>
</body>
</html>
`;
}
