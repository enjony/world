import { clamp, nearLine, type Point } from "./geography";
// Xihu Road frontage at +X. Between the two stairs the central relief
// projects to the first landing. North and south flights mirror each other.
export const ground = 0.02,
  steps = 11,
  riser = 0.151,
  run = 0.354;
export const half = ground + steps * riser,
  terrace = ground + 2 * steps * riser;
export const east = 14.2,
  west = -14.47,
  side = 17.16,
  hip = 16.32,
  outer = 18.44;
export const entry = 3.05,
  bend = entry + steps * run,
  end = 10;
export const head = (sign: number) => (sign > 0 ? -2.95 : -1.05);
export const wingHalf = 1.94,
  wingEnd = side + 2 * steps * run;
export const apron = (x: number, z: number) => x >= west && x <= east && Math.abs(z) <= side;
export function platform(x: number, z: number) {
  const v = Math.abs(z);
  if (apron(x, z)) return terrace;
  if (x >= east && x <= outer && v <= end) {
    if (v >= bend) return half;
    const n = clamp(Math.ceil((v - entry) / run), 0, steps);
    return x <= hip
      ? terrace - clamp(Math.floor((v - entry) / run), 0, steps) * riser
      : ground + n * riser;
  }
  if (v > side && v <= wingEnd && Math.abs(x - head(z)) <= wingHalf)
    return terrace - riser * Math.floor((v - side) / run);
  return ground;
}
export const gate = { x: 317.83, z: -1124.86, angle: 0.021 };
export const halls = [
  { x: 13.56, z: 59.92, edges: 4, r: 3.69, a: Math.PI / 4 },
  { x: 26.74, z: -61.31, edges: 6, r: 4.05, a: Math.PI / 4 },
];
export const kiosks = [
  { x: 29.14, z: -26.83, w: 2.5, d: 6.5, a: 0.103 },
  { x: 25.22, z: 15.01, w: 3.2, d: 4, a: 0.053 },
];
// Stone curbs are solid. Keep a continuous six-metre walk on their east.
export const beds = [-1, 1].flatMap((dir) => [
  { x: 17.28, z: dir * 14.6, w: 5.56, d: 6.88, seed: dir * 317 - 456 },
  { x: 30.76, z: dir * 12.41, w: 6.42, d: 3.06, seed: dir * 317 + 456 },
]);
export const galleries: Point[][] = [
  [
    [-2.95, wingEnd],
    [-3.3, 27.65],
    [-9.04, 32.89],
    [-9.2, 42.39],
    [-0.44, 42.65],
    [-1.46, 78.3],
  ],
  [
    [-0.92, 59.5],
    [11.16, 59.87],
  ],
  [
    [-1.05, -wingEnd],
    [-0.92, -33.24],
    [11.51, -33.3],
    [13.65, -37.5],
    [17.77, -40.92],
    [22.52, -42.1],
    [22.56, -48.8],
  ],
];
export const porchPiers: Point[] = [];
for (const sign of [-1, 1]) {
  for (const z of [-14.46, -12.35, -8.66, -3.26, 3.26, 8.66, 12.35, 14.46])
    porchPiers.push([sign * 11.71, z]);
  for (const x of [-8.01, -5.9, 2.12, 6.76, 9.31]) porchPiers.push([x, sign * 14.46]);
}
export const fieldPiers: Point[] = [];
for (const { x, z, r, a, edges } of halls)
  for (let i = 0; i < edges; i++)
    fieldPiers.push([
      x + r * Math.cos(a + (i * Math.PI * 2) / edges),
      z + r * Math.sin(a + (i * Math.PI * 2) / edges),
    ]);
for (const path of galleries) {
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1]!,
      [u, v] = path[i]!;
    const len = Math.hypot(x - u, z - v),
      n = Math.ceil(len / 4.4);
    for (let j = 0; j <= n; j++)
      for (const dir of [-1, 1]) {
        const p: Point = [
          x + ((u - x) * j) / n - ((v - z) * 1.47 * dir) / len,
          z + ((v - z) * j) / n + ((u - x) * 1.47 * dir) / len,
        ];
        const inCrossing = p[1] > 58 && p[1] < 61 && p[0] < 6;
        if (
          !inCrossing &&
          !galleries.some((line) => nearLine(...p, line, 0.78)) &&
          !fieldPiers.some(([a, b]) => Math.hypot(a - p[0], b - p[1]) < 0.74)
        )
          fieldPiers.push(p);
      }
  }
}
