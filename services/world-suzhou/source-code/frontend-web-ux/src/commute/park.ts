import { Glass, Grass, Flags } from "../finishes";
import { local, type Point, type Vec } from "../geography";
import { frame, tone, type Batch } from "../mesh";
import type { Landmark, Sign } from "../region/landmark";
import type { Building } from "../region/survey";
import { faces, shell } from "./blocks";
import { offices, point, rect } from "./offices";
import { signage } from "./signage";

const axis = offices["ms-25"];
const polar = (a: number, r: number): Point => [
  9003.25 + Math.cos(a) * r,
  5593.875 + Math.sin(a) * r,
];
const steel = 0xb9c6c7,
  ash = 0xe1e0d7,
  russet = 0xb55442;
const solid: Point[][] = [Array.from({ length: 48 }, (_, i) => polar((i * Math.PI) / 24, 34.95))];
// Leave the landscaped east approach open. The pond is a crescent
// around the other three sides, with an outer walkway and stone coping.
const pool: Point[] = [];
for (const [r, dir] of [
  [47, 1],
  [38.8, -1],
] as const)
  for (let k = 0; k <= 50; k++) {
    const a = 0.41 + (dir > 0 ? k : 50 - k) * 0.095;
    pool.push(polar(a, r));
  }
solid.push(pool);
const trees: Point[] = [];
for (const s of [-1, 1])
  for (let j = 0; j < 5; j++) {
    const pt = polar(-0.36 + s * (0.38 + j * 0.128), 56);
    trees.push(pt);
    const [x, z] = pt;
    solid.push(
      [
        [-0.68, -0.68],
        [0.68, -0.68],
        [0.68, 0.68],
        [-0.68, 0.68],
      ].map(([u, v]): Point => [x + u!, z + v!]),
    );
  }
const signs: Sign[] = [];
function sign(x: number, y: number, z: number, angle: number, title: string, w: number, h: number) {
  signs.push({ at: [x, y, z], angle, title, w, h, color: "#233d4a", ink: "#f8f6ec" });
}
sign(9043.39, 1.61, 5579.72, -1.935, "SISPARK", 10.68, 2.24);
for (const s of [-1, 1]) solid.push(rect(axis, 69, 2 + 15.65 * s, 0.34, 0.34));
for (const s of [-1, 1]) {
  for (let i = 0; i < 13; i++) {
    const u = -311 + i * 22,
      v = -66 + s * 19;
    if (Math.abs(u + 172) < 10 || Math.abs(u + 215) < 9) continue;
    trees.push(point(axis, u, v));
    solid.push(rect(axis, u, v, 1.29, 1.29));
  }
}
for (let i = 0; i < 8; i++) {
  const u = -295 + i * 39;
  solid.push(rect(axis, u, -60, 0.67, 0.7));
}
function within(h: Building) {
  if (h.estimated || h.kind !== 31 || h.x < 8990 || h.x > 9650 || h.z < 5260 || h.z > 5700) return;
  const [a, v] = local(h.x, h.z, axis, axis.angle);
  if (a < -558 || a > 180 || v < -223 || v > 87) return;
  if (a > -80 && v > -70) return;
  return { a, v, row: v > -38 ? 1 : v < -153 ? 2 : 0 };
}

// Follow the zig-zag offices and courtyards on the survey rather than
// replacing the entire southern and northern rows with two straight bars.
function workplace(b: Batch, h: Building, white: boolean) {
  const wing = within(h);
  if (!wing) return false;
  const { row, a } = wing;
  const east = a > -105;
  const high = (row === 1 ? 6 : row === 2 ? 8 : east ? 9 : 7) * 3.95;
  const pier = row === 1 ? 0xede9dc : 0xe0ded6;
  const band = east ? 0x4c809e : row === 2 ? 0x598584 : 0x486575;
  shell(b, h, high, 0x99afb7, 0x848988, 39, white, ({ box }, len, angle) => {
    b.surface = 0;
    const side = Math.abs(Math.sin(angle - axis.angle)) > 0.68;
    const w = Math.min(len * 0.19, 1.44);
    for (const s of [-1, 1])
      box((len - w) * 0.5 * s, high * 0.501, 0.23, w, high + 0.21, 0.69, pier);
    if (side && len > 10) {
      // The coloured service bays are blind with a narrow slit stair window.
      const d = Math.min(len * 0.67, 10.8);
      box(0, high / 2, 0.101, d, high, 0.31, row === 1 ? russet : band);
      for (let j = 1; j < high / 3.95; j++)
        box(-d * 0.286, j * 3.95 + 0.88, 0.293, 0.93, 2.17, 0.16, 0x354651);
    } else {
      const k = Math.max(1, Math.round(len / (row === 1 ? 8 : 6.6)));
      for (let j = 1; j < k; j++) box((j / k - 0.5) * len, high / 2, 0.18, 0.343, high, 0.52, pier);
      for (let j = 1; j < high / 3.95; j++)
        box(0, j * 3.95, 0.34, len, 0.39, 0.441, j === 2 ? band : 0x82949a);
    }
    box(0, high - 0.56, 0.368, len, 1.08, 0.779, pier);
    box(0, 0.55, 0.146, len, 1.05, 0.32, 0x5b6064);
  });
  return true;
}
function arcade(b: Batch, h: Building, x: number, z: number) {
  const wing = within(h);
  if (!wing) return false;
  faces(h, (u, v, w, a) => {
    if (w < 10 || Math.hypot(x - u, z - v) > 135) return;
    const { box, at } = frame(b, u, v, a);
    const width = Math.min(10.43, w * 0.64);
    box(0, 1.88, 0.39, width, 3.73, 0.154, 0x253f4b);
    for (let j = -3; j <= 3; j++) box((j * width) / 6, 1.93, 0.51, 0.089, 3.7, 0.11, steel);
    box(0, 3.81, 1.51, width + 1.87, 0.23, 3.22, 0x94a7a4);
    for (const s of [-1, 1]) {
      b.beam(
        at(s * width * 0.414, 3.9, 2.83),
        at(s * width * 0.414, 5.24, 0.13),
        0.063,
        0.068,
        steel,
      );
      box(s * 0.185, 1.38, 0.67, 0.061, 0.87, 0.091, 0xdac099);
    }
  });
  return true;
}

// A low glass drum, a skirt of V supports and staggered, individual pale
// circular caps tangent to the elliptic shell of the display pavilion.
function dome(b: Batch, detail: boolean) {
  const tau = Math.PI * 2;
  const at = (a: number, r: number, y: number): Vec => {
    const [x, z] = polar(a, r);
    return [x, y, z];
  };
  const ring = (h: number, r: number, d: number, c: number, top = r) =>
    b.pole(9003.25, h, 5593.875, r, d, c, detail ? 96 : 56, top);
  b.surface = Flags;
  ring(0.013, 38.7, 0.111, 0xc4c7be);
  b.surface = 0;
  b.patch(pool, [], 0.071, 0x367a82);
  for (let i = 0; i < 50; i++) {
    const a = 0.41 + i * 0.095;
    b.beam(at(a, 47, 0.17), at(a + 0.095, 47, 0.17), 0.42, 0.34, 0xc1bca6);
    b.beam(at(a, 38.65, 0.17), at(a + 0.095, 38.65, 0.17), 0.29, 0.34, 0xa8a696);
    if (detail && i % 2 === 0) {
      b.beam(at(a, 47, 0.33), at(a, 47, 1.19), 0.057, 0.057, steel);
      b.beam(at(a, 47, 1.19), at(a + 0.19, 47, 1.19), 0.074, 0.074, steel);
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const a = -0.36 + side * (0.24 + i * 0.05);
      b.beam(at(a, 40, 0.34), at(a, 53, 0.34), 0.96, 0.65, i === 1 ? 0x849858 : 0x58783a);
    }

  b.surface = Glass;
  ring(0.123, 31.38, 8.32, 0x395e6e);
  b.surface = 0;
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36;
    for (const s of [-1, 1])
      b.beam(at(a, 34.4, 0.12), at(a + (s * tau) / 72, 34.9, 8.6), 0.342, 0.432, ash);
    if (detail)
      for (let j = 0; j < 4; j++)
        b.beam(
          at(a + (j * tau) / 144, 31.39, 0.12),
          at(a + (j * tau) / 144, 31.39, 8.6),
          0.119,
          0.115,
          steel,
        );
  }
  ring(8.21, 35.18, 0.67, steel);
  const layers = detail ? 14 : 9;
  const latitude = (i: number) => -0.09 + (1.535 * i) / layers;
  const rad = (i: number) => 35.23 * Math.cos(latitude(i)),
    level = (i: number) => 10.86 + 22.68 * Math.sin(latitude(i));
  for (let i = 0; i < layers; i++) {
    const r = rad(i),
      y = level(i),
      next = rad(i + 1),
      top = level(i + 1);
    b.surface = Glass;
    ring(y, r, top - y, 0x4c7080, next);
    b.surface = 0;
    const n = detail ? Math.round(((next + r) * Math.PI) / 2.38) : 52;
    const angle = Math.atan2(r - next, top - y);
    if (!detail) {
      ring(y + 0.1, r + 0.12, 0.39, 0xabbcc0, r - 0.09);
      continue;
    }
    for (let j = 0; j < n; j++) {
      const a = (tau * (j + (i % 2) * 0.48)) / n;
      const q = (k: number): Vec => {
        const l = (k * tau) / 10,
          t = Math.cos(l) * 0.854,
          h = Math.sin(l) * 0.854;
        const [x, z] = polar(a, (r + next) / 2 + 0.22 - h * Math.sin(angle));
        return [
          x - t * Math.sin(a),
          (y + top) / 2 + h * Math.cos(angle) + 0.15 * Math.sin(angle),
          z + t * Math.cos(a),
        ];
      };
      const c = tone(0xe7eae2, 0.9 + 0.085 * Math.cos(i + j * 0.67));
      for (let k = 1; k < 9; k++) b.tri(q(0), q(k + 1), q(k), c);
    }
  }
  ring(level(layers), rad(layers), 0.62, 0x45545e);
  ring(level(layers) + 0.62, rad(layers) - 0.44, 0.19, 0x90adb4);
  b.box(9042.94, 1.393, 5579.94, 11.18, 2.72, 0.83, 0x233d4a, -1.935);
}

function landscape(b: Batch, detail: boolean) {
  const { at, box } = frame(b, axis.x, axis.z, axis.angle);
  const paint = 0xf3ebe1;
  // Central walk, planted courts and a sheltered walkway. The piers stay
  // clear of the two access streets and the walking paths between wings.
  b.surface = Grass;
  box(-200, 0.011, -65, 282, 0.013, 56.5, 0x75944d);
  box(69, 0.018, 2, 44, 0.015, 46, 0x719544);
  b.surface = Flags;
  box(-189, 0.028, -60, 277, 0.018, 5.9, 0xb6b3a6);
  b.surface = 0;
  box(-158.5, 5.463, -60, 274, 0.225, 4.46, steel);
  box(-158.5, 5.626, -60, 272, 0.1, 3.7, 0x90acb1);
  for (let i = 0; i < 8; i++) {
    const x = -295 + i * 39;
    box(x, 2.711, -60, 0.67, 5.45, 0.7, steel);
    for (const s of [-1, 1]) b.beam(at(x, 3.35, -60), at(x + s * 4.2, 5.42, -60), 0.24, 0.32, ash);
  }
  for (const [x, z] of trees) {
    b.box(x, 0.202, z, 1.44, 0.41, 1.44, 0xa39574, axis.angle);
    b.box(x, 0.406, z, 1.26, 0.056, 1.26, 0x5a6733, axis.angle);
  }
  // The playable court between phases is bounded by low planting.
  box(69, 0.046, 2, 22, 0.04, 35, 0x568583);
  box(69, 0.071, 2, 15, 0.015, 28, 0x5a829d);
  for (const s of [-1, 1]) {
    box(69 + s * 7.5, 0.087, 2, 0.086, 0.012, 28.09, paint);
    box(69, 0.087, 2 + 14 * s, 15, 0.012, 0.081, paint);
    box(69, 0.084, 2 + 11.1 * s, 4.91, 0.011, 5.72, 0x9f6249);
    box(69, 1.73, 2 + 15.65 * s, 0.2, 3.46, 0.2, 0x31474c);
    box(69, 3.52, 2 + 13.11 * s, 1.84, 1.033, 0.117, paint);
    box(69, 3.16, 2 + 12.71 * s, 0.61, 0.104, 0.62, 0xd9723d);
    b.beam(at(69, 2.46, 2 + 15.65 * s), at(69, 3.36, 2 + 13.11 * s), 0.121, 0.12, steel);
    for (let i = 0; i < 8; i++) {
      box(69 + s * 17, 0.385, -15 + i * 4.7, 1.4, 0.63, 4.15, i % 3 ? 0x627e45 : 0x97ac54);
    }
  }
  if (!detail) return;
  box(69, 0.091, 2, 15, 0.011, 0.074, paint);
  for (const side of [-1, 0, 1])
    for (let i = 0; i < 32; i++) {
      const p = (u: number) =>
        at(
          69 + 1.8 * Math.sin((u * Math.PI) / 16),
          0.096,
          2 + side * 8.16 + 1.8 * Math.cos((u * Math.PI) / 16),
        );
      b.beam(p(i), p(i + 1), 0.087, 0.013, paint);
    }
  for (let j = 0; j < 80; j++) box(-294 + 3.43 * j, 5.677, -60, 0.074, 0.11, 4.46, ash);
}
export const park: Landmark = {
  id: "creative-park",
  name: "苏州创意产业园",
  x: 9325,
  z: 5466,
  radius: 405,
  spawn: [9076, 5567, -1.95, 0.108],
  solid,
  trees,
  signs,
  lettering: signage,
  exclude: [rect(axis, -530, -57.6, 75, 72)],
  openSpace: [rect(axis, -170, -64, 335, 45)],
  keepClear: (x, z) => {
    const [u, v] = local(x, z, axis, axis.angle);
    return (u > -340 && u < 220 && v > -95 && v < 98) || Math.hypot(x - 9003, z - 5594) < 80;
  },
  draw(b, detail) {
    dome(b, detail);
    landscape(b, detail);
  },
  facade: workplace,
  detailFacade: arcade,
};
