import { addSolids, type Kit } from "./sculta-parts";
import { planting } from "./south-planting";
import { Glass, Lime, Rock, Tile, Wood } from "../finishes";
import { transform, type Point } from "../geography";
import { type Batch, frame } from "../mesh";
import { ash, eaves, hex, tile, timber } from "./south-eaves";
import { hallRoof } from "./south-roof";
import { writeGlyphs } from "./north-detail";
import type { Landmark } from "./landmark";

// The street and garden edge run 27 degrees south of east. Distances
// increase from Shantang Street into five successively deeper courtyards.
const angle = 0.47;
const site = (u: number, d: number) => transform(-11977, 6732, angle, u, -d);
function rectangle(u: number, d: number, w: number, l: number): Point[] {
  return [
    site(u - w / 2, d - l / 2),
    site(u + w / 2, d - l / 2),
    site(u + w / 2, d + l / 2),
    site(u - w / 2, d + l / 2),
  ];
}
type Hall = { u: number; d: number; w: number; l: number; h: number; pass: number };
const halls: Hall[] = [
  { u: 0, d: 14.6, w: 18, l: 7, h: 5.12, pass: 4 },
  { u: 0, d: 32, w: 20, l: 8.5, h: 5.22, pass: 3.7 },
  { u: 0, d: 53, w: 22, l: 10.5, h: 6.32, pass: 4.2 },
  { u: 0, d: 76, w: 21, l: 10, h: 8.48, pass: 3.8 },
  { u: 0, d: 99, w: 19, l: 9, h: 8.3, pass: 0 },
  { u: -24, d: 14, w: 12, l: 6, h: 4.16, pass: 0 },
  { u: 20, d: 14, w: 13, l: 6, h: 4.16, pass: 0 },
  { u: -32, d: 73, w: 15, l: 7, h: 5.3, pass: 0 },
  { u: 30, d: 95, w: 14, l: 7, h: 5.2, pass: 0 },
];
const gates = [43, 65.3];
const gazebos = [site(-30, 41), site(30, 72)];
const sideWalls = [
  { u: -13.5, w: 9 },
  { u: 11.25, w: 4.5 },
  { u: -33, w: 6 },
  { u: 27.8, w: 2.6 },
];
const solid: Point[][] = [];
for (const { u, d, w, l, pass } of halls) {
  if (pass)
    for (const sign of [-1, 1])
      solid.push(rectangle(u + (sign * (pass + w)) / 4, d, (w - pass) / 2, l));
  else solid.push(rectangle(u, d, w, l));
}
for (const { u, w } of sideWalls) solid.push(rectangle(u, 12.2, w, 0.42));
for (const d of gates) for (const sign of [-1, 1]) solid.push(rectangle(sign * 4.75, d, 6.1, 0.65));
for (const [x, z] of gazebos) {
  const posts = hex(x, z, 2.7);
  for (let i = 0; i < 6; i++) {
    const [a, c] = posts[i]!,
      [p, q] = posts[(i + 1) % 6]!;
    if (i % 3 === 1) continue;
    const dx = (q - c) * 0.071,
      dz = (a - p) * 0.071;
    solid.push([
      [a + dx, c + dz],
      [p + dx, q + dz],
      [p - dx, q - dz],
      [a - dx, c - dz],
    ]);
  }
}

function signboard(
  b: Batch,
  at: ReturnType<typeof frame>["at"],
  box: ReturnType<typeof frame>["box"],
  front: number,
) {
  const gold = 0xf5c97b;
  b.surface = Wood;
  box(0, 4.01, front + 0.18, 4.04, 1.07, 0.26, 0x6d4831);
  box(0, 4.01, front + 0.34, 3.88, 0.94, 0.09, 0x261e1c);
  b.surface = 0;
  // 严家花园, drawn as strokes in the sign plane rather than a font download.
  writeGlyphs(
    b,
    [
      "0090 3034 6064 1123 8173 94141709",
      "4051 03118193 2373 532406 44565939 4517 5709 8566 6599",
      "0191 3032 6062 3306 2529 5358598997 8457",
      "0090990900 2272 1474 343628 64687887",
    ],
    at(0, 3.66, front + 0.395),
    angle,
    0.71,
    0.87,
    gold,
    0.052,
  );
  for (const sign of [-1, 1]) {
    const [x, , z] = at(sign * 2.75, 0, front + 0.62);
    b.pole(x, 4.04, z, 0.03, 0.81, 0x28221a, 6);
    b.pole(x, 3.24, z, 0.16, 0.2, 0xb5381f, 12, 0.34);
    b.pole(x, 3.44, z, 0.34, 0.39, 0xd74422, 12, 0.34);
    b.pole(x, 3.83, z, 0.34, 0.23, 0xb5381f, 12, 0.16);
    b.pole(x, 4.035, z, 0.19, 0.09, gold, 10);
    b.pole(x, 3.19, z, 0.19, 0.08, gold, 10);
    b.pole(x, 2.88, z, 0.036, 0.32, 0xb02417, 6);
  }
}

function hall(b: Batch, plan: Hall, detail: boolean) {
  const { u, d, w, l, h, pass } = plan,
    { box, at } = frame(b, ...site(u, d), angle);
  const wing = (w - pass) / 2;
  const open = 3.36;
  for (const sign of [-1, 1]) {
    const middle = (sign * (w + pass)) / 4;
    if (pass || sign > 0) {
      const center = pass ? middle : 0,
        width = pass ? wing : w;
      b.surface = Lime;
      box(center, h / 2, 0, width, h, l, 0xeee6d4);
      b.surface = Rock;
      box(center, 0.33, 0, width + 0.035, 0.66, l + 0.08, 0x918c80);
    }
    if (!detail) continue;
    const count = Math.max(2, Math.round(wing / 3.6)),
      bay = wing / count;
    for (let j = 0; j < count; j++) {
      const center = sign * (pass / 2 + bay * (j + 0.5));
      for (const y of h > 7 ? [2.05, 6.04] : [2.15]) {
        b.surface = Glass;
        box(center, y, l / 2 + 0.04, bay - 0.65, 2.03, 0.12, 0x4a4e45);
        b.surface = Wood;
        for (const k of [-1, 1])
          box(center, y + k * 1.02, l / 2 + 0.1, bay - 0.41, 0.125, 0.23, timber);
        for (let k = -2; k <= 2; k++)
          box(center + ((bay - 0.72) * k) / 4, y, l / 2 + 0.15, 0.082, 2.08, 0.13, timber);
        box(center, y + 0.41, l / 2 + 0.14, bay - 0.59, 0.085, 0.1, timber);
        box(center, y, -l / 2 - 0.03, bay - 0.97, 1.67, 0.12, 0x39433b);
        for (const k of [-1, 0, 1])
          box(center + (bay - 1) * 0.5 * k, y, -l / 2 - 0.1, 0.084, 1.73, 0.11, timber);
      }
    }
    b.surface = Wood;
    for (let j = 0; j <= (pass || sign > 0 ? count : count - 1); j++) {
      const p = sign * (w / 2 - j * bay);
      box(p, h / 2, l / 2 + 0.13, 0.24, h, 0.32, timber);
      box(p, h - 0.44, l / 2 + 0.38, 0.42, 0.2, 0.85, 0x795138);
      box(p, 0.29, l / 2 + 0.17, 0.39, 0.57, 0.43, ash);
    }
    if (pass) box((sign * pass) / 2, open / 2, 0, 0.21, open, l + 0.52, 0x74331c);
  }
  if (pass) {
    b.surface = Lime;
    box(0, (h + open) / 2, 0, pass, h - open, l, 0xede4d1);
    b.surface = Wood;
    box(0, open + 0.05, 0, pass + 0.28, 0.25, l + 0.5, timber);
  }
  if (detail) {
    b.surface = Wood;
    box(0, h - 0.58, l / 2 + 0.13, w + 0.36, 0.33, 0.38, timber);
    if (h > 7) box(0, 4.05, l / 2 + 0.15, w + 0.16, 0.26, 0.51, timber);
    if (plan === halls[0]) signboard(b, at, box, l / 2);
  }
  hallRoof(b, detail, ...site(u, d), angle, w, l, h);
}

function brickGate(b: Batch, d: number, detail: boolean) {
  const { box } = frame(b, ...site(0, d), angle);
  b.surface = Lime;
  for (const sign of [-1, 1]) box(sign * 4.75, 1.6, 0, 6.1, 3.2, 0.65, 0xe8e2d6);
  b.surface = Rock;
  box(0, 4.06, 0, 5.44, 1.85, 0.89, 0x767976);
  for (const sign of [-1, 1]) {
    box(sign * 1.94, 1.58, 0, 0.52, 3.16, 0.94, 0x96948b);
    box(sign * 5.34, 3.28, 0, 5.1, 0.23, 1.07, tile);
  }
  if (detail) {
    box(0, 4.56, 0, 5.68, 0.12, 1.1, 0xb2a998);
    box(0, 3.47, 0, 5.63, 0.17, 1.13, 0xb2a998);
    for (let j = -2; j <= 2; j++) {
      box(j, 4.03, 0.45, 0.91, 0.85, 0.21, 0x8e918f);
      box(j, 4.03, 0.58, 0.73, 0.61, 0.1, 0x605e58);
    }
  }
  b.surface = Tile;
  box(0, 5, 0, 6.1, 0.23, 1.7, tile);
  box(0, 5.21, 0, 5.94, 0.22, 0.23, ash);
}

const foliage = planting([
  [...site(-12.8, 23), 8.8],
  [...site(11.9, 22), 6.5],
  [...site(6.4, 38.9), 5.4],
  [...site(-16.8, 47.2), 7.1],
  [...site(-36, 51), 8.4],
  [...site(17, 79.4), 6.5],
  [...site(-23, 94.4), 8.1],
]);
export const yan: Landmark = {
  id: "yan",
  name: "木渎严家花园",
  x: -11954.5,
  z: 6667.8,
  radius: 90,
  spawn: [-11977, 6732, 0.47, 0.135],
  exclude: [],
  solid: [...foliage.trunks, ...solid],
  draw(b, detail, parts?: Kit) {
    const surface = b.surface;
    for (const plan of halls) hall(b, plan, detail);
    if (parts && detail) {
      const { at } = frame(b, ...site(0, halls[0]!.d - halls[0]!.l / 2), angle);
      addSolids(b, at, parts);
    }
    for (const { u, w } of sideWalls) {
      const { box } = frame(b, ...site(u, 12.2), angle);
      b.surface = Lime;
      box(0, 1.7, 0, w, 3.4, 0.42, 0xe4e0d0);
      b.surface = Tile;
      box(0, 3.43, 0, w, 0.23, 0.84, tile);
    }
    for (const d of gates) brickGate(b, d, detail);
    for (const [x, z] of gazebos) {
      b.surface = Wood;
      const head = eaves(b, detail, x, z, 3.89, 3.88, 0.29, 2.46, 2.7);
      b.surface = Wood;
      const posts = hex(x, z, 2.7);
      for (let i = 0; i < 6; i++) {
        const [a, c] = posts[i]!,
          [p, q] = posts[(i + 1) % 6]!;
        b.pole(a, 0, c, 0.151, head, timber, 8);
        b.beam([a, 3.74, c], [p, 3.74, q], 0.21, 0.35, timber);
        if (i % 3 !== 1) b.beam([a, 0.63, c], [p, 0.63, q], 0.28, 0.26, timber);
      }
      b.pole(x, 6.13, z, 0.46, 0.91, ash, 8, 0.09);
    }
    foliage.draw(b, detail);
    b.surface = surface;
  },
};
