import { addSolids, type Kit } from "./sculta-parts";
import type { Landmark } from "./landmark";
import type { Point, Vec } from "../geography";
import { Lime, Rock, Wood } from "../finishes";
import type { Batch } from "../mesh";
import { gardenTree, rectangle } from "./north-detail";

// Tiger Hill stands in Gusu, despite sharing its name with the district to the west.
const x = -5106.4,
  z = -2548.9;
const step = Math.PI / 4,
  ratio = Math.tan(step / 2);
const pines = [
  [-5137.6, -2569.3, 13.7],
  [-5139.1, -2540.9, 11.6],
  [-5125.2, -2532.3, 8.6],
  [-5092.6, -2568.1, 10.4],
  [-5080.4, -2539, 12.3],
] as const;
const levels = [0.82, 7.83, 14.44, 20.64, 26.54, 32.03, 37.14, 41.96];
const apothems = [6.86, 6.48, 6.16, 5.8, 5.48, 5.17, 4.91, 4.69];
const brick = 0x896e57,
  weathered = 0x6e5b4a,
  recess = 0x302621;
const facing = (side: number) => side * step + 0.137;
function face(side: number) {
  const a = facing(side),
    c = Math.cos(a),
    s = Math.sin(a);
  // The accumulated displacement is roughly 2.8 m to the north-northeast.
  return (u: number, h: number, r: number): Vec => [
    x + c * r + s * u + 0.016 * h,
    h,
    z + s * r - c * u - 0.056 * h,
  ];
}
function course(b: Batch, base: number, r: number, top: number, t: number, color: number) {
  for (let i = 0; i < 8; i++) {
    const at = face(i);
    b.quad(
      at(-ratio * r, base, r),
      at(ratio * r, base, r),
      at(ratio * t, top, t),
      at(-ratio * t, top, t),
      color,
      weathered,
    );
  }
}

function tower(b: Batch, detail: boolean, parts?: Kit) {
  const initial = b.surface;
  b.surface = Rock;
  course(b, 0, 7.42, 0.61, 7.42, 0x928673);
  course(b, 0.61, 7.42, 0.82, 6.86, 0xb0a692);
  for (let level = 0; level < 7; level++) {
    const base = levels[level]!,
      top = levels[level + 1]!,
      r = apothems[level]!,
      next = apothems[level + 1]!;
    const span = top - base,
      sill = base + span * 0.068,
      upper = base + span * 0.589;
    const width = r * ratio,
      opening = r * 0.127;
    const lime = level === 0 ? 0xb49b80 : level === 6 ? 0x9e8d79 : 0xe0c8a6;
    b.surface = Rock;
    course(b, base, r, sill, r, brick);
    for (let i = 0; i < 8; i++) {
      const at = face(i);
      const band = (a: number, c: number, low: number, high: number, v: number, tint: number) => {
        b.quad(at(a, low, v), at(c, low, v), at(c, high, v), at(a, high, v), tint);
      };
      const spring = sill + (upper - sill) * 0.667,
        crown = upper - 0.29;
      const openingProfile: Point[] = [
        [-opening, sill],
        [-opening, spring],
        [-opening * 0.79, spring + 0.33 * (crown - spring)],
        [0, crown],
        [opening * 0.79, spring + 0.33 * (crown - spring)],
        [opening, spring],
        [opening, sill],
      ];
      // A recessed chamber and a folded head, with the reveals returned to the back wall.
      b.surface = Lime;
      band(-width, -opening, sill, upper, r, lime);
      band(opening, width, sill, upper, r, lime);
      b.surface = Rock;
      band(-opening, opening, sill, upper, r - 1.09, 0x271f1a);
      const points = detail
        ? openingProfile
        : [
            openingProfile[0]!,
            openingProfile[1]!,
            openingProfile[3]!,
            openingProfile[5]!,
            openingProfile[6]!,
          ];
      for (let j = 1; j < points.length; j++) {
        const [a, h] = points[j - 1]!,
          [c, k] = points[j]!;
        if (a !== c) b.quad(at(a, h, r), at(c, k, r), at(c, upper, r), at(a, upper, r), lime);
        b.quad(at(a, h, r), at(a, h, r - 1.09), at(c, k, r - 1.09), at(c, k, r), weathered);
        if (detail) b.beam(at(a, h, r), at(c, k, r), 0.133, 0.143, 0x9d8060);
      }
      b.quad(
        at(-opening, sill, r),
        at(opening, sill, r),
        at(opening, sill, r - 1.09),
        at(-opening, sill, r - 1.09),
        brick,
      );
      if (!detail) continue;
      b.surface = Wood;
      for (let j = -3; j <= 3; j++) {
        const a = (j * opening) / 3.7;
        b.beam(at(a, sill, r - 0.26), at(a, sill + 0.97, r - 0.26), 0.072, 0.08, 0x704636);
      }
      b.beam(
        at(-opening, sill + 0.97, r - 0.26),
        at(opening, sill + 0.97, r - 0.26),
        0.1,
        0.1,
        0x804938,
      );
      b.surface = Rock;
      const corner = width - 0.134;
      b.beam(at(corner, sill - 0.05, r), at(corner, upper, r), 0.39, 0.347, 0xa38a6f);
      for (const s of [-1, 1]) {
        const u = s * width * 0.587;
        if (level === 0 || level === 6) {
          // Narrow imitation timber mullions survive on the lowest and topmost storeys.
          for (let j = -2; j <= 2; j++) {
            const q = u + j * 0.183;
            b.beam(at(q, sill + 0.14, r), at(q, upper - 0.26, r), 0.087, 0.11, 0x8b755c);
          }
        } else band(u - 0.127, u + 0.127, spring - 0.202, spring + 0.113, r + 0.018, recess);
        b.beam(
          at(s * (opening + 0.14), sill, r),
          at(s * (opening + 0.14), upper, r),
          0.139,
          0.2,
          0x9d8064,
        );
      }
      for (const u of [-width * 0.72, 0, width * 0.72]) {
        if (u === 0 && parts) {
          addSolids(b, (x, h, v) => at(x, upper + h, r + v), parts);
          continue;
        }
        // Layered cantilever brackets beneath the projecting brick belt.
        b.beam(
          at(u, upper + 0.16, r - 0.028),
          at(u, upper + 0.63, r + 0.43),
          0.29,
          0.22,
          weathered,
        );
        b.beam(
          at(u - 0.312, upper + 0.58, r + 0.36),
          at(u + 0.312, upper + 0.58, r + 0.36),
          0.23,
          0.19,
          brick,
        );
      }
    }
    b.surface = Rock;
    course(b, upper, r, upper + 0.14, r + 0.13, 0x97785d);
    course(b, upper + 0.14, r + 0.13, upper + 0.72, r + 0.18, weathered);
    course(b, upper + 0.72, r + 0.18, upper + 0.91, r + 0.64, 0x544738);
    course(b, upper + 0.91, r + 0.64, upper + 1.08, r + 0.64, 0x9d8469);
    course(b, upper + 1.08, r + 0.64, upper + 1.24, r + 0.17, 0x665543);
    course(b, upper + 1.24, r + 0.17, top - 0.32, r + 0.11, 0x947a62);
    course(b, top - 0.32, r + 0.11, top - 0.21, r + 0.35, weathered);
    course(b, top - 0.21, r + 0.35, top, next, 0x9e896c);
  }
  // Surviving cap in weathered brick, with a low dark metal crown.
  course(b, 41.96, 4.69, 45.94, 1.38, 0x91816f);
  course(b, 45.94, 1.38, 46.28, 1.52, 0x544b43);
  course(b, 46.28, 1.52, 46.69, 1.04, 0x383533);
  course(b, 46.69, 1.04, 47.72, 0.642, 0x4d4c47);
  course(b, 47.72, 0.642, 48, 0.156, 0x453f36);
  for (let i = 0; i < 8; i++) {
    const at = face(i);
    b.tri(at(-ratio * 0.156, 48, 0.156), at(ratio * 0.156, 48, 0.156), at(0, 48, 0), 0x47463f);
    if (detail)
      b.beam(at(4.69 * ratio, 41.96, 4.69), at(1.38 * ratio, 45.94, 1.38), 0.14, 0.19, 0x706355);
  }
  if (detail) for (const [a, c, h] of pines) gardenTree(b, a, c, h, true);
  b.surface = initial;
}
const outline = Array.from({ length: 8 }, (_, i): Point => {
  const [a, , c] = face(i)(ratio * 7.42, 0, 7.42);
  return [a, c];
});
export const tiger: Landmark = {
  id: "tiger-hill",
  name: "虎丘塔",
  x,
  z,
  radius: 57,
  exclude: [outline],
  solid: [outline, ...pines.map(([a, c, h]) => rectangle(a, c, 0, h * 0.048, h * 0.048))],
  spawn: [-5158.4, -2558.9, 1.761, 0.342],
  draw: tower,
};
