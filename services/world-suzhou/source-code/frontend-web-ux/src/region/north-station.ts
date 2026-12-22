import { addSolids, type Kit } from "./sculta-parts";
import type { Landmark } from "./landmark";
import { Glass, Flags } from "../finishes";
import { transform, type Point, type Vec } from "../geography";
import { frame, type Batch } from "../mesh";
import { inscription, rectangle } from "./north-detail";

// The canopy outline is w476958172. Platform edges w476958170/1 define the rail axis.
const x = 845.8,
  z = -12047,
  angle = 0.555;
const world = (u: number, v: number): Point => transform(x, z, angle, u, v);
const halls: [number, number, number, number][] = [
  [-29.5, -2.5, 61, 65],
  [43.5, -2.5, 61, 65],
  [-13.5, 46.8, 29, 33.6],
  [27.5, 46.8, 29, 33.6],
];
const piers: [number, number, number, number][] = [];
for (const u of [-198, -163, -128, -93, -66, 78, 108, 138, 168, 198])
  for (const v of [-20, 11]) piers.push([u, v, 2.8, 3.2]);
const lights = [
  [-16, 88],
  [30, 88],
  [-27, 107],
  [41, 107],
] as const;
const side = [-1, 1] as const;
const white = 0xe4e3db,
  steel = 0x929c9e,
  seam = 0x4d626a,
  red = 0xc9232a;

function building(b: Batch, detail: boolean, parts?: Kit) {
  const { at, box } = frame(b, x, z, angle);
  const initial = b.surface;
  // Cut a twelve-metre public cross-passage through the concourse and south extension.
  b.surface = Glass;
  for (const [u, v, w, d] of halls) {
    const h = v > 0 ? 5.4 : 8.55;
    box(u, h / 2, v, w, h, d, 0x3d5b61);
  }
  b.surface = 0;
  for (const [u, v, w, d] of piers) {
    box(u, 4.15, v, w, 8.3, d, 0xabaea9);
    if (detail) box(u, 7.6, v, w + 1.5, 1.1, d + 1.6, 0xcecec6);
  }
  // Let streets.ts carry all six through tracks and their trestles at y=4.892.
  // The common soffit meets the surveyed bridge undersides and stays walkable below.
  box(4, 4.076, -7.83, 450, 0.38, 49.6, steel);
  for (const v of [-22.7, 8.1]) box(4, 4.86, v, 450, 1.21, 10, white);
  for (const u of [-215, 222]) box(u, 2.02, -5, 3, 4.04, 5, steel);
  for (const t of side) {
    box(7 + 138.25 * t, 15.91, -2, 126.5, 12.72, 59, white);
    if (detail) {
      for (let i = 0; i < 12; i++) {
        const a = 7 + t * (81 + i * 9.45);
        box(a, 16.36, 28.39, 5.73, 0.96, 0.12, seam);
        box(a, 16.36, -32.39, 5.73, 0.96, 0.12, seam);
      }
    }
  }
  if (detail)
    for (const v of [-22.7, 8.1])
      for (const edge of side) box(4, 5.477, v + edge * 4.49, 450, 0.03, 0.19, 0xe1b64d);
  box(7, 22.42, -1, 403, 0.8, 36, white);
  // Transverse fan. The silver cheek rises to meet the upper glazing at either end.
  for (const s of side) {
    const front = s === 1;
    const sample = (u: number) => {
      const q = Math.min(1, Math.abs(u - 7) / 75);
      const f = Math.cos((q * Math.PI) / 2) ** 2;
      const v = front ? 29 + 11.5 * f : -33 - 25 * f;
      const lip = 22.82 - 9.04 * f;
      return { u, v, lip };
    };
    const count = detail ? 64 : 22;
    const sections = Array.from({ length: count + 1 }, (_, i) =>
      sample(-194.5 + (403 * i) / count),
    );
    const pt = (p: ReturnType<typeof sample>, k: number): Vec => {
      if (k === 0) return at(p.u, 8.52, p.v - s * 1.45);
      if (k === 1) return at(p.u, p.lip, p.v);
      return at(p.u, 22.82, front ? 17 : -19);
    };
    const span = (a: Vec, c: Vec, t: number): Vec => [
      a[0] + t * (c[0] - a[0]),
      a[1] + t * (c[1] - a[1]),
      a[2] + t * (c[2] - a[2]),
    ];
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1]!,
        c = sections[i]!;
      const pane = (k: number, top: number, bottom: number) => {
        if (front) b.quad(pt(a, k), pt(c, k), pt(c, k + 1), pt(a, k + 1), top, bottom);
        else b.quad(pt(c, k), pt(a, k), pt(a, k + 1), pt(c, k + 1), top, bottom);
      };
      b.surface = 0;
      pane(0, white, 0xc8c9c8);
      const glazed = a.lip < 22.812 || c.lip < 22.812;
      b.surface = glazed ? Glass : 0;
      pane(1, glazed ? 0x719eac : 0xd7dcd9, glazed ? 0x356573 : 0xccd1ce);
      b.surface = 0;
      if (detail) {
        b.beam(pt(a, 1), pt(c, 1), 0.26, 0.27, white);
        b.beam(pt(a, 0), pt(c, 0), 0.24, 0.29, steel);
        b.beam(pt(a, 0), pt(a, 1), 0.071, 0.071, steel);
        if (glazed) {
          b.beam(pt(a, 1), pt(a, 2), 0.19, 0.18, white);
          for (let j = 1; j < 6; j++)
            b.beam(
              span(pt(a, 1), pt(a, 2), j / 6),
              span(pt(c, 1), pt(c, 2), j / 6),
              0.11,
              0.11,
              steel,
            );
        }
      }
    }
    // Battered curtain wall at the main hall, with deep reveals at both portals.
    for (const t of side) {
      const edge = front ? 30 : -35;
      const bay = (i: number, y: number) => {
        const u = 7 + t * (6 + i * 5.08);
        const projected = sample(u).v - s * 1.45;
        return at(u, y, edge + ((projected - edge) * y) / 8.52);
      };
      for (let j = 0; j < 12; j++) {
        b.surface = Glass;
        const [a, c] = s * t > 0 ? [j, j + 1] : [j + 1, j];
        b.quad(bay(a, 0), bay(c, 0), bay(c, 8.52), bay(a, 8.52), 0x769099, 0x294651);
        if (detail) {
          b.surface = 0;
          b.beam(bay(j, 0.125), bay(j, 8.52), 0.22, 0.22, white);
          for (const h of [3.2, 6.1]) b.beam(bay(j, h), bay(j + 1, h), 0.13, 0.13, steel);
        }
      }
    }
  }
  b.surface = 0;
  box(7, 5.79, 47.75, 71, 0.85, 36.5, white);
  box(7, 4.94, 64.15, 17, 0.5, 6.1, 0xbcbdba);
  box(7, 5.1, 67.18, 16.94, 0.7, 0.19, seam);
  if (detail) {
    for (const t of side) {
      for (let i = 0; i <= 10; i++)
        box(7 + t * (6 + i * 2.9), 2.68, 63.64, 0.137, 5.36, 0.21, white);
      for (const h of [0.32, 3.19, 4.75]) box(7 + t * 20.5, h, 63.64, 29, 0.152, 0.23, steel);
      for (let i = 0; i < 11; i++)
        box(7 + t * 35.16, 2.67, 32.77 + i * 3.05, 0.35, 5.33, 0.18, white);
      // Slatted ceiling, enamel entrance arrow and route boards.
      for (let i = 0; i < 14; i++) box(7 + t * 5.68, 4.9, 32.1 + i * 2.11, 0.45, 0.24, 1, white);
      box(7 + t * 11.8, 3.82, 63.94, 8.1, 0.82, 0.32, 0x263438);
      box(7 + t * 11.8, 3.77, 64.15, 5, 0.17, 0.09, 0xe8c178);
    }
    for (const t of side) {
      b.beam(at(7, 5.33, 67.36), at(7 + 0.37 * t, 5.01, 67.36), 0.135, 0.135, white);
    }
    // Roof characters sit on a narrow frame above the folded glass.
    for (const u of [-9.5, 1.5, 12.5, 23.5]) {
      b.beam(at(u, 22.75, 14), at(u, 24.5, 17), 0.21, 0.18, seam);
      box(u, 23.68, 17, 0.24, 1.89, 0.25, seam);
    }
    box(7, 24.06, 17.02, 40, 0.2, 0.2, seam);
    inscription(b, ["苏", "州", "北", "站"], at(7, 24.18, 17.28), angle, 4.74, 11, red, 0.56);
    for (const [u, v] of lights) {
      const [a, c] = world(u, v);
      b.pole(a, 0, c, 0.33, 10.8, 0x873d43, 8, 0.16);
      b.pole(a, 0, c, 0.49, 0.59, steel, 8, 0.39);
      for (const t of side)
        for (const off of [0, 2.6]) {
          const dir = t * (off ? 1.62 : 1);
          b.beam(at(u, 8.38 - off, v), at(u + 1.4 * dir, 11.45 - off, v), 0.19, 0.21, 0xa44848);
          box(u + 1.53 * dir, 11.5 - off, v, 1.31, 0.31, 0.78, 0x6f3d40);
          box(u + 1.53 * dir, 11.31 - off, v, 1.14, 0.11, 0.67, 0xffe7ae);
        }
    }
    // The surveyed gap between the south doors and Nantiancheng Road is pedestrian-only.
    b.surface = Flags;
    box(7, 0.011, 90, 82, 0.022, 52, 0xc6ada0);
    for (let i = -2; i <= 2; i++) box(7, 0.025, 90 + i * 9, 81.9, 0.014, 0.74, 0x8f8076);
  }
  if (detail && parts) addSolids(b, at, parts);
  b.surface = initial;
}

const outline: Point[] = [
  [-202, -33],
  [-93, -33],
  [-60, -41],
  [-13, -59],
  [20, -59],
  [61, -39],
  [81, -33],
  [199, -33],
  [200, 29],
  [90, 31],
  [42, 39],
  [42, 66],
  [23, 71],
  [-8, 72],
  [-28, 66],
  [-28, 41],
  [-100, 29],
  [-202, 29],
];
export const station: Landmark = {
  id: "suzhou-north",
  name: "苏州北站",
  x,
  z,
  radius: 238,
  exclude: [outline.map(([u, v]) => world(u, v))],
  solid: [
    ...halls,
    ...piers,
    ...side.flatMap((sign) =>
      Array.from({ length: 7 }, (_, i) =>
        [25.94, -29.81].map((v) => [7 + sign * (66 + 18.1 * i), v, 1.18, 1.5]),
      ).flat(),
    ),
    [-215, -5, 3, 5],
    [222, -5, 3, 5],
    ...lights.map(([u, v]) => [u, v, 0.88, 0.88]),
  ].map(([u, v, w, d]) => rectangle(...world(u!, v!), angle, w!, d!)),
  // Sight just west of the generated rail pier at the centre of the southernmost track.
  spawn: [790.62, -11944.72, 0.532, 0.198],
  draw: building,
};
