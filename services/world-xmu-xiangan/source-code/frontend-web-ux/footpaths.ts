import type { Point } from "./places";

// Paired walking lanes on the plaza, library forecourt and lakeside.
export const footpaths = [
  [-55.8, 336, -55.8, 290, 4],
  [-44.4, 333, -44.4, 283, 4],
  [-60, 295, -68, 233, 3],
  [-45.5, 274, -52, 235, 3],
  [-57, 222, -57, 168, 3],
  [-75, 222, -75, 171, 3],
  [-95, 153, -38, 153, 5],
  [-55, 159, 0, 159, 3],
  [-2, 138, -2, 5, 5],
  [3.4, 144, 3.4, 6, 6],
  [2, -8, 60, -8, 4],
  [45, -41, 45, -120, 4],
  [55, -43, 55, -118, 4],
  [-129, -201, 40, -201, 6],
  [89, -182, 126, -182, 3],
  [428, -290, 597, -290, 6],
  [533, -272, 533, -204, 3],
  [152, 169, 219, 174, 3],
  [407, -156, 512, -156, 4],
].map(([x, z, u, v, count]) => {
  const length = Math.hypot(u - x, v - z);
  return { x, z, u, v, count, length, yaw: Math.atan2(u - x, z - v) };
});
export function nearPath(p: Point, range: number) {
  return footpaths.some(
    ({ x, z, u, v }) =>
      p.x >= Math.min(x, u) - range &&
      p.x <= Math.max(x, u) + range &&
      p.z >= Math.min(z, v) - range &&
      p.z <= Math.max(z, v) + range,
  );
}
