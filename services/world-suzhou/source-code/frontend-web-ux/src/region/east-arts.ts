import { addSolids, type Kit } from "./sculta-parts";
import { Glass } from "../finishes";
import { ShapeUtils, Vector2 } from "three";
import { clamp, lerp, sample, type Point, type Vec } from "../geography";
import { distance, tone, type Batch } from "../mesh";
import type { Landmark } from "./landmark";
import { between, graphite, silver, up } from "./east-kit";

// Decimetre projection of the crescent 462720282 and island hall 543425460.
const hall: Point[] = [
  [6336.9, -871.8],
  [6338.8, -851.5],
  [6342.3, -835.1],
  [6345.5, -824.2],
  [6346.8, -823.7],
  [6354.9, -850.6],
  [6364.2, -874.1],
  [6375.2, -894.8],
  [6388.8, -913.8],
  [6397.3, -923.0],
  [6415.1, -936.9],
  [6440.5, -948.3],
  [6461.3, -950.5],
  [6472.2, -948.1],
  [6484.1, -942.6],
  [6493.4, -935.0],
  [6500.1, -926.1],
  [6507.7, -905.5],
  [6510.8, -884.2],
  [6509.8, -860.0],
  [6503.6, -829.3],
  [6495.0, -804.1],
  [6476.3, -770.3],
  [6477.0, -769.1],
  [6487.3, -773.7],
  [6509.1, -789.3],
  [6536.2, -817.0],
  [6547.2, -833.0],
  [6567.1, -872.4],
  [6571.2, -885.3],
  [6574.2, -905.1],
  [6573.5, -910.5],
  [6564.3, -923.9],
  [6561.2, -935.9],
  [6561.5, -943.0],
  [6563.0, -948.1],
  [6570.7, -957.7],
  [6572.5, -969.1],
  [6563.0, -1000.5],
  [6550.0, -1019.1],
  [6535.2, -1033.0],
  [6524.7, -1033.5],
  [6513.5, -1037.1],
  [6505.8, -1041.7],
  [6499.8, -1049.7],
  [6485.5, -1050.4],
  [6466.1, -1048.9],
  [6447.7, -1043.3],
  [6430.6, -1034.9],
  [6424.5, -1031.1],
  [6420.4, -1026.0],
  [6418.4, -1017.2],
  [6415.1, -1012.3],
  [6405.6, -1007.8],
  [6390.3, -1007.8],
  [6386.5, -1004.7],
  [6376.8, -994.8],
  [6360.2, -968.4],
  [6349.2, -946.8],
  [6341.0, -919.1],
];
const drop: Point[] = [
  [6389.6, -801.3],
  [6390.9, -791.2],
  [6394.5, -781.8],
  [6400.6, -776.3],
  [6407.6, -774.5],
  [6417.5, -776.1],
  [6422.9, -778.6],
  [6432.7, -786.3],
  [6440.6, -796.0],
  [6450.2, -814.6],
  [6454.0, -833.0],
  [6456.9, -857.3],
  [6457.6, -874.3],
  [6456.3, -889.1],
  [6454.9, -891.5],
  [6450.5, -891.1],
  [6433.6, -879.1],
  [6420.6, -867.2],
  [6407.3, -851.4],
  [6401.1, -842.1],
  [6392.8, -823.7],
  [6390.8, -815.4],
];

const screens: Point[][] = [-1, 1].map((s) => [
  [6572, -938 + s * 17],
  [6591, -938 + s * 28],
  [6591.52, -938 + s * 27.12],
  [6572.52, -938 + s * 16.12],
]);
const columns: Point[] = [
  [6586, -951],
  [6586, -925],
];
const height = ([x, z]: Point) =>
  22.5 - 8.65 * clamp(((z + 944.5) * 0.923 - (x - 6472.4) * 0.385 + 26) / 187, 0, 1);

function crescent(b: Batch, detail: boolean) {
  // Triangulate the concave roof itself, leaving the opening towards Jinji
  // Lake unfilled. Both tapered ends descend from the same upper edge.
  b.surface = 0;
  const rim = hall.map((p) => up(p, height(p)));
  for (const [i, j, k] of ShapeUtils.triangulateShape(
    hall.map(([x, z]) => new Vector2(x, z)),
    [],
  ))
    b.tri(rim[k!]!, rim[j!]!, rim[i!]!, 0xc3c7c1);
  for (const [i, a] of hall.entries()) {
    const d = hall[(i + 1) % hall.length]!;
    const l = height(a),
      r = height(d);
    if (!detail) {
      b.quad(up(a, 0), up(d, 0), up(d, r), up(a, l), silver);
      continue;
    }
    const size = distance(a, d);
    const dx = (a[1] - d[1]) / size,
      dz = (d[0] - a[0]) / size;
    const at = (t: number, f: number, relief = 0): Vec => {
      const [x, z] = between(a, d, t);
      return [x + dx * relief, lerp(4.6, lerp(l, r, t), f), z + dz * relief];
    };
    b.surface = Glass;
    b.quad(up(a, 0), up(d, 0), up(d, 4.6), up(a, 4.6), 0x48727b, 0x253c45);
    b.surface = 0;
    b.quad(at(0, 0), at(1, 0), at(1, 1), at(0, 1), 0xc6cccc, 0x8a9aa4);
    const count = Math.max(1, Math.ceil(size / 3.36));
    for (let j = 0; j < count; j++) {
      const pane = between(a, d, j / count);
      b.box(pane[0], 2.3, pane[1], 0.18, 4.6, 0.18, graphite);
      // Broken silver tracery laid over cool, recessed curtain-wall panels.
      const bands = 5;
      for (let k = 0; k < bands; k++) {
        const seed = i * 73 + j * 13 + k;
        const u = j / count,
          v = (j + 1) / count;
        const f = k / bands,
          g = (k + 1) / bands;
        const t = f + (0.28 + sample(seed) * 0.45) / bands;
        const y = f + (0.27 + sample(seed + 6) * 0.46) / bands;
        b.quad(
          at(u, t - 0.012, 0.095),
          at(v, y - 0.012, 0.095),
          at(v, y + 0.012, 0.095),
          at(u, t + 0.012, 0.095),
          0xe1e3de,
        );
        const a = seed % 2 ? u : v,
          c = seed % 2 ? v : u;
        b.quad(
          at(a, f, 0.064),
          at(c, g - 0.026, 0.064),
          at(c, g, 0.064),
          at(a, f + 0.026, 0.064),
          0x667e87,
        );
      }
    }
    b.beam(at(0, 0), at(1, 0), 0.36, 0.34, 0xd5d4c8);
    b.beam(at(0, 1), at(1, 1), 0.52, 0.39, 0xe4e9e3);
  }
}

function glassHall(b: Batch, detail: boolean) {
  const center: Point = [6425, -831];
  const apex = up(center, 22.5);
  const at = (p: Point, t: number): Vec => {
    const radius = Math.sin((t * Math.PI) / 2);
    const rim = 7.6 + (p[1] + 830) * 0.038;
    return up(between(center, p, radius), lerp(rim, 22.5, Math.cos((t * Math.PI) / 2)));
  };
  const n = detail ? 10 : 5;
  for (const [i, l] of drop.entries()) {
    const r = drop[(i + 1) % drop.length]!;
    b.surface = Glass;
    b.quad(up(l, 0), up(r, 0), at(r, 1), at(l, 1), 0x497f8b, 0x254250);
    b.tri(apex, at(l, 1 / n), at(r, 1 / n), 0xb3ddcf);
    for (let k = 1; k < n; k++) {
      const t = k / n,
        u = (k + 1) / n;
      const color = tone(0x82bbb7, 0.74 + sample(i * 441 + k) * 0.31);
      b.quad(at(l, t), at(r, t), at(r, u), at(l, u), color, tone(color, 1.14));
      if (detail) {
        b.surface = 0;
        b.beam(at(l, t), at(l, u), 0.17, 0.21, 0xb5cfd1);
        b.beam(at(l, u), at(r, u), 0.16, 0.15, 0xb5cfd1);
        b.surface = Glass;
      }
    }
    if (detail) {
      b.surface = 0;
      b.beam(up(l, 0), at(l, 1), 0.32, 0.33, silver);
    }
  }
}

function entry(b: Batch, detail: boolean) {
  b.surface = 0;
  for (const [i, ring] of screens.entries()) {
    const y = (p: Point) => 19.8 + (p[0] - 6572) * 0.31;
    const a = ring[0]!,
      d = ring[1]!;
    const columns = detail ? 9 : 1,
      rows = detail ? 11 : 1;
    for (let c = 0; c < columns; c++) {
      const l = between(a, d, c / columns),
        r = between(a, d, (c + 1) / columns);
      for (let k = 0; k < rows; k++) {
        const tint = [0x508994, 0x6eabb0, 0x83bfb9, 0x417997, 0x46739a, 0x505f97, 0x9b6984][
          Math.floor(3.48 + 3.27 * Math.sin((c * 0.48 + k * 0.63 + i) * 0.8))
        ]!;
        b.surface = Glass;
        b.quad(
          up(l, (y(l) * k) / rows),
          up(r, (y(r) * k) / rows),
          up(r, (y(r) * (k + 1)) / rows),
          up(l, (y(l) * (k + 1)) / rows),
          tone(tint, 0.79 + 0.25 * sample(k * 47 + c)),
        );
      }
      if (detail) {
        b.surface = 0;
        b.beam(up(l, 0), up(l, y(l)), 0.21, 0.26, silver);
      }
    }
    b.surface = 0;
    b.beam(up(a, y(a)), up(d, y(d)), 0.47, 0.43, silver);
    b.beam(up(d, 0), up(d, y(d)), 0.52, 0.53, silver);
  }
  b.box(6575, 5.13, -938, 27.4, 0.64, 35.2, 0xe1e1d7);
  for (const [x, z] of columns) b.pole(x, 0, z, 0.48, 5.31, 0x97a8a9, detail ? 10 : 5);
  const at = (t: number, u: number): Vec => [
    6559 + 28 * t,
    5.42 + 8.4 * (1 - t * t) * (1 - u * u),
    -938 + u * 16,
  ];
  b.surface = Glass;
  const n = detail ? 12 : 6;
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++) {
      const t = k / n,
        v = (k + 1) / n,
        u = (j * 2) / n - 1,
        w = ((j + 1) * 2) / n - 1;
      b.quad(
        at(t, u),
        at(v, u),
        at(v, w),
        at(t, w),
        tone(0x649495, 0.75 + 0.37 * sample(43 * k + j)),
      );
    }
}

export const scac: Landmark = {
  id: "scac",
  name: "苏州文化艺术中心",
  x: 6472.4,
  z: -944.5,
  radius: 187,
  spawn: [6463, -740, 0.04593, 0.05927],
  // The crescent's centroid lies in the courtyard. Only the two surveyed
  // halls have OSM building centroids inside this simplified outer hull.
  exclude: [
    [
      [6485.5, -1050.4],
      [6430.6, -1034.9],
      [6376.8, -994.8],
      [6349.2, -946.8],
      [6336.9, -877.6],
      [6345.5, -824.2],
      [6477, -769.1],
      [6542.2, -825.1],
      [6574.2, -905.1],
      [6563, -1000.5],
      [6535.2, -1033],
    ],
  ],
  solid: [
    hall,
    drop,
    ...screens,
    ...columns.map(([x, z]): Point[] => [
      [x - 0.48, z - 0.48],
      [x + 0.48, z - 0.48],
      [x + 0.48, z + 0.48],
      [x - 0.48, z + 0.48],
    ]),
  ],
  draw(b, detail, parts?: Kit) {
    crescent(b, detail);
    glassHall(b, detail);
    entry(b, detail);
    if (parts && detail) addSolids(b, (u, h, v) => [6559 + u, h, -938 + v], parts);
  },
};
