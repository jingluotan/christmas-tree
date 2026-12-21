export function profileOptions() {
  const params = new URLSearchParams(location.search);
  if (params.get('profile') !== '1' && !window.__everlightProfile) return {};
  return {
    performance: {
      fixedCount: params.get('tier') === '1m' ? 1_000_000 : window.__everlightProfile?.fixedCount,
      simulatedFrameCost: params.get('tier') === 'lower' ? 21 : window.__everlightProfile?.simulatedFrameCost,
    },
    profile: (scene) => { window.__everlightScene = scene; },
  };
}
