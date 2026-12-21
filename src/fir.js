// A wide, graceful snow-laden noble fir matching Option-B proportions (~1:1 width-to-height cone).
// Branches extend outward on a gentle arc and droop softly at the feathered tips.
// The lowest feathery tier frames cleanly above/around the clustered base gifts; the dark trunk anchors to GROUND.
export const TIERS = 10;
export const GROUND = -3.43;

// Height where whorl i leaves the trunk, its reach, and how far its tips hang below that point.
export function tier(i) {
  const t = Math.min(1, Math.max(0, i / (TIERS - 1)));
  // Wide noble fir base (reach ~3.00 at t=0), lowest feathery tier lifts cleanly above the gift tops.
  const reach = 2.98 * (1 - t) ** 1.04 + .09;
  return { attach: -2.02 + 5.10 * t ** .97 + .13 * (1 - t) ** 4, reach,
    droop: .09 + .165 * reach, branches: 13 - Math.floor(i * .7) };
}

// Point u (0 trunk, 1 tip) along a branch of whorl i at the given angle.
export function boughPoint(i, u, angle) {
  const { attach, reach, droop } = tier(i);
  const curl = Math.max(0, (u - .68) / .32);
  const r = reach * u;
  const y = attach - droop * (.08 * u + .58 * u ** 1.95 + .34 * curl * curl);
  return [Math.cos(angle) * r, y, Math.sin(angle) * r];
}

export const firShader = `
  const float TIERS = ${TIERS}.;
  vec3 tierShape(float i) {
    float t = clamp(i / (TIERS - 1.), 0., 1.);
    float reach = 2.98 * pow(1. - t, 1.04) + .09;
    return vec3(-2.02 + 5.10 * pow(t, .97) + .13 * pow(1. - t, 4.), reach, .09 + .165 * reach);
  }
  // Radius and height of point u along a branch at continuous level i:
  // wide gentle outward sweep with delicate downward-drooping feathered tip.
  vec2 bough(float i, float u) {
    vec3 s = tierShape(i);
    float curl = max(0., (u - .68) / .32);
    return vec2(s.y * u, s.x - s.z * (.08 * u + .58 * pow(max(u, 0.), 1.95) + .34 * curl * curl));
  }`;
