import { addSolids, type Kit } from "./sculta-parts";
import { Flags, Glass, Lime, Grass } from "../finishes";
import type { Point, Vec } from "../geography";
import type { Batch } from "../mesh";
import { gardenTree, inscription, rectangle } from "./north-detail";
import type { Landmark } from "./landmark";

// The ten independent quadrilaterals in OSM relation 17918221, in way order
// 1306272022..31. Only the centres are survey data. Heights and falls are art direction.
const halls: [x: number, z: number, height: number, dx: number, dz: number][] = [
  [-8233.23, 2553.15, 19, 0.09, 0],
  [-8203.84, 2553.58, 23, 0, -0.11],
  [-8203.41, 2583.61, 17, 0.13, 0],
  [-8174.65, 2583.09, 23.2, 0, 0],
  [-8202.78, 2614.66, 22.7, -0.085, 0],
  [-8174.5, 2614.29, 21, 0, 0.166],
  [-8231.84, 2615.35, 17.6, 0, -0.09],
  [-8203.04, 2645.93, 18.1, 0.106, 0],
  [-8231.53, 2646.56, 22, 0, -0.14],
  [-8260.16, 2646.71, 13.5, 0, 0.073],
];
const half = 12.75,
  stone = 0xc4c2b9,
  zinc = 0x83847e,
  bronze = 0x604e3e;
const gate = halls[3]!;
const links: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [2, 4],
  [3, 5],
  [4, 5],
  [4, 6],
  [4, 7],
  [6, 8],
  [7, 8],
  [8, 9],
];
const sign: [number, number] = [-8143, 2595];
const trees = [
  [-8152.1, 2599.5, 7.3],
  [-8155.6, 2604, 6.4],
  [-8149, 2566.1, 7.6],
  [-8157.7, 2562.1, 6.6],
] as const;

function gallery(b: Batch, h: (typeof halls)[number], detail: boolean, parts?: Kit) {
  const [x, z, high, dx, dz] = h;
  const corner = (s: number, t: number, y: number): Vec => [x + s * half, y, z + t * half];
  const top = (s: number, t: number): Vec => corner(s, t, high + half * (s * dx + t * dz));
  const roof = [top(-1, 1), top(1, 1), top(1, -1), top(-1, -1)];
  b.surface = Lime;
  for (let i = 0; i < 4; i++) {
    if (i === 1 && h === gate) continue;
    const a = roof[i]!,
      c = roof[(i + 1) % 4]!;
    b.quad([a[0], 0, a[2]], [c[0], 0, c[2]], c, a, stone, 0xb1afa7);
    if (detail) {
      b.beam(a, c, 0.21, 0.19, zinc);
      const alongX = i % 2 === 0;
      for (let j = 0.37; j < Math.min(a[1], c[1]) - 0.7; j += 1.23) {
        const e = (a[0] + c[0]) / 2,
          f = (a[2] + c[2]) / 2;
        b.box(e, j, f, alongX ? 25.43 : 0.084, 0.036, alongX ? 0.084 : 25.43, 0xa6a59e);
      }
    }
  }
  b.surface = 0;
  b.quad(roof[0]!, roof[1]!, roof[2]!, roof[3]!, 0xb5aea0);
  if (detail) {
    if (parts) {
      addSolids(
        b,
        (u, h, v) => [x + u, high + u * dx + v * dz + h, z + v],
        parts,
        (k) => k === "Skylight",
      );
      return;
    }
    // One flush strip skylight follows each pitched roof plane.
    const glass = (u: number, v: number): Vec => [x + u, high + u * dx + v * dz + 0.064, z + v];
    b.surface = Glass;
    b.quad(glass(-10, 9), glass(10, 9), glass(10, 7), glass(-10, 7), 0x88a8ae);
    b.surface = 0;
    for (let i = -10; i <= 10; i += 2) b.beam(glass(i, 9), glass(i, 7), 0.082, 0.081, bronze);
  }
}

function entry(b: Batch, detail: boolean) {
  const [x, z, h] = gate;
  // On the east facade, positive u points north and positive v comes toward the forecourt.
  const at = (u: number, y: number, v = 0): Vec => [x + half + v, y, z - u];
  const panel = (a: number, c: number, base: number, top: number, color: number, v = 0) => {
    b.quad(at(a, base, v), at(c, base, v), at(c, top, v), at(a, top, v), color);
  };
  b.surface = Lime;
  for (const s of [-1, 1]) {
    panel(s === 1 ? 7 : -half, s === 1 ? half : -7, 0, 5.1, stone);
    b.quad(at(7 * s, 0), at(7 * s, 0, -1.88), at(7 * s, 5.1, -1.88), at(7 * s, 5.1), zinc);
  }
  b.quad(at(-7, 5.1), at(7, 5.1), at(7, 5.1, -1.88), at(-7, 5.1, -1.88), 0x958974);
  b.surface = Glass;
  panel(-7, 7, 0, 5.1, 0x344851, -1.88);
  b.surface = Lime;
  if (!detail) {
    panel(-half, half, 5.1, h, stone);
    return;
  }
  // A thin perforated masonry screen. Slots become denser towards the parapet.
  // Expose the deep glazing and recess each opening on all four edges.
  panel(-half, half, 5.1, h, 0x2d3334, -0.245);
  for (let row = 0; row < 23; row++) {
    const y = 5.1 + row * 0.77;
    panel(-half, half, y, y + 0.542, stone);
    let start = -half;
    for (let col = 0; col < 18; col++) {
      if ((col * 7 + row * 19 + col * row * 3) % 29 > 9 + row * 0.92) continue;
      const a = (col - 8.5) * 1.326 - 0.324,
        c = a + 0.648;
      panel(start, a, y + 0.542, y + 0.77, stone);
      const p = [at(a, y + 0.542), at(c, y + 0.542), at(c, y + 0.77), at(a, y + 0.77)];
      for (let k = 0; k < 4; k++) {
        const r = p[k]!,
          q = p[(k + 1) % 4]!;
        b.quad(
          r,
          q,
          [q[0] - 0.245, q[1], q[2]],
          [r[0] - 0.245, r[1], r[2]],
          k === 0 ? 0xa4a092 : 0x6a6861,
        );
      }
      start = c;
    }
    panel(start, half, y + 0.542, y + 0.77, stone);
  }
  panel(-half, half, 5.1 + 23 * 0.77, h, stone);
  b.surface = 0;
  for (let i = 0; i <= 10; i++)
    b.beam(at(-7 + i * 1.4, 0, -1.77), at(-7 + i * 1.4, 5.1, -1.77), 0.106, 0.14, bronze);
  for (const y of [0.14, 3.04, 4.12]) b.beam(at(-7, y, -1.76), at(7, y, -1.76), 0.14, 0.11, bronze);
  for (const u of [-2.7, -1.5, 1.5, 2.7])
    b.beam(at(u, 0.77, -1.58), at(u, 1.75, -1.58), 0.069, 0.062, 0xd0b68a);
  inscription(
    b,
    ["苏", "州", "博", "物", "馆", "西", "馆"],
    at(9.76, 2.29, 0.077),
    -Math.PI / 2,
    0.54,
    0.71,
    bronze,
    0.043,
  );
}

function museum(b: Batch, detail: boolean, parts?: Kit) {
  const initial = b.surface;
  for (const h of halls) gallery(b, h, detail, parts);
  entry(b, detail);
  for (const [i, j] of links) {
    const [x, z, h] = halls[i]!,
      [e, f, k] = halls[j]!;
    const alongX = Math.abs(e - x) > Math.abs(f - z);
    const d = Math.max(Math.abs(e - x), Math.abs(f - z)) - 2 * half;
    const height = Math.min(h, k) - 8.2;
    const cx = (x + e) / 2,
      cz = (z + f) / 2;
    const deck = (y: number, rise: number, tint: number) =>
      b.box(cx, y, cz, alongX ? d : 16, rise, alongX ? 16 : d, tint);
    b.surface = Glass;
    deck(6.6 + height / 2, height, 0x75939d);
    b.surface = 0;
    deck(6.35, 0.5, 0x746f62);
    deck(6.74 + height, 0.28, zinc);
    if (detail) {
      deck(6.6 + 0.49 * height, 0.17, bronze);
      for (const s of [-1, 1])
        b.box(
          cx + (alongX ? 0 : s * 8),
          6.6 + height / 2,
          cz + (alongX ? s * 8 : 0),
          0.163,
          height,
          0.163,
          bronze,
        );
    }
  }
  if (detail) {
    // The eastern forecourt stays inside the park boundary and away from Changjiang Road.
    for (const [x, z, h] of trees) gardenTree(b, x, z, h);
    b.surface = Flags;
    b.box(-8145.2, 0.012, 2584.2, 33.2, 0.024, 25.6, 0xc7c4bc);
    b.surface = Grass;
    b.box(-8143, 0.03, 2598.2, 13, 0.06, 9.4, 0x7a9554);
    b.surface = Lime;
    b.box(sign[0], 0.36, sign[1], 0.71, 0.72, 9.13, stone);
    b.surface = 0;
    inscription(
      b,
      ["苏", "州", "博", "物", "馆", "西", "馆"],
      [sign[0], 0.784, sign[1]],
      -Math.PI / 2,
      0.914,
      1.21,
      0xf4efe3,
      0.095,
    );
  }
  b.surface = initial;
}

const footprints = halls.map(([x, z]) => rectangle(x, z, 0, 2 * half, 2 * half));
const [gx, gz] = gate;
const door: Point[] = [
  [gx - half, gz - half],
  [gx + half, gz - half],
  [gx + half, gz - 7],
  [gx + half - 1.88, gz - 7],
  [gx + half - 1.88, gz + 7],
  [gx + half, gz + 7],
  [gx + half, gz + half],
  [gx - half, gz + half],
];
export const west: Landmark = {
  id: "museum-west",
  name: "苏州博物馆西馆",
  x: -8211.9,
  z: 2605.7,
  radius: 105,
  exclude: footprints,
  solid: [
    ...footprints.map((p, i) => (i === 3 ? door : p)),
    rectangle(...sign, 0, 0.71, 9.13),
    ...trees.map(([x, z, h]) => rectangle(x, z, 0, h * 0.048, h * 0.048)),
  ],
  spawn: [-8126, 2580, -1.657, 0.235],
  draw: museum,
};
