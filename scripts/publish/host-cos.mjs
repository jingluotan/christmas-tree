// Tencent Cloud COS host (planned for after ICP filing, served from the maker's own domain).
// Each gift becomes the prefix <id>/ in the bucket, so publish and unpublish touch only that gift.
// Fill gift-host.json "cos" (bucket, region, domain) and implement upload/delete with the COS SDK
// (npm i cos-nodejs-sdk-v5; credentials from the COS_SECRET_ID / COS_SECRET_KEY environment variables).
export function cosHost(config) {
  const { bucket, region, domain } = config.cos ?? {};
  const missing = () => new Error('The COS host is not set up yet. Set "provider": "cloudflare" in gift-host.json, or finish scripts/publish/host-cos.mjs.');
  return {
    name: 'cos',
    describe: () => `Tencent Cloud COS bucket ${bucket || '(not set)'} in ${region || '(no region)'}`,
    urlFor: (id) => `https://${domain || 'gifts.example.com'}/${id}/`,
    login() { throw missing(); },
    stage() { throw missing(); },
    publish() { throw missing(); },
    unstage() {},
    unpublish() { throw missing(); },
  };
}
