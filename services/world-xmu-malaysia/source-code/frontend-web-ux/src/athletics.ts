import { DEG, inverse, offset, pose, type Point } from "./survey";

// Local dimensions in metres. The university drawing has slightly skewed
// end lines. Retain that shear in the atlas. Use the rectified frame for
// the goalmouths, field markings and player on the ground.
export const track = pose(271.76, 73.01, 74.56 * DEG);
export const pitch = { half: 45.83, side: 28.89, box: 31.45, goalArea: 41.12, post: 3.66 };
// Shared by the painted survey sheet and the enlarged atlas. Dimensions
// are in metres in the local track frame, before applying this affine fit.
export const pitchChart = {
  transform: [1, 0.0045, -0.05, 1, 0.1, -0.1],
  stripe: 2.372,
  lane: 0.29,
  line: 0.45,
  touch: 0.53,
  circle: 3.14,
  spot: 0.21,
} as const;
export const stand = offset(track, -4.6, 57.26);
export const terrace = { front: -6.08, step: 0.413, rise: 0.168, rows: 16, half: 34.65 };
export const aisles = [-21.12, -8.4, 8.4, 21.12];
export const passage = 1.55;

// Metres in from the fence. The glass projects over the baseline and
// the centre of the ring sits 0.38 m in front of the backboard.
export const basket = { post: 0.45, baseline: 1.43, board: 2.55, rim: 2.93, height: 3.05 };

// The covered entrance replaces the eighth pier on the court side.
export const hallBay = 93.6 / 14;
export const gallery = { from: -45.4, to: 39.7, levels: [4.37, 8.14], trough: 20.98 };

export function standFloor(p: Point) {
  if (Math.abs(p.x - stand.x) > 18 || Math.abs(p.z - stand.z) > 38) return 0;
  const { x, z } = inverse(stand, p);
  const { half, front, step, rows, rise } = terrace;
  if (Math.abs(x) > half || z < front || z > 1.97) return 0;
  const course = Math.min(rows, 1 + Math.floor((z - front) / step));
  const stairs = aisles.some((a) => Math.abs(a - x) < passage / 2);
  return (stairs ? course : 2 * Math.ceil(course / 2)) * rise;
}
