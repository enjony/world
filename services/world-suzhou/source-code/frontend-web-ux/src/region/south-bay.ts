import { section, low, high, type Station } from "./bay-curves";
import { addSolids, type Kit } from "./sculta-parts";
import { planting } from "./south-planting";
import { Glass, Rock } from "../finishes";
import { lerp, type Point, type Vec } from "../geography";
import { type Batch, frame, tone } from "../mesh";
import type { Landmark } from "./landmark";

const x = -4573,
  z = 20045;
const global = (polygon: Point[]) => polygon.map(([u, v]): Point => [x + u, z + v]);

// Ground plans, OSM 1354966305, 1354966308 and 1354966309. The two
// overlapping "buildings" crossing the plaza are the elevated ribbons.
const opera = global([
  [-22, -230],
  [15, -230],
  [29, -200],
  [40, -168],
  [43, -147],
  [46, -120],
  [45, -89],
  [42, -72],
  [38, -57],
  [29, -52],
  [19, -48],
  [6, -45],
  [-7, -46],
  [-16, -48],
  [-26, -50],
  [-36, -55],
  [-47, -62],
  [-53, -87],
  [-56, -107],
  [-56, -127],
  [-54, -143],
  [-52, -160],
  [-46, -179],
  [-38, -198],
]);
const museum = global([
  [35, 41],
  [53, 85],
  [64, 138],
  [62, 214],
  [33, 227],
  [24, 221],
  [13, 195],
  [5, 162],
  [4, 124],
  [9, 95],
  [24, 60],
]);
const digital = global([
  [-27, 58],
  [-8, 75],
  [-3, 121],
  [-5, 182],
  [-16, 238],
  [-29, 238],
  [-39, 201],
  [-48, 177],
  [-49, 139],
  [-49, 96],
  [-42, 59],
]);

function ribbon(b: Batch, stations: Station[], detail: boolean) {
  const steps = detail ? 5 : 1,
    strips = detail ? 6 : 2;
  const slices = (stations.length - 1) * steps;
  function cut(i: number) {
    const seg = Math.min(Math.floor(i / steps), stations.length - 2);
    const [s, left, h, right, k] = section(stations, seg, i / steps - seg);
    const span = Math.hypot(right - left, k - h);
    const dx = -(k - h) / span,
      dy = (right - left) / span;
    const point = (u: number, thickness: number): Vec => {
      const crown = thickness + span * 0.028 * Math.sin(u * Math.PI);
      return [x + lerp(left, right, u) + crown * dx, lerp(h, k, u) + crown * dy, z + s];
    };
    const top: Vec[] = [],
      under: Vec[] = [];
    for (let i = 0; i <= strips; i++) {
      top.push(point(i / strips, 0.42));
      under.push(point(i / strips, -0.42));
    }
    return { top, under };
  }
  b.surface = 0;
  let a = cut(0);
  for (let i = 1; i <= slices; i++) {
    const c = cut(i);
    for (let j = 0; j < strips; j++) {
      const tint = detail ? tone(0xe4e9ef, 0.96 + ((i + 2 * j) % 5) * 0.012) : 0xe4e9ef;
      b.quad(a.top[j]!, c.top[j]!, c.top[j + 1]!, a.top[j + 1]!, tint);
      b.quad(
        a.under[j]!,
        a.under[j + 1]!,
        c.under[j + 1]!,
        c.under[j]!,
        stations === high ? 0xe7e9eb : 0xcbd4dc,
      );
      if (i === 1) b.quad(a.top[j]!, a.top[j + 1]!, a.under[j + 1]!, a.under[j]!, 0xc6c9cb);
      if (i === slices) b.quad(c.top[j + 1]!, c.top[j]!, c.under[j]!, c.under[j + 1]!, 0xc6c9cb);
    }
    b.quad(a.top[0]!, a.under[0]!, c.under[0]!, c.top[0]!, 0xfdf8ef);
    b.quad(a.top[strips]!, c.top[strips]!, c.under[strips]!, a.under[strips]!, 0xfdf8ef);
    a = c;
  }
}

// The roof remains opaque. The glazed foyer rises towards the main axis.
// A silver fin at each bay lands on the sill and under the curved frieze.
function hall(b: Batch, ring: Point[], roof: number, frieze: number, detail: boolean) {
  const glazing = ([east, south]: Point) => {
    const axis = ring === opera ? (south - z + 230) / 185 : (z + 238 - south) / 197;
    return 6 + axis * 11 + 1.9 * Math.cos((east - x) / 16);
  };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!,
      c = ring[(i + 1) % ring.length]!;
    const dx = c[0] - a[0],
      dz = c[1] - a[1],
      length = Math.hypot(dx, dz);
    const at = (u: number, y: number): Vec => [a[0] + dx * u, y, a[1] + dz * u];
    const h = glazing(a),
      k = glazing(c);
    b.surface = Glass;
    b.quad(at(1, 0), at(0, 0), at(0, h), at(1, k), ring === opera ? 0x83a7af : 0x6a8a97, 0x344c59);
    b.surface = 0;
    b.quad(at(1, k), at(0, h), at(0, roof), at(1, roof), frieze, tone(frieze, 0.84));
    if (!detail) continue;
    const angle = Math.atan2(dz, dx),
      n = Math.ceil(length / 2.65);
    const { box } = frame(b, a[0], a[1], angle);
    for (let j = 0; j < n; j++) {
      const u = j / n,
        height = lerp(h, k, u);
      box(u * length, height / 2, -0.17, 0.17, height, 0.47, 0xd8ddd8);
    }
    box(length / 2, 3.95, -0.04, length, 0.12, 0.21, 0x80949e);
    box(length / 2, 0.18, -0.02, length, 0.36, 0.24, 0xbec2bf);
  }
  b.surface = Rock;
  b.patch(ring, [], roof, 0x8d9ca8);
}

const forks = [
  { curve: low, i: 8, foot: -19 },
  { curve: low, i: 12, foot: 23 },
  { curve: high, i: 7, foot: 12 },
  { curve: high, i: 10, foot: -22 },
];

const foliage = planting([
  [-4681, 20022, 7.8],
  [-4677, 20034, 5.6],
  [-4692, 19996, 6.6],
  [-4704, 19967, 6.1],
  [-4685, 20149, 6.4],
  [-4673, 20125, 5.7],
  [-4698, 20174, 6.6],
  [-4674, 20161, 7.9],
]);
export const bay: Landmark = {
  id: "bay",
  name: "苏州湾文化中心",
  x,
  z,
  radius: 270,
  exclude: [
    opera,
    museum,
    digital,
    global([
      [-66, -24],
      [8, -24],
      [8, 16],
      [-66, 16],
    ]),
  ],
  solid: [
    ...foliage.trunks,
    opera,
    museum,
    digital,
    ...forks.map(({ curve, i, foot: u }) => {
      const s = curve[i]![0];
      return global([
        [u - 1.7, s - 1.35],
        [u + 1.7, s - 1.35],
        [u + 1.7, s + 1.35],
        [u - 1.7, s + 1.35],
      ]);
    }),
  ],
  spawn: [-4738, 20134, 1.12842, 0.111],
  draw(b, detail, parts?: Kit) {
    const surface = b.surface;
    hall(b, opera, 25, 0xeeb058, detail);
    hall(b, museum, 23, 0xede8e0, detail);
    hall(b, digital, 21, 0xe2dfd9, detail);
    const { at, box } = frame(b, x, z, 0);
    b.surface = 0;
    box(-4, 28, -135, 49, 6, 54, 0xb7bec3);
    box(-4, 31.22, -135, 51, 0.47, 56, 0xe5e9ec);
    box(26, 24.5, 134, 29, 3, 56, 0xb8c4ca);
    box(-21, 22.5, 130, 26, 3, 50, 0xb2bbc3);
    for (const { curve, i, foot } of forks) {
      const s = curve[i]![0];
      for (const sign of [-1, 1]) {
        const target = i + (sign < 0 ? -1 : 0),
          t = sign < 0 ? 0.8 : 0.2;
        const [v, left, h, right, k] = detail
          ? section(curve, target, t)
          : (curve[target]!.map((p, j) => lerp(p, curve[target + 1]![j]!, t)) as Station);
        const u = 0.5 + sign * 0.14;
        const crown = 0.022 * Math.hypot(right - left, k - h);
        b.beam(
          at(foot, 0.1, s),
          at(lerp(left, right, u), lerp(h, k, u) + crown, v),
          1.04,
          1.06,
          0xe1e5e4,
        );
      }
      b.pole(x + foot, 0, z + s, 0.95, 0.65, 0x99a0a2, 8);
    }
    ribbon(b, low, detail);
    ribbon(b, high, detail);
    if (detail && parts) addSolids(b, at, parts);
    foliage.draw(b, detail);
    b.surface = surface;
  },
};
