import { gates } from "./gates";

const approaches = gates.map(({ x, z, yaw, width }) => ({
  x,
  z,
  cos: Math.cos(yaw),
  sin: Math.sin(yaw),
  frontage: width / 2,
  path: Math.min(8, width * 0.28),
}));

// Only for scattered plants. Leave the designed flowerbeds and flanking
// trees in place. In gate space, +v points towards the street.
export function inGateApproach(at: { x: number; z: number }, radius = 0) {
  return approaches.some((g) => {
    const dx = at.x - g.x,
      dz = at.z - g.z;
    const v = dx * g.sin + dz * g.cos;
    if (v < -8 - radius || v > 21 + radius) return false;
    const u = Math.abs(dx * g.cos - dz * g.sin);
    return u < g.path + radius || (v > -4 - radius && v < 7 + radius && u < g.frontage + radius);
  });
}
