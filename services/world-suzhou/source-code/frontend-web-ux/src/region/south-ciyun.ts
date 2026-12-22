import { addSolids, type Kit } from "./sculta-parts";
import { planting } from "./south-planting";
import { Lime, Rock, Wood } from "../finishes";
import type { Point } from "../geography";
import { frame } from "../mesh";
import { eaves, hex, timber } from "./south-eaves";
import type { Landmark } from "./landmark";

const x = -12290.1,
  z = 44104.52,
  brass = 0xba8950;
const foot = hex(x, z, 4.46);
const post = (x: number, z: number): Point[] => [
  [x - 0.2, z - 0.2],
  [x + 0.2, z - 0.2],
  [x + 0.2, z + 0.2],
  [x - 0.2, z + 0.2],
];

// Five progressively smaller hexagons. Pairs of adjacent levels have
// doors in different facets. The ground-floor veranda remains open.
const decks = [0.38, 9.25, 14.97, 20.36, 25.48];
const sails = [5.8, 12.92, 18.43, 23.73, 28.8];
const finial = 32.16;

const foliage = planting([
  [x - 10.6, z + 8.6, 8.8],
  [x + 10.9, z + 4.1, 6.7],
  [x + 18.8, z - 2.3, 7.9],
  [x - 9.7, z - 4.4, 8.6],
  [x - 22.1, z + 4.2, 7.2],
  [x - 12, z + 25, 6.5],
]);
export const ciyun: Landmark = {
  id: "ciyun",
  name: "震泽慈云寺塔",
  x,
  z,
  radius: 66,
  exclude: [hex(x, z, 7.24)],
  solid: [...foliage.trunks, foot, ...hex(x, z, 5.86).map(([u, v]) => post(u, v))],
  spawn: [-12280, 44149, -0.223, 0.33],
  draw(b, detail, parts?: Kit) {
    const surface = b.surface;
    for (let i = 0; i < 5; i++) {
      const base = decks[i]!,
        y = sails[i]!,
        next = decks[i + 1] ?? finial;
      const r = i === 0 ? 4.28 : 3.52 - i * 0.273;
      const gallery = i === 0 ? 5.86 : r + 1.06;
      const rim = i === 0 ? 7.8 : 6.18 - i * 0.42;
      const neck = i === 4 ? 0.73 : 3.27 - i * 0.23;
      const head = eaves(b, detail, x, z, y, rim, neck, next - y - 0.25, gallery);
      b.surface = i ? Wood : Rock;
      b.pole(x, base - 0.38, z, i ? gallery + 0.13 : 4.46, 0.38, i ? timber : 0x958771, 6);
      if (i) {
        const deck = hex(x, z, gallery + 0.13),
          h = base - 0.38;
        for (let s = 0; s < 6; s++) {
          const [a, c] = deck[s]!,
            [p, q] = deck[(s + 1) % 6]!;
          b.tri([x, h, z], [a, h, c], [p, h, q], 0x46312b);
        }
      }
      b.surface = Lime;
      b.pole(x, base, z, r, y - base + 0.75, 0xd39b58, 6);
      b.surface = Wood;
      // A recessed dark drum closes the transition between roof and balcony.
      b.pole(x, y + 0.72, z, neck + 0.14, next - y - 0.67, 0x462f2b, 6);
      for (let s = 0; s < 6; s++) {
        const angle = ((s - 1) * Math.PI) / 3;
        const { box, at } = frame(b, x, z, angle);
        const wall = 0.8660254 * r,
          rail = 0.8660254 * gallery;
        const outer = at(-gallery / 2, 0, rail);
        b.pole(
          outer[0],
          i ? base : 0,
          outer[2],
          i ? 0.103 : 0.16,
          head - (i ? base : 0),
          timber,
          detail ? 8 : 5,
        );
        box(0, y - 0.24, rail, gallery, 0.25, 0.2, 0x4b2921);
        box(-gallery / 2, (head + y - 0.16) / 2, rail, 0.43, head - y - 0.16, 0.36, timber);
        if (!detail) continue;
        const doorway = i === 0 ? s === 1 || s === 4 : (s + i) % 2 === 0;
        box(0, y - 0.1, wall, r, 0.41, 0.23, 0x412521);
        for (const u of [-0.5, -0.21, 0.21])
          box(r * u, (base + y) / 2, wall, 0.135, y - base, 0.165, timber);
        box(0, y - 1.09, wall, r, 0.13, 0.12, timber);
        if (parts)
          for (const side of [-1, 1]) {
            const room = Math.min(1.24, (y - base - 1.18) / 1.5);
            addSolids(
              b,
              (u, h, v) => at(r * (side * 0.351 + u * 0.199), base + 0.47 + room * h, wall + v),
              parts,
            );
          }
        if (doorway) {
          const width = 0.368 * r,
            height = i ? 2.04 : 3;
          box(0, base + height / 2, wall + 0.04, width, height, 0.095, 0x2f2220);
          for (const u of [-1, 1])
            box(
              u * width * 0.24,
              base + height * 0.65,
              wall + 0.097,
              width * 0.39,
              height * 0.46,
              0.063,
              0x734533,
            );
          box(0, base + height + 0.02, wall + 0.08, width + 0.36, 0.19, 0.24, timber);
        }
        for (const u of [-0.5, 0]) {
          box(gallery * u, y - 0.08, rail, 0.39, 0.18, 0.51, 0x876143);
          box(gallery * u, y + 0.08, rail, 0.64, 0.18, 0.33, 0x4a3028);
        }
        if (!i) continue;
        for (const h of [0.16, 0.96]) box(0, base + h, rail, gallery, 0.108, 0.13, timber);
        for (let j = 1; j < 8; j++)
          box(gallery * (j / 8 - 0.5), base + 0.56, rail, 0.058, 0.81, 0.069, 0x684138);
      }
    }
    b.surface = 0;
    b.pole(x, finial - 0.1, z, 0.83, 0.76, 0x473535, 12, 0.66);
    b.pole(x, finial + 0.56, z, 0.36, 5.72, 0x3e3833, 10, 0.045);
    const discs = detail ? 8 : 4;
    for (let i = 0; i < discs; i++) {
      const t = i / discs;
      b.pole(x, finial + 0.7 + 4.12 * t, z, 0.51, 0.26, 0x4a4541, detail ? 12 : 8, 0.97 - 0.5 * t);
    }
    b.pole(x, finial + 4.86, z, 0.25, 0.46, brass, 8, 0.08);
    foliage.draw(b, detail);
    b.surface = surface;
  },
};
