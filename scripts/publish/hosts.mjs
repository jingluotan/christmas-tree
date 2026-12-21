import { cloudflareHost } from './host-cloudflare.mjs';
import { cosHost } from './host-cos.mjs';
import { hostConfig } from './store.mjs';

// Swap the host by changing "provider" in gift-host.json; every host offers the same methods.
const providers = { cloudflare: cloudflareHost, cos: cosHost };

export function giftHost(config = hostConfig()) {
  const make = providers[config.provider];
  if (!make) throw new Error(`Unknown gift host "${config.provider}" in gift-host.json.`);
  return { host: make(config), config };
}
