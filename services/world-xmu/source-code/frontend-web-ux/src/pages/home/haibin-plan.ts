import type { map } from "./geography";

// Estimated beneath the tree canopy between OSM 127162453 and the Arts court.
// The synthetic ID keeps this road distinct from the surveyed OSM ways.
export const artsApproach: (typeof map.roads)[number] = [
  -301,
  5.4,
  0,
  [
    [354.8, 334.3],
    [368, 340],
    [381, 352],
    [398, 364],
    [413, 375],
    [427, 389],
    [440, 396],
    [448, 405],
  ],
];

// North-facing entrance of the dining hall, parallel to Haibin Road.
export const diningFrame = {
  x: 156.8,
  z: 228.5,
  heading: Math.PI - Math.atan2(7.3, 58.2),
  base: 0.014,
};
const c = Math.cos(diningFrame.heading),
  s = Math.sin(diningFrame.heading);
export const diningSteps = {
  first: 10.107,
  run: 0.332,
  count: 5,
  top: 0.16,
  drop: 0.029,
  right: 4.956,
  width: 10.79,
  taper: 1.16,
};
export function diningHeight(x: number, z: number) {
  const dx = x - diningFrame.x,
    dz = z - diningFrame.z;
  const u = dx * c - dz * s,
    v = dx * s + dz * c;
  if (Math.abs(u) <= 12.7 && Math.abs(v) <= 7.9) return diningFrame.base + 0.1835;
  const { first, run, count, top, drop, right, width, taper } = diningSteps;
  const tread = Math.floor((v - first) / run + 0.5);
  if (v < 7.86 || tread >= count || u > right || u < right - width + Math.max(0, tread) * taper)
    return 0;
  return diningFrame.base + (tread < 0 ? 0.178 : top - tread * drop);
}

// Dimensions of the existing flight in the Blender schedule. The upper
// landing stops at the doors. The west driveway stays on the lower terrain.
export const lawSteps = {
  x: 245,
  z: 254,
  first: 12.31,
  width: 7.52,
  count: 23,
  run: 0.312,
  rise: 0.165,
};
export function lawHeight(x: number, z: number) {
  const { first, width, count, run, rise } = lawSteps;
  const v = lawSteps.z - z;
  if (Math.abs(x - lawSteps.x) > width / 2 || v < 2) return 0;
  return Math.min(count, Math.max(0, Math.ceil((first + run / 2 - v) / run - 1e-9))) * rise;
}
