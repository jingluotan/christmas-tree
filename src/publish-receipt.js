export function readPublication(receipt) {
  if (receipt?.kind !== 'everlight-publication' || receipt.version !== 1) throw new Error('Unknown receipt');
  const url = new URL(receipt.url);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash
    // Each publisher chooses a project name. Accept one production label, never a preview subdomain.
    || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.pages\.dev$/u.test(url.hostname)
    || !/^\/[a-z0-9]{20}\/$/u.test(url.pathname)) throw new Error('Unknown gift URL');
  return url.href;
}
