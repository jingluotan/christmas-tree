import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { indexPage } from '../src/gift-page.js';

// Exercise the actual bootstrap that must work even if the entire bundle is missing.
function page(protocol = 'https:', ready = false, lang = 'zh') {
  const html = indexPage(lang);
  const events = {};
  const elements = Object.fromEntries([...html.matchAll(/<[^>]* id="([^"]+)"[^>]*>/g)].map(([tag, id]) =>
    [id, { id, hidden: tag.includes('hidden'), setAttribute(name, value) { this[name] = value; },
      addEventListener(type, callback) { this[type] = callback; } }]));
  elements.app.hasAttribute = () => ready;
  elements['gift-css'].sheet = {};
  let refreshes = 0;
  const window = { addEventListener(type, callback) { events[type] = callback; } };
  const [, nonce, script] = html.match(/<script nonce="(\w+)">([\s\S]*?)<\/script>/);
  assert.ok(html.includes("'nonce-" + nonce + "'"));
  assert.doesNotMatch(html.match(/<noscript>(.*?)<\/noscript>/)[1], /ZIP|解压/);
  runInNewContext(script, {
    window, addEventListener: window.addEventListener,
    location: { protocol, reload() { refreshes++; } },
    document: { getElementById: id => elements[id] },
  });
  return { html, events, elements, refreshes: () => refreshes };
}

test('missing boot resources offer a bilingual web retry, script exceptions suggest a newer browser', () => {
  for (const protocol of ['http:', 'https:']) {
    for (const target of [{ tagName: 'SCRIPT', src: 'runtime.js' }, {}]) {
      const { html, events, elements, refreshes } = page(protocol);
      events.error({ target });
      events.DOMContentLoaded();
      const network = !!target.src;
      assert.equal(elements['extract-notice'].hidden, true);
      assert.equal(elements['network-notice'].hidden, !network);
      assert.equal(elements['browser-notice'].hidden, network);
      assert.equal(elements['refresh-gift'].hidden, !network);
      if (network) elements['refresh-gift'].click();
      assert.equal(refreshes(), Number(network));
      assert.match(html, /请检查网络后刷新/);
      assert.match(html, /Please open in the latest Chrome, Edge or Safari/);
    }
  }
});

test('stylesheet errors take priority even when Chrome exposes a sheet and the runtime mounts', () => {
  const { events, elements } = page('https:', true);
  events.error({ target: elements['gift-css'] });
  assert.equal(elements['gift-css']['data-failed'], '');
  events.DOMContentLoaded();
  assert.equal(elements.app.hidden, true);
  assert.equal(elements['network-notice'].hidden, false);
});

test('a failed web photo leaves the tree usable, while a broken file gift asks for extraction', () => {
  for (const protocol of ['https:', 'file:']) {
    const { events, elements } = page(protocol, true, 'en');
    events.error({ target: { tagName: 'IMG' } });
    events.DOMContentLoaded();
    assert.equal(elements['load-notice'].hidden, true);
    events['everlight:incomplete']();
    assert.equal(elements.app.hidden, protocol === 'file:');
    assert.equal(elements['extract-notice'].hidden, protocol !== 'file:');
    if (protocol === 'https:') {
      elements['dismiss-notice'].click();
      events['everlight:incomplete']();
      assert.equal(elements['load-notice'].hidden, true);
    }
  }
  const { events, elements } = page('file:');
  events.DOMContentLoaded();
  assert.equal(elements['extract-notice'].hidden, false);
  assert.equal(elements['refresh-gift'].hidden, true);
});
