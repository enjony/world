import { addSolids, type Kit } from "./sculta-parts";
import { Glass } from "../finishes";
import { lerp, sample, type Point, type Vec } from "../geography";
import { distance, tone, type Batch } from "../mesh";
import { between, graphite, silver, up } from "./east-kit";
import type { Landmark } from "./landmark";

// Opposite edges of the fish-shaped plan, traced from the lake-facing
// nose to the back of OSM 477238586. Both profiles share the two cusps.
const west: Point = [7828.7, -998.1],
  east: Point = [7900.1, -1033.9];
const sides: Point[][] = [
  [
    west,
    [7835.6, -1027.7],
    [7838.7, -1034.4],
    [7843.4, -1040.1],
    [7849.4, -1044.5],
    [7856.3, -1047.3],
    [7863.6, -1048.4],
    [7871, -1047.6],
    east,
  ],
  [
    west,
    [7859.5, -988.8],
    [7866.9, -988.5],
    [7874.1, -990.1],
    [7880.8, -993.4],
    [7886.4, -998.1],
    [7890.7, -1004.2],
    east,
  ],
];
const main = [...sides[0]!, ...sides[1]!.slice(1, -1).reverse()];
// The lower serviced-apartment wing sweeps west to the end of 494186756.
const annex: Point[] = [
  [7753.1, -1006.7],
  [7750.9, -994.7],
  [7753.3, -993.3],
  [7773.7, -1001.3],
  [7796.3, -1004.6],
  [7812.6, -1003.4],
  west,
  [7832.6, -1015.3],
  [7812.1, -1020.3],
  [7794.6, -1021],
  [7774.3, -1018.1],
  [7758.2, -1011.3],
];
const solid = [main, annex];

function path(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1]! + distance(points[i - 1]!, points[i]!));
  return (t: number) => {
    const s = t * lengths.at(-1)!;
    const i = Math.max(
      1,
      lengths.findIndex((v) => v >= s),
    );
    return between(
      points[i - 1]!,
      points[i]!,
      (s - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!),
    );
  };
}
const front = path(sides[0]!.slice().reverse());
const back = path(sides[1]!.slice().reverse());

function wing(b: Batch, detail: boolean) {
  // Pair the two rims of the curved annex so its sloping roof returns
  // smoothly to the main tower, even at the concave inner edge.
  const north = [annex[0]!, ...annex.slice(7).reverse()];
  const south = annex.slice(1, 7);
  const wall = (a: Point, d: Point, l: number, r: number) => {
    const courses = detail ? 17 : 1;
    for (let j = 0; j < courses; j++) {
      const last = j === courses - 1;
      const h = 3.85 * j;
      const hi = h + 3.85;
      b.surface = Glass;
      b.quad(up(a, h), up(d, h), up(d, last ? r : hi), up(a, last ? l : hi), 0x7095a8, 0x45657b);
    }
    b.surface = 0;
    if (!detail) return;
    b.beam(up(a, l), up(d, r), 0.75, 0.73, silver);
    const count = Math.max(1, Math.round(distance(a, d) / 2.3));
    for (let j = 0; j < count; j++) {
      const p = between(a, d, j / count);
      b.beam(up(p, 0), up(p, lerp(l, r, j / count)), 0.18, 0.17, 0xb9c7cd);
    }
  };
  const top = (t: number) => 65.6 + 66 * (1 - Math.sqrt(Math.max(0, 1 - t ** 3.85)));
  const steps = [0, 0.062, 0.292, 0.542, 0.776, 1];
  for (let j = 1; j < north.length; j++) {
    const n = j === 5 ? (detail ? 10 : 5) : 2;
    const at = (row: Point[], f: number) => between(row[j - 1]!, row[j]!, f);
    for (let k = 0; k < n; k++) {
      const start = k / n,
        end = (k + 1) / n;
      const a = at(north, start),
        d = at(north, end),
        c = at(south, start),
        e = at(south, end);
      const y = (t: number) => top(lerp(steps[j - 1]!, steps[j]!, t));
      const l = y(start),
        r = y(end);
      wall(a, d, l, r);
      wall(c, e, l, r);
      b.quad(up(a, l), up(c, l), up(e, r), up(d, r), 0x8c9ca5);
      if (detail) {
        b.beam(up(c, l), up(a, l), 0.28, 0.25, 0xc2cdcf);
      }
    }
  }
  wall(north[0]!, south[0]!, top(0), top(0));
  wall(north.at(-1)!, south.at(-1)!, top(1), top(1));
}

// Above the hotel the cut retreats eastwards, exposing the folded and
// louvred roof to Jinji Lake. The metal edges and glass meet on that cut.
const reach = (y: number) =>
  Math.max(0.027, Math.sqrt(Math.max(0, 1 - Math.max(0, (y - 278) / 172) ** 2.65)));
const bands = [0, 0.045, 0.23, 0.31, 0.5, 0.69, 0.77, 0.955, 1];
export function fold(y: number, k: number): Vec {
  const t = reach(y);
  const [x, z] = between(front(t), back(t), k);
  const depth = 9.4 * Math.sin(Math.PI * k) * Math.sin(Math.PI * t);
  return [x + depth * 0.93, y, z - depth * 0.39];
}
function crest(b: Batch, detail: boolean, lo: number, hi: number) {
  b.surface = 0;
  for (let i = 0; i < bands.length - 1; i++) {
    const a = bands[i]!,
      c = bands[i + 1]!;
    const shade = [0xe3ebe8, 0x859cac, 0xbac7c9, 0x45667c, 0x344f63, 0xbac7c9, 0x859cac, 0xe3ebe8][
      i
    ]!;
    if (lo === 278) {
      b.tri(fold(lo, a), fold(hi, c), fold(hi, a), shade);
      continue;
    }
    const panel = (k: number, t: number): Vec => {
      const l = fold(lo, k),
        r = fold(hi, k);
      return [lerp(l[0], r[0], t), lerp(lo, hi, t), lerp(l[2], r[2], t)];
    };
    const rows =
      detail && lo > 290 && (i === 1 || i === 6) ? [0, 0.31, 0.39, 0.78, 0.86, 1] : [0, 1];
    for (let k = 1; k < rows.length; k++) {
      const l = rows[k - 1]!,
        r = rows[k]!;
      const tint = k % 2 ? shade : 0xcad3d5;
      b.quad(panel(a, l), panel(c, l), panel(c, r), panel(a, r), tint, tone(tint, 0.91));
    }
  }
  if (detail)
    for (const k of [0, 1]) {
      const end = fold(hi, k);
      if (hi === 450) end[1] -= 0.37;
      b.beam(fold(lo, k), end, 0.79, 0.74, 0xdde6e5);
    }
}

function draw(b: Batch, detail: boolean, parts?: Kit) {
  wing(b, detail);
  const levels = [0, 8.7];
  const tiers = detail ? 62 : 5;
  for (let i = 1; i <= tiers; i++) levels.push(8.7 + (269.3 * i) / tiers);
  const sections = detail ? 40 : 16;
  for (let i = 1; i <= sections; i++) levels.push(278 + (172 * i) / sections);
  const count = detail ? 32 : 12;
  for (let j = 1; j < levels.length; j++) {
    const lo = levels[j - 1]!,
      hi = levels[j]!;
    const a = reach(lo),
      d = reach(hi);
    const mechanical = detail && [16, 34, 51, 68, 83, 93].includes(j);
    for (const side of [front, back]) {
      const cold = side === front;
      const color = cold ? 0x95bbc9 : 0x86abbe;
      for (let k = 0; k < count; k++) {
        b.surface = Glass;
        const s = k / count,
          q = (k + 1) / count;
        const l = up(side(a * s), lo),
          r = up(side(a * q), lo);
        const t = up(side(d * q), hi),
          u = up(side(d * s), hi);
        const ref =
          0.78 + 0.29 * Math.cos(6.28 * (s - 0.23)) + 0.14 * sample(k * 7 + j) + (0.27 * lo) / 450;
        const tint = tone(mechanical ? 0x6f8998 : j === 1 ? 0x2b4953 : color, ref);
        b.quad(l, r, t, u, tint, tone(tint, 0.82));
        if (!detail) continue;
        b.surface = 0;
        // Fins follow the narrowing glass bays. At the very tip the
        // cladding folds into a single silver cap.
        if (lo < 429) {
          const off = (p: Vec, q: Vec, s: number): Vec => [
            lerp(p[0], q[0], s) + (cold ? -0.048 : 0.048),
            p[1],
            lerp(p[2], q[2], s) + (cold ? -0.091 : 0.091),
          ];
          b.quad(off(l, r, 0), off(l, r, 0.036), off(u, t, 0.036), off(u, t, 0), 0xc6d4da);
        }
        if (j === 1) b.beam(l, u, 0.31, 0.37, silver);
        if (mechanical || j === 1) b.beam(u, t, 0.26, 0.31, 0x8ca3b2);
      }
    }
    if (lo >= 278) crest(b, detail, lo, hi);
  }
  if (detail) {
    b.beam(up(west, 0), up(west, 278), 0.62, 0.59, silver);
    b.beam(up(east, 0), up(east, 450), 0.53, 0.47, graphite);
  }
  const cap: Point[] = [
    east,
    ...bands.map((k): Point => {
      const [x, , z] = fold(450, k);
      return [x, z];
    }),
  ];
  b.surface = 0;
  b.patch(cap, [], 450, 0xd6e0dc);
  if (parts && detail) addSolids(b, (u, y, v) => [7863.8 + u, y, -1018 + v], parts);
}

export const ifs: Landmark = {
  id: "ifs",
  name: "苏州国际金融中心",
  x: 7863.8,
  z: -1018,
  radius: 122,
  exclude: solid,
  solid,
  spawn: [7542, -1078, 1.75513, 0.47009],
  draw,
};
