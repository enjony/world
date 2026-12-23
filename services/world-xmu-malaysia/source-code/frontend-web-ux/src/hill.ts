import { distance, pose, type Point } from "./survey";
import { land, spline } from "./landform";

// Only the illustrated campus layer shows this structure. The name is a
// description. The trail is surveyed through visible openings in the canopy,
// then connected to the western walk and the lakeside at the foot of the hill.
export const redTower = pose(-275.25, -188.15);
export const pedestal = land(redTower.x, redTower.z);
export const hillView = pose(-301.4, -171.4);
export const hillPath = spline(
  [
    [-190, -58],
    [-177, -108],
    [-166.5, -144],
    [-202.7, -153.4],
    [-233.5, -144.5],
    [-272.6, -138.3],
    [-296.8, -138.9],
    [-305.7, -146.4],
    [-309.3, -157.5],
    [hillView.x, hillView.z],
    [-285.7, -181.84],
    [-277.9, -177.35],
    [-268.1, -179.94],
    [-264.52, -187.6],
    [-267.58, -196.47],
    [-258.1, -205.6],
    [-241.7, -231.8],
    [-216, -244.9],
    [-170.7, -243.4],
    [-134.2, -249.6],
  ].map(([x, z]) => ({ x: x!, z: z! })),
  false,
  1.1,
);

export function trailClear(p: Point, space = 2.7) {
  if (p.x > -124 || p.x < -328 || p.z < -260 || p.z > -38) return true;
  if (distance(p, redTower) < 10 + space) return false;
  for (const q of hillPath) if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < space ** 2) return false;
  return true;
}
