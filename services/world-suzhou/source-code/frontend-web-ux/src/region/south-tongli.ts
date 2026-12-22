import { addSolids, type Kit } from "./sculta-parts";
import { planting } from "./south-planting";
import { Glass, Lime, Rock, Tile, Wood } from "../finishes";
import { transform, type Point } from "../geography";
import { type Batch, frame } from "../mesh";
import { rectangle, writeGlyphs } from "./north-detail";
import { ash, tile, timber } from "./south-eaves";
import { hallRoof } from "./south-roof";
import type { Landmark } from "./landmark";

const spawn: Landmark["spawn"] = [8182, 17206, 1.395, 0.092];
const angle = spawn[2];
const [gx, gz] = transform(spawn[0], spawn[1], angle, 0, -5.4);
const width = 12.3,
  center = 1.66,
  radius = 1.94;
const opening = Math.sqrt(radius * radius - center * center);
const jetty: Point = [8215.4, 17204.4];

// The two tall halls end the raised gallery. Fit the other roofs behind
// the pond loop, leaving the mapped footway visible on every shore.
type Plan = [x: number, z: number, yaw: number, w: number, d: number, h: number, bays: number];
const halls: Plan[] = [
  [8162, 17188, 0.295, 17, 7, 7.75, 6],
  [8188.58, 17193.98, 0.295, 10.7, 6.4, 7.75, 3],
  [8227, 17205.5, Math.PI / 2, 15, 6, 7.65, 5],
  [8208, 17229, -3.045, 17.5, 7, 4.87, 5],
  [8162, 17222.5, -3.045, 13.5, 5.5, 4.27, 3],
];
const gallery: Plan = [8217.9, 17189.25, 0.412, 20, 3.1, 3.43, 6];
const skyBridge: Plan = [8176.77, 17191.46, 0.148, 14.58, 2.5, 6.85, 5];
const solid = halls.map(([x, z, a, w, d]) => rectangle(x, z, a, w, d));
solid.push(rectangle(...jetty, Math.PI / 2, 4.5, 3.95));
for (const side of [-1, 1]) {
  const extent = (width / 2 - opening) / 2;
  solid.push(
    rectangle(...transform(gx, gz, angle, side * (opening + extent), 0), angle, 2 * extent, 0.54),
  );
}
function posts([x, z, a, w, d, , count]: Plan) {
  const out: Point[] = [];
  for (const side of [-1, 1])
    for (let i = 0; i <= count; i++) {
      out.push(transform(x, z, a, (i / count - 0.5) * (w - 0.26), side * (d / 2 - 0.24)));
    }
  return out;
}
for (const [x, z] of posts(gallery)) solid.push(rectangle(x, z, 0, 0.22, 0.22));

function moonGate(b: Batch, detail: boolean) {
  const { at, box } = frame(b, gx, gz, angle);
  const start = -Math.asin(center / radius),
    cuts = detail ? 24 : 12;
  const wall = 0xe8e4d8;
  // Cut the entire wall into two jambs. At each course the brick reveal
  // returns through the wall to the opposite face, including at the crown.
  for (const s of [-1, 1]) {
    let u = s * opening,
      h = 0;
    for (let i = 1; i <= cuts; i++) {
      const a = start + ((Math.PI / 2 - start) * i) / cuts;
      const v = s * radius * Math.cos(a),
        k = center + radius * Math.sin(a);
      b.surface = Lime;
      for (const face of [-1, 1]) {
        const p = face * 0.24;
        const wide = (s * width) / 2;
        if (s === face) b.quad(at(u, h, p), at(wide, h, p), at(wide, k, p), at(v, k, p), wall);
        else b.quad(at(wide, h, p), at(u, h, p), at(v, k, p), at(wide, k, p), wall);
      }
      b.surface = Rock;
      b.quad(
        at(u, h, s * 0.24),
        at(v, k, s * 0.24),
        at(v, k, -s * 0.24),
        at(u, h, -s * 0.24),
        0x787775,
      );
      if (detail)
        for (const side of [-1, 1]) {
          const [a, c, d, e] = side === s ? [u, h, v, k] : [v, k, u, h];
          const rim = (x: number, y: number, z: number) =>
            at(x * 1.105, center + 1.105 * (y - center), z * side);
          const outer = rim(a, c, 0.34),
            next = rim(d, e, 0.34);
          const inner = at(a, c, side * 0.34),
            end = at(d, e, side * 0.34);
          b.quad(inner, outer, next, end, 0x525150);
          b.quad(outer, rim(a, c, 0.236), rim(d, e, 0.236), next, 0x595754);
          b.quad(inner, end, at(d, e, side * 0.24), at(a, c, side * 0.24), 0x696762);
        }
      u = v;
      h = k;
    }
    const edge = (s * width) / 2;
    b.surface = Lime;
    box(edge, 1.8, 0, 0.07, 3.6, 0.49, wall);
    if (detail) {
      b.surface = Rock;
      box(s * 4.18, 0.255, 0, 4, 0.51, 0.54, 0x81817d);
      box(s * 4.18, 2.06, 0.25, 1.65, 1.65, 0.21, 0x797875);
      box(s * 4.18, 2.06, 0.36, 1.41, 1.41, 0.05, 0x333632);
      b.surface = Wood;
      for (let j = -2; j <= 2; j++) {
        box(s * 4.18 + j * 0.25, 2.06, 0.39, 0.049, 1.37, 0.07, 0xa29074);
        box(s * 4.18, 2.06 + j * 0.25, 0.413, 1.37, 0.047, 0.07, 0xa29074);
      }
    }
  }
  b.surface = Lime;
  box(0, 4.05, 0, width + 0.07, 0.9, 0.48, wall);
  b.surface = Tile;
  box(0, 4.52, 0, width + 0.48, 0.23, 0.91, tile);
  box(0, 4.675, 0, width + 0.58, 0.11, 0.56, ash);
  box(0, 4.775, 0, width + 0.61, 0.115, 0.23, tile);
  if (detail) {
    b.surface = Rock;
    box(0, 4.108, 0.265, 2.45, 0.59, 0.17, 0x504c45);
    b.surface = 0;
    writeGlyphs(
      b,
      [
        "0011 03131709 17397999 3037 30808434 3282 3756 44567898 8556",
        "1171751511 4145 1373 0718 36386877 4657 7688",
        "0090990900 2272 1474 343628 64687887",
      ],
      at(0, 3.897, 0.359),
      angle,
      0.428,
      0.635,
      0xf6d28d,
      0.036,
    );
  }
}

function watersideHall(b: Batch, plan: Plan, detail: boolean) {
  const [x, z, a, w, d, h, n] = plan;
  const { box } = frame(b, x, z, a);
  b.surface = Lime;
  box(0, h / 2, 0, w, h, d, 0xe8e2d1);
  b.surface = Rock;
  box(0, 0.29, 0, w + 0.065, 0.58, d + 0.15, 0xa79f8d);
  hallRoof(b, detail, x, z, a, w, d, h);
  const front = d / 2,
    pitch = (w - 0.65) / n;
  b.surface = Wood;
  box(0, h - 0.29, front + 0.25, w + 0.09, 0.32, 0.84, timber);
  for (const y of h > 7 ? [0.62, 4.21] : [0.62]) {
    b.surface = Wood;
    box(0, y + 1.38, front + 0.039, w - 0.39, 2.78, 0.17, 0x682f23);
    if (!detail) continue;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5 - n / 2) * pitch;
      b.surface = Glass;
      box(u, y + 1.74, front + 0.142, pitch - 0.34, 1.77, 0.093, 0x314239);
      b.surface = Wood;
      for (const v of [-0.27, 0, 0.27])
        box(u + v * pitch, y + 1.73, front + 0.2, 0.065, 1.84, 0.073, 0x884c31);
      box(u, y + 2.19, front + 0.215, pitch - 0.25, 0.079, 0.08, 0x8d5435);
      box(u, y + 0.34, front + 0.154, pitch - 0.44, 0.49, 0.085, 0x8d4b32);
    }
  }
  if (h > 7) {
    b.surface = Wood;
    box(0, 3.77, front + 0.66, w, 0.34, 1.48, timber);
    box(0, 4.86, front + 1.28, w, 0.13, 0.13, 0x6b3227);
    if (detail)
      for (let i = 0; i < 4 * n; i++)
        box((i / (4 * n) - 0.5) * w, 4.37, front + 1.28, 0.07, 0.94, 0.088, 0x82452c);
  }
  b.surface = Wood;
  for (let i = 0; i <= n; i++) {
    const p = (i - n / 2) * pitch;
    box(p, h / 2, front + 0.35, 0.216, h, 0.251, 0x6a3426);
    if (detail) box(p, h - 0.37, front + 0.55, 0.37, 0.26, 0.85, 0x8e5234);
  }
}

function corridor(b: Batch, plan: Plan, detail: boolean, base: number) {
  const [x, z, a, w, d, h, n] = plan;
  const { box } = frame(b, x, z, a);
  b.surface = Wood;
  if (base) box(0, base - 0.16, 0, w, 0.32, d, timber);
  for (const [u, v] of posts(plan)) b.pole(u, base, v, 0.106, h - base, timber, 6);
  for (const s of [-1, 1]) {
    const side = s * (d / 2 - 0.24);
    box(0, h - 0.18, side, w, 0.36, 0.25, timber);
    if (!base) continue;
    for (const y of [0.11, 0.97]) box(0, base + y, side, w, 0.1, 0.128, 0x783f28);
    if (detail)
      for (let i = 1; i < 6 * n; i++)
        box((i / (6 * n) - 0.5) * w, base + 0.54, side, 0.052, 0.81, 0.052, 0x7f422f);
  }
  hallRoof(b, detail, x, z, a, w, d, h);
}

// A small timber pavilion on four stone piles projects over the existing
// water polygon. Its platform stops short of the footway behind it.
function pavilion(b: Batch, detail: boolean) {
  const { box } = frame(b, ...jetty, Math.PI / 2);
  b.surface = Rock;
  box(0, 0.74, 0, 4.5, 0.31, 3.95, 0xb0a99b);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      b.surface = Rock;
      box(s * 1.96, 0.26, t * 1.56, 0.32, 1.1, 0.32, 0x9b978e);
      b.surface = Wood;
      box(s * 1.96, 2.54, t * 1.56, 0.2, 3.44, 0.2, timber);
    }
    b.surface = Wood;
    box(0, 4.17, s * 1.56, 4.49, 0.34, 0.29, timber);
    box(s * 1.96, 4.16, 0, 0.24, 0.25, 3.68, timber);
    box(s * 1.96, 1.66, 0, 0.13, 0.15, 3.32, 0x823d2a);
    if (detail)
      for (let j = -5; j <= 5; j++) box(s * 1.96, 1.26, j * 0.26, 0.06, 0.83, 0.091, timber);
  }
  box(0, 1.66, 1.56, 3.99, 0.15, 0.13, 0x823d2a);
  if (detail) for (let j = -6; j <= 6; j++) box(j * 0.285, 1.26, 1.56, 0.091, 0.83, 0.06, timber);
  hallRoof(b, detail, ...jetty, Math.PI / 2, 4.5, 3.95, 4.27);
}

const foliage = planting([
  [8194, 17187.8, 5.4],
  [8196, 17208, 5.8],
  [8203, 17191.3, 7.9],
  [8214.2, 17192.55, 5.7],
  [8223.4, 17194.5, 7.2],
  [8181, 17212.8, 8.2],
  [8175.6, 17225.6, 6.7],
  [8195.6, 17222.1, 8.6],
  [8235.6, 17215.1, 7.7],
]);
export const tongli: Landmark = {
  id: "tongli",
  name: "同里退思园",
  x: 8211.44,
  z: 17206.26,
  radius: 100,
  spawn,
  solid: [...foliage.trunks, ...solid],
  exclude: [],
  draw(b, detail, parts?: Kit) {
    const current = b.surface;
    moonGate(b, detail);
    for (const hall of halls) watersideHall(b, hall, detail);
    corridor(b, gallery, detail, 0);
    corridor(b, skyBridge, detail, 3.94);
    if (detail && parts) {
      const [x, z, a, w, d, , n] = skyBridge;
      const { at } = frame(b, x, z, a);
      for (const sign of [-1, 1])
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n - 0.5) * (w - 0.26);
          addSolids(b, (t, h, v) => at(u + sign * t, 3.94 + h, sign * (d / 2 - 0.24 + v)), parts);
        }
    }
    pavilion(b, detail);
    foliage.draw(b, detail);
    b.surface = current;
  },
};
