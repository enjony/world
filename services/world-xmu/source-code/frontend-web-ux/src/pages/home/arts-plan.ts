// The title overlooks Huandao Road and the sea. Its west return faces
// the car park. Each elevation has its own local frame in east/south metres.
export const artsFront = { x: 494, z: 435.56, yaw: Math.atan2(1.8, 16.3) };
// See data/survey/art-orientation. Dimensions are estimates in metres.
export const artsCourt = { x: 475.8, z: 412.6, yaw: -Math.PI / 2 - 0.052 };
export const artsSteps = {
  u: -26.08,
  first: 21.36,
  count: 32,
  run: 0.312,
  rise: 0.165,
  width: 13.71,
};
export function artsHeight(x: number, z: number) {
  const dx = x - artsCourt.x,
    dz = z - artsCourt.z,
    c = Math.cos(artsCourt.yaw),
    s = Math.sin(artsCourt.yaw);
  const u = dx * c - dz * s,
    v = dx * s + dz * c;
  const { first, count, run, rise, width } = artsSteps;
  if (Math.abs(u - artsSteps.u) > width / 2 || v < -15.8) return 0;
  return Math.min(count, Math.max(0, Math.ceil((first + run / 2 - v) / run - 1e-9))) * rise;
}

// Local +v is the westward axis. Exit beneath the projecting round-ended
// canopy at the east wall, then follow the approach to the East District gate.
// The building-pass-through is inferred. OSM only supplies the outer outline.
export const artsPassage = { u: 11.76, width: 4.56, height: 3.64, west: 15, east: -46 };
export function artsPoint(u: number, v: number) {
  const c = Math.cos(artsCourt.yaw),
    s = Math.sin(artsCourt.yaw);
  return { x: artsCourt.x + c * u + s * v, z: artsCourt.z - s * u + c * v };
}
export const artsWalk = [
  artsPoint(artsPassage.u, artsPassage.west),
  artsPoint(artsPassage.u, artsPassage.east),
  { x: 536.9, z: 446.3 },
  { x: 542.4, z: 452 },
  { x: 542.9, z: 476.5 },
];
