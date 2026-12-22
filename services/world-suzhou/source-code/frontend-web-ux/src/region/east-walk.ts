import { addSolids, type Kit } from "./sculta-parts";
import { lerp, type Point, type Vec } from "../geography";
import { tone, type Batch } from "../mesh";
import type { Landmark } from "./landmark";
import { graphite, silver } from "./east-kit";

// North/south edge samples from roof 350712147, in the local metre grid.
// Skip the central bay over Huachi Street. No walls close the shopping lane.
const rows: [number, number, number][] = [
  [7298.6, -873.1, -869.1],
  [7304, -881.2, -859.4],
  [7311, -886.0, -855.3],
  [7320, -886.6, -855.2],
  [7332, -887.7, -856.8],
  [7344, -889.5, -858.7],
  [7356, -890.3, -860.2],
  [7368, -891.3, -861.2],
  [7380, -892.4, -862.3],
  [7392, -893.5, -863.3],
  [7404, -895.0, -864.3],
  [7416, -896.2, -864.5],
  [7428, -895.9, -863.2],
  [7440, -893.8, -861.5],
  [7452, -890.4, -857.7],
  [7464, -886.6, -853.7],
  [7476, -882.6, -848.8],
  [7488, -880.2, -846.5],
  [7500, -878.0, -845.6],
  [7512, -879.2, -846.5],
  [7524, -883.3, -848.3],
  [7536, -891.0, -852.3],
  [7548, -900.1, -858.8],
  [7560, -909.3, -867.6],
  [7572, -917.2, -877.1],
  [7584, -924.8, -886.6],
  [7596, -931.0, -895.5],
  [7608, -934.8, -902.6],
  [7620, -940.1, -907.2],
  [7632, -943.3, -911.2],
  [7644, -944.9, -913.4],
  [7656, -945.6, -914.6],
  [7668, -945.6, -915.1],
  [7680, -945.2, -914.7],
  [7692, -944.1, -914.0],
  [7704, -942.8, -913.2],
  [7716, -941.8, -912.9],
  [7728, -941.4, -912.4],
  [7740, -941.1, -911.8],
  [7752, -941.0, -911.2],
  [7764, -941.3, -911.1],
  [7776, -942.9, -912.3],
  [7788, -945.1, -915.4],
  [7800, -947.2, -918.0],
  [7809, -946.7, -920.9],
  [7815.25, -937.8, -928.8],
];
const posts: Point[] = [];
for (const [x, n, s] of rows)
  if (x % 24 === 0 && x !== 7512) for (const f of [0.105, 0.895]) posts.push([x, lerp(n, s, f)]);

function draw(b: Batch, detail: boolean, parts?: Kit) {
  const rim = (i: number, k: number, t: number): Vec => {
    const [x, n, s] = rows[i]!;
    return [x, t, lerp(n, s, k)];
  };
  const underside = (i: number, k: number) => rim(i, k, 18.15 + 1.1 * Math.sin(k * Math.PI));
  b.surface = 0;
  for (let i = 0; i < rows.length - 1; i++) {
    const n = detail ? 18 : 6;
    for (let k = 0; k < n; k++) {
      const l = k / n,
        r = (k + 1) / n;
      const intensity =
        0.63 + 0.31 * Math.sin(k * 0.41 + i * 0.87) + 0.25 * Math.cos(i * 0.32 + k * 0.93);
      const glow = k === 0 || k === n - 1 ? 0xffb692 : tone(0xf54737, intensity);
      b.quad(
        underside(i, l),
        underside(i + 1, l),
        underside(i + 1, r),
        underside(i, r),
        glow,
        tone(glow, 1.28),
      );
      b.quad(
        rim(i, l, 20.96),
        rim(i + 1, l, 20.96),
        rim(i + 1, r, 20.96),
        rim(i, r, 20.96),
        k % 3 === 0 ? 0xafc0c2 : 0xd0d6d6,
      );
    }
    if (detail) {
      // Metal joints are set flush with the roof datum of 21 metres.
      const [x, a, c] = rows[i]!;
      b.quad([x - 0.08, 21, a], [x + 0.08, 21, a], [x + 0.08, 21, c], [x - 0.08, 21, c], 0x7c9294);
    }
    for (const edge of [0, 1]) {
      b.quad(
        underside(i, edge),
        underside(i + 1, edge),
        rim(i + 1, edge, 21),
        rim(i, edge, 21),
        0xc4c7c6,
        graphite,
      );
      if (detail)
        for (const y of [18.24, 20.47])
          b.beam(rim(i, edge, y), rim(i + 1, edge, y), 0.23, 0.28, silver);
    }
  }
  for (const i of [0, rows.length - 1]) {
    const n = detail ? 18 : 6;
    for (let k = 0; k < n; k++)
      b.quad(
        underside(i, k / n),
        underside(i, (k + 1) / n),
        rim(i, (k + 1) / n, 21),
        rim(i, k / n, 21),
        silver,
        graphite,
      );
  }
  for (const [x, z] of posts) {
    b.pole(x, 0, z, 0.49, 18.86, 0x77574a, detail ? 10 : 6, 0.39);
    if (detail) {
      b.pole(x, 0, z, 0.74, 0.91, 0xa49b8c, 10, 0.68);
      b.pole(x, 0.9, z, 0.63, 0.18, 0xcc9c62, 10);
      if (parts) addSolids(b, (u, h, v) => [x + u, h, z + v], parts);
      else
        for (const s of [-1, 1])
          b.beam([x, 14.38, z], [x + 4.36 * s, 19.23, z], 0.43, 0.34, 0x826052);
    }
  }
}

export const skywalk: Landmark = {
  id: "skywalk",
  name: "圆融天幕",
  x: 7555.3,
  z: -897.3,
  radius: 270,
  spawn: [7288, -870, 1.46902, 0.158],
  // The source is tagged building=roof and filtered from generic buildings.
  exclude: [],
  solid: posts.map(([x, z]) => [
    [x - 0.72, z - 0.72],
    [x + 0.72, z - 0.72],
    [x + 0.72, z + 0.72],
    [x - 0.72, z + 0.72],
  ]),
  draw,
};
