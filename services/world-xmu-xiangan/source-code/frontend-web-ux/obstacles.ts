import type { Point } from "./places";

// Shared by the compact collision model and the optional south-gate detail.
export const beds = [
  [339, 14, 8.6],
  [323, 12, 11.3],
  [298, 15, 13.5],
  [271, 22, 15],
  [215, 22, 16],
].flatMap(([z, length, offset]) =>
  [-1, 1].map((side) => ({ x: -50 + Math.min(z - 301, 0) * 0.14 + side * offset, z, length })),
);
export const benches = [-1, 1].map((side) => ({ x: -50 + side * 5, z: 343, side }));
export function fixture(x: number, z: number, pool?: Point) {
  if (pool && (x - pool.x) ** 2 + (z - pool.z) ** 2 < 10.9 ** 2) return true;
  if (z < 201 || z > 348 || x < -85 || x > -25) return false;
  return (
    beds.some((b) => Math.abs(z - b.z) < b.length / 2 + 0.28 && Math.abs(x - b.x) < 1.32) ||
    benches.some((b) => Math.abs(z - b.z) < 1.25 && Math.abs(x - b.x) < 0.64)
  );
}
