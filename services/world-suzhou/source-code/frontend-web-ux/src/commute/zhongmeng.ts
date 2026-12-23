import { Glass, Grass, TowerGlass } from "../finishes";
import { frame, type Batch } from "../mesh";
import { addSolids, type Kit } from "../region/sculta-parts";
import type { Landmark, Sign } from "../region/landmark";
import { offices, point, rect, obstruction, type Block } from "./offices";
import { dropOff, interiors, lobbySigns } from "./lobby";
import { signage } from "./signage";
import { transform, type Point } from "../geography";

// In the rotated entrance frame +v is west and +u is south. The large L
// and the smaller north block have independent roofs. Breaks between
// upper units form two-storey gardens open to the sky on the final tier.
const site = offices.zhongmeng;
const amber = 0xd68a3a;
type Unit = [u1: number, u2: number, v1: number, v2: number];
// The street photos and the published sections show three bands of
// double-height units above the recessed lobby. Leave the outer bays
// physically open: a continuous slab behind a dark pane hides the skyline.
const tiers: Unit[][] = [
  // Lower gardens and the landing below the west overhang.
  [
    [-31, -20, 26, 43],
    [-20, -14, 26, 34],
    [-14, 8, 26, 44],
    [8, 14, 25, 33],
    [14, 35, 22, 44],
    [14, 35, -1, 22],
    [14, 26, -8, -1],
    [14, 35, -31, -8],
    [14, 27, -38, -31],
    [14, 35, -44, -38],
    [-34, -16, -44, 15],
    [-16, 3, -44, -23],
  ],
  // Offset from the piers, the southwest corner projects well beyond the
  // upper roof. A through-slot separates the two entrance canopies.
  [
    [-31, -6, 26, 47],
    [0.6, 35, 26, 52],
    [14, 35, 18, 26],
    [14, 27, 11, 18],
    [14, 35, -13, 11],
    [14, 26, -20, -13],
    [14, 35, -44, -20],
    [-34, -16, -44, 15],
    [-16, 3, -44, -23],
  ],
  // West parapet in three parts (narrow, wide, medium) and south terraces.
  [
    [-31, -20, 26, 44],
    [-13.5, 10, 26, 44],
    [16.6, 35, 24, 44],
    [14, 26, 17, 24],
    [14, 35, -6, 17],
    [14, 27, -13, -6],
    [14, 35, -36, -13],
    [14, 27, -44, -36],
    [-34, -16, -44, -21],
    [-29, -16, -21, -14],
    [-34, -16, -14, 15],
    [-16, 3, -44, -23],
  ],
];
const bottom: Block[] = [
  [-19.9, 33.44, 24.8, 20.12],
  [12.24, 33.44, 7.28, 20.12],
  [23, 0, 16, 74.98],
  [-24, -14.5, 15.9, 57],
  [-7, -33.7, 18.42, 18.78],
];
const solid = [
  ...bottom.map((r) => rect(site, ...r)),
  rect(site, site.door, 26.3, 15.06, 2.4),
  ...[-1, 1].map((s) => rect(site, site.door + s * 4.62, site.front, 6, 0.28)),
  ...obstruction(site),
  ...Array.from({ length: 4 }, (_, i) => rect(site, 14.6 + 6 * i, 40, 1.47, 2.24)),
  rect(site, 13, 24.4, 8.32, 6.3),
  rect(site, -26, -6, 14.8, 8.3),
  rect(site, 23, -14, 8.4, 14.2),
];
const signs: Sign[] = lobbySigns(site);
// Face the low monument towards the drop-off. Hold the first planting bed
// behind the lettering and leave a clear view from across the drive.
const [baseX, baseZ] = point(site, 17.7, 52.5);
const boardAngle = site.angle + 0.4;
const corner = (u: number, v: number) => transform(baseX, baseZ, boardAngle, u, v);
solid.push([corner(-5.85, -0.87), corner(5.85, -0.87), corner(5.85, 0.87), corner(-5.85, 0.87)]);
const trees: Point[] = [];
function plant(u: number, v: number) {
  trees.push(point(site, u, v));
  solid.push(rect(site, u, v, 1.3, 1.3));
}
for (const s of [-1, 1])
  for (let i = 0; i < 6; i++) {
    const u = site.door + s * (10 + i * 4.56);
    plant(u, s > 0 && i < 3 ? 48 + i * 1.45 : 53.8);
    plant(u + (s > 0 ? 4.56 : 0), 70.6);
  }
const [logoX, logoZ] = corner(0, 0.52);
signs.push({
  at: [logoX, 1.28, logoZ],
  angle: boardAngle,
  w: 10,
  h: 1.69,
  title: "中盟科技大厦",
  color: "#434c4d",
});

function draw(b: Batch, detail: boolean, parts?: Kit) {
  const o = site;
  const { at, box } = frame(b, o.x, o.z, o.angle);
  const floor = 8.4;
  const tint = [0x8daac5, 0x98b6ce, 0x85a3bc, 0x95afc4];
  for (const [x, z, w, d] of bottom) {
    b.surface = Glass;
    box(x, 4.11, z, w, 8.21, d, 0x375567);
    b.surface = 0;
    for (const s of [-1, 1]) {
      for (let i = 0; i <= w; i += 1.54)
        box(x + i - w / 2, 4.16, z + (s * d) / 2, 0.083, 8.32, 0.18, 0x40545b);
      for (let i = 0; i <= d; i += 1.54)
        box(x + (s * w) / 2, 4.16, z + i - d / 2, 0.18, 8.32, 0.089, 0x4e5b5c);
      box(x, 4.2, z + (s * d) / 2, w, 0.166, 0.18, 0x253440);
    }
  }
  box(1, 6.47, 33.4, 15.16, 3.58, 20.16, 0x4b6571);
  const exposed = (u: number, v: number, tier: Unit[]) =>
    !tier.some(([x, z, l, r]) => u > x && u < z && v > l && v < r);
  // Trim the glass band rhythm against neighbouring bays, avoiding double
  // glass in coincident faces. Each tier carries its own deep orange reveal.
  for (const [k, tier] of tiers.entries()) {
    const y = floor * (k + 1);
    for (const [index, [a, c, d, e]] of tier.entries()) {
      const u = (a + c) / 2,
        v = (d + e) / 2,
        w = c - a,
        depth = e - d;
      const recess = w < 9 || depth < 9;
      const body = recess ? 0x324c5e : tint[(k + index) % 4]!;
      b.surface = Glass;
      box(u, y + 4.27, v, w - 0.038, 8.13, depth - 0.038, body);
      b.surface = 0;
      box(u, y + 0.102, v, w - 0.01, 0.204, depth - 0.01, amber);
      box(u, y + 8.346, v, w - 0.015, 0.107, depth - 0.015, 0x34495c);
      for (const side of [-1, 1]) {
        for (const turn of [false, true]) {
          const center = turn ? v : u,
            len = turn ? depth : w,
            p = turn ? u + (side * w) / 2 : v + (side * depth) / 2;
          const outer = (t: number, h: number, offset: number) =>
            turn ? at(p + offset * side, h, t) : at(t, h, p + offset * side);
          const has = (q: number) =>
            turn ? exposed(p + 0.01 * side, q, tier) : exposed(q, p + 0.01 * side, tier);
          const n = Math.max(1, Math.round(len / 2.07));
          let start: number | undefined;
          for (let j = 0; j <= n; j++) {
            const t = center - len / 2 + (j * len) / n;
            if (j < n && has(t + (len / n) * 0.5)) {
              start ??= t;
              if (detail) {
                const x = t + len / n;
                for (let f = 0; f < 2; f++) {
                  const c = recess ? 0x344c5b : tint[(j * 13 + index + f * 7 + k * 5) % 4]!;
                  const q = y + 0.22 + f * 4.04;
                  const lo = outer(t, q, 0.004),
                    right = outer(x, q, 0.004),
                    hi = outer(x, q + 4.06, 0.004),
                    left = outer(t, q + 4.06, 0.004);
                  b.surface = TowerGlass;
                  if ((side === 1) !== turn) b.quad(lo, right, hi, left, c);
                  else b.quad(right, lo, left, hi, c);
                }
                b.surface = 0;
              }
              continue;
            }
            if (start === undefined) continue;
            for (let h = 1; h < 8; h++) {
              const level = y + 1.045 * h;
              b.beam(
                outer(start, level, 0.062),
                outer(t, level, 0.062),
                0.155,
                h === 4 ? 0.159 : 0.111,
                0x213949,
              );
            }
            start = undefined;
          }
        }
      }
      if (k === 2) {
        box(u, y + 8.464, v, w - 0.165, 0.2, depth - 0.165, 0xcecebf);
        b.surface = Grass;
        box(u, y + 8.596, v, w - 1.9, 0.145, depth - 1.83, 0x99a351);
        b.surface = 0;
        for (const s of [-1, 1]) {
          box(u, y + 8.85, v + s * (depth / 2 - 0.2), w, 0.81, 0.26, 0xdad8ca);
          box(u + s * (w / 2 - 0.2), y + 8.85, v, 0.26, 0.81, depth, 0xe4e1d3);
        }
      }
    }
  }
  if (parts) addSolids(b, at, parts);
  else {
    for (const [u, v, w, d, h] of [
      [13, 24.4, 8.3, 6.3, 37.8],
      [-26, -6, 14.8, 8.3, 36.5],
      [23, -14, 8.4, 14.2, 35.9],
    ] as const)
      box(u, h / 2, v, w, h, d, amber);
    for (let j = 0; j < 4; j++)
      b.beam(
        at(14.6 + j * 6, 0, 40),
        at(14.6 + j * 6 + (j % 2 ? 1.55 : -1.55), 8.4, 40),
        2.3,
        2.7,
        0x898984,
      );
  }
  // Cores rise above the finished roof, with an alternating light panel motif.
  for (const [x, z, w, d, top] of [
    [13, 24.4, 8.3, 6.3, 37.8],
    [-26, -6, 14.8, 8.3, 36.5],
    [23, -14, 8.4, 14.2, 35.9],
  ] as const) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < w - 0.5; j += 1.25)
        box(x - w / 2 + j, top - 1.44, z + (side * d) / 2, 0.033, 2.84, 0.04, 0xa86b34);
      for (let j = 0; j < d - 0.5; j += 1.25)
        box(x + (side * w) / 2, top - 1.44, z - d / 2 + j, 0.041, 2.84, 0.035, 0xa86b34);
    }
    box(x, top + 0.157, z, w + 0.26, 0.308, d + 0.26, 0xece5d8);
    for (let i = 0; i < 4; i++)
      box(x - w / 3 + (i * w) / 4, top - 1, z + d / 2, 0.54, 0.6, 0.13, 0xd9d9ca);
  }
  // Open sky above the courtyard. The small bridge joins the two buildings
  // below the second band, away from the recessed main entrance.
  for (const y of [6.06, 19.4]) {
    b.surface = Glass;
    box(-23, y, 20.5, 4.18, 3, 11, 0x547686);
    b.surface = 0;
    box(-23, y - 1.61, 20.5, 4.64, 0.29, 11, amber);
    box(-23, y + 1.55, 20.5, 4.56, 0.22, 11, 0xb8bdc2);
    for (let j = 0; j < 8; j++)
      for (const s of [-1, 1]) box(-23 + s * 2.12, y, 15 + j * 1.46, 0.089, 3.1, 0.114, 0x192f3a);
  }
  // Low parapets, timber planters, shrubs and the fine guardrail at each
  // sky garden. Local +v is outward, including on the south elevation.
  function patio(u: number, y: number, v: number, w: number, d: number, south = false) {
    const [x, z] = point(o, u, v);
    const patch = frame(b, x, z, o.angle + (south ? -Math.PI / 2 : 0));
    const ledge = (
      u: number,
      h: number,
      v: number,
      w: number,
      t: number,
      d: number,
      color: number,
    ) => patch.box(u, y + h, v, w, t, d, color);
    ledge(0, 0.078, 0, w, 0.155, d, 0xb88354);
    ledge(0, 0.548, -0.36, w * 0.61, 0.872, 1.56, 0x986340);
    ledge(0, 0.98, -0.36, w * 0.63, 0.12, 1.68, 0xc08c65);
    for (let i = -2; i <= 2; i++) {
      const [a, , c] = patch.at(i * 0.64, 0, -0.36);
      b.pole(a, y + 1.039, c, 0.65, 1.1 + ((i + 2) % 3) * 0.39, 0x638037, 7, 0.37);
    }
    ledge(0, 1.25, d / 2, w, 0.077, 0.076, 0x425869);
    ledge(0, 0.26, d / 2, w, 0.058, 0.064, 0xd1d3c9);
    for (let j = 0; j <= 4; j++)
      ledge((j / 4 - 0.5) * (w - 0.13), 0.68, d / 2, 0.065, 1.12, 0.063, 0x526879);
  }
  for (const [u, y, v, w, d] of [
    [-17, 8.4, 38, 6, 8],
    [11, 8.4, 38, 6, 9],
    [-2.7, 16.8, 39, 6.6, 9],
    [-16.75, 25.2, 40.5, 6.5, 12],
    [13.3, 25.2, 40.5, 6.6, 12],
  ] as const)
    patio(u, y, v, w, d);
  for (const [y, v] of [
    [8.4, -4.5],
    [8.4, -34.5],
    [16.8, 14.5],
    [16.8, -16.5],
    [25.2, 20.5],
    [25.2, -9.5],
  ] as const)
    patio(30.81, y, v, 7, 7.4, true);
  for (let j = 0; j < 8; j++) {
    const x = -30 + j * 1.95;
    box(x, 34.72, -33, 1.57, 1.31, 4.33, 0xb4b6b0);
    for (let i = 0; i < 2; i++) {
      const [u, , v] = at(x, 0, -34 + i * 2.1);
      b.pole(u, 35.39, v, 0.52, 0.121, 0x3c5559, 12);
    }
  }
  b.box(baseX, 1.12, baseZ, 10.96, 2.23, 0.97, 0x434c4d, boardAngle);
  b.box(baseX, 0.17, baseZ, 11.7, 0.34, 1.74, 0x797e75, boardAngle);
  interiors(b, o, detail);
}
export const zhongmeng: Landmark = {
  id: site.id,
  name: site.name,
  x: site.x,
  z: site.z,
  radius: 104,
  spawn: [...point(site, site.door, 94), site.angle, 0.22],
  exclude: [rect(site, 0, 0, 74, 97)],
  openSpace: [rect(site, 2, 4, 107, 135)],
  trees,
  solid,
  draw,
  lettering: signage,
  signs,
  paving(b, white, detail) {
    const { box } = frame(b, site.x, site.z, site.angle);
    b.surface = 40;
    box(0, 0.019, 3, 105, 0.027, 135, white ? 0xe6e6e0 : 0xbcbba9);
    box(0, 0.039, site.park + 2, 104, 0.013, 8.25, white ? 0xffffff : 0x586065);
    box(-47, 0.045, 70, 8.26, 0.016, 18.5, white ? 0xffffff : 0x586065);
    box(47, 0.045, 70, 8.26, 0.016, 18.5, white ? 0xffffff : 0x586065);
    b.surface = 0;
    if (detail && !white) dropOff(b, site);
  },
};
