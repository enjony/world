import { eastWalk, greenway } from "./waterfront";
import {
  avenue,
  bank,
  coordinate,
  inside,
  nearLine,
  sample,
  survey,
  type Point,
} from "./geography";
export type Crown = { x: number; z: number; size: number; id: number; willow: boolean };
export const trees: Crown[] = [];
function add(x: number, z: number, size: number, willow = false) {
  trees.push({ x, z, size, willow, id: trees.length + 240 });
}
// Keep the routes clear of trunks. The position lists drive both collision
// and planting, including stretches beyond the current render distance.
const garden: Point[] = [
  [27, 19.3],
  [27, -18.1],
  [32.2, -22.4],
  [30.65, 25.3],
  [31, -33.5],
  [15, -22],
  [17, -28.3],
  [21, 26],
  [11, 36.7],
  [24.5, 39.5],
  [18, 55],
  [21.86, 71.6],
  [32.5, -48.2],
  [41.4, -56.4],
  [32.2, -71.3],
  [17.5, -66.6],
  [13, -53.3],
  [5.7, -44.8],
  [9, -71],
  [-7.7, -57],
  [-9.9, 24],
  [-10.4, -27.6],
  [-10.1, 53],
  [-10.5, 69.7],
  [6.35, 68.94],
  [9, 30],
];
for (const [x, z] of garden) add(x, z, 0.79 + sample(trees.length + 319) * 0.81, x < 0);
const boulevard: Point[] = [
  [308.2, -1119],
  [328.4, -1118.6],
  [306.7, -1133],
  [330.5, -1132.8],
  [288, -1133.2],
  [352.7, -1131.2],
  [330, -1086],
  [302, -1086],
  [288, -788],
  [312, -772],
  [282, -760],
  [320, -759],
  [333, -758],
  [126, -643.3],
  [137, -639.7],
  [150, -636.7],
  [162, -633.9],
  [175, -630.6],
  [186.7, -628.2],
  [198, -625.6],
  [65, -646.5],
  [86, -646.5],
  [104, -646.2],
  [116, -645.9],
];
for (const [x, z] of boulevard) add(x, z, 1.31 + sample(x * 1575) * 0.47);
for (let z = -1450; z < 392; z += 13.28) {
  if (
    Math.abs(z) < 92 ||
    Math.abs(z + 1159) < 38 ||
    Math.abs(z + 778) < 18 ||
    Math.abs(z + 645) < 17
  )
    continue;
  // The first riverside tree would split the path between the shore and
  // parcel 1561869874. Set it just beyond the paving, still on dry land.
  const atStart = Math.abs(z - eastWalk[0]![1]) < 2;
  const shoreZ = atStart ? eastWalk[0]![1] - 3.6 : z;
  add(
    bank(shoreZ) + (atStart ? 1.5 : 2.4),
    shoreZ,
    1.17 + sample(z) * 0.84,
    trees.length % 3 === 0,
  );
  if (z < -1046) continue;
  // At the southern crossing the avenue row runs through both the paved
  // walk and parallel street 1519654512. Use the grass west of both.
  const x = avenue(z) - 11.85;
  const crossing = z > 160 && z < 250 && nearLine(x, z, eastWalk, 0.8);
  add(crossing ? x - 5 : x, z, 1.08 + sample(z + 24) * 0.68);
}
for (let z = -1450; z < 390; z += 12.1) {
  const spine = coordinate(greenway, z);
  if (Math.abs(z + 1195) < 28) continue;
  for (const sign of [-1, 1]) {
    const x = spine + sign * (5.37 + 1.18 * sample(z * 62 + sign));
    if (nearLine(x, z, survey.islandRamp, 6) || !inside(x, z, survey.island)) continue;
    add(x, z, 1.35 + 0.4 * sample(x * 24));
  }
}
for (let i = 0; i < 1130; i++) {
  const x = -802 + sample(i + 372) * 398,
    z = -1460 + sample(i + 3848) * 1820;
  if (
    !inside(x, z, survey.island) ||
    nearLine(x, z, greenway, 11) ||
    nearLine(x, z, survey.islandRamp, 7) ||
    Math.abs(z + 1198) < 28
  )
    continue;
  add(x, z, 0.75 + sample(i + 86) * 1.3, i % 13 === 0);
}
export { greenway };

// Use the same individual trees for collision, far silhouettes and local
// canopies. The inward normal follows the orientation of each shoreline.
for (const [rim, sign] of [
  [survey.island, -1],
  [survey.west, 1],
] as const) {
  for (let i = 1; i < rim.length; i++) {
    const [x, z] = rim[i - 1]!,
      [u, v] = rim[i]!;
    const d = Math.hypot(u - x, v - z),
      n = Math.ceil(d / 9.9);
    for (let j = 0; j < n; j++) {
      const seed = 137 * i + 23 * j + 89 * sign,
        t = (j + 0.21 + 0.54 * sample(seed)) / n;
      const inset = (sign * (4.1 + 5.5 * sample(seed + 77))) / d;
      const a = x + (u - x) * t + (v - z) * inset,
        c = z + (v - z) * t - (u - x) * inset;
      if (Math.abs(c + 1209) < 39 || c < -1920 || c > 842) continue;
      if (sign === 1) {
        if (a > coordinate(survey.west, c) - 2.6) continue;
      } else if (
        !inside(a, c, survey.island) ||
        nearLine(a, c, greenway, 5) ||
        nearLine(a, c, survey.islandRamp, 7)
      )
        continue;
      add(a, c, 0.94 + 0.82 * sample(seed + 73), sample(seed + 13) < 0.23);
    }
  }
}

// Shade the long sidewalk and the edges of the Xihu Road square.
for (const [x, z] of [
  [84, -98],
  [82, -86],
  [80, -73],
  [79, -61],
  [77, -47],
  [75, -32],
  [73, -19],
  [71, -6],
  [9.47, 79.94],
  [17.31, 87.5],
  [5.5, 113.6],
  [-7.16, 120.39],
  [90, 15],
  [100, 19],
  [109, 22],
  [130, 32],
  [145, 38],
  [161, 44],
  [174, 49],
  [79, 41],
  [94, 48],
  [107, 53],
  [119, 58],
  [132, 63],
  [60, 49],
  [59, 62],
  [57, 77],
  [56, 88],
  [54, 102],
] as Point[])
  add(x, z, 1.06 + 0.51 * sample(83 * x + z));

let reserve: (x: number, z: number) => boolean = () => false;
export function setReserve(fn: typeof reserve) {
  reserve = fn;
}
export const planted = (t: Crown) => t.x >= -198 || !reserve(t.x, t.z);
