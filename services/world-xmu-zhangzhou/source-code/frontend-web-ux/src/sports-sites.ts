import type { Point } from "./survey";

// Distances in metres. Track centres and half-pitches agree with the
// analytically painted running lanes in borders.ts.
export const pitches = [
  { x: 724, z: -219, half: 50, width: 60, verge: 44.5 },
  { x: -564, z: 79, half: 42, width: 38, verge: 33.2 },
];
export const pools = [
  { x: 750, z: -41 },
  { x: 735, z: -12 },
];
export const courts: { x: number; z: number; tennis: boolean }[] = [];
for (const [cx, cz, nx, nz] of [
  [418, -270, 2, 2],
  [418, -205, 2, 3],
  [766, -131, 3, 3],
] as const) {
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      courts.push({
        x: cx + (i + 0.5 - nx / 2) * 34,
        z: cz + (j + 0.5 - nz / 2) * 17,
        tennis: true,
      });
    }
}
for (const [start, count] of [
  [371, 3],
  [485, 4],
] as const)
  for (let i = 0; i < count; i++) {
    for (const z of [-57, -24]) courts.push({ x: start + i * 31.8 + 13.35, z, tennis: false });
  }
for (const x of [637, 669, 701]) courts.push({ x, z: -128.5, tennis: false });
export function nearSports(p: Point) {
  return (
    (p.x > 159 && p.x < 1010 && p.z > -513 && p.z < 272) || Math.hypot(p.x + 564, p.z - 79) < 291
  );
}

export const floodlights = pitches.flatMap((p) =>
  [-1, 1].flatMap((s) =>
    [-1, 0, 1].map((i) => ({
      x: p.x + i * p.half,
      z: p.z + s * p.verge,
      side: s,
    })),
  ),
);

export function sportsColliders(
  add: (x: number, z: number, w: number, d: number, high: number, low?: number) => void,
) {
  for (const { x, z } of floodlights) add(x, z, 0.42, 0.42, 17);
  for (const p of pitches)
    for (const side of [-1, 1]) {
      const x = p.x + p.half * side;
      add(x + 2 * side, p.z, 0.12, 7.47, 2.5);
      for (const sign of [-1, 1]) add(x + side, p.z + 3.66 * sign, 2.1, 0.14, 2.5);
      add(x, p.z, 0.16, 7.41, 2.54, 2.38);
    }
  for (const c of courts) {
    if (c.tennis) add(c.x, c.z, 0.15, 12.86, 1.12);
    else
      for (const side of [-1, 1]) {
        add(c.x, c.z + side * 14.64, 0.6, 0.57, 3.32);
        add(c.x, c.z + side * 13.48, 1.89, 2.56, 4.04, 2.86);
      }
  }
}
