import { sample, transform, type Point } from "../geography";
import { frame, tone, type Batch } from "../mesh";
import type { Building } from "../region/survey";
import type { Landmark, Sign } from "../region/landmark";
import { faces, shell } from "./blocks";
import { signage } from "./signage";
import { Flags, Grass, Wood } from "../finishes";

export function estate(h: Building) {
  const { x, z, w, d } = h;
  if (x < 3880 || x > 6820 || z < 6880 || z > 9000 || h.kind !== 31 || Math.min(w, d) < 3.65)
    return;
  const north = z < 7530 && x >= 4450 && x < 6210;
  const west = x < 4480 && z > 7150 && z < 8250;
  const east = x > 6235 && z > 7170;
  const south = x > 5500 && x < 6315 && z > 8570;
  if (!(north || west || east || south)) return;
  const lane =
    (west && z > 7500) ||
    (south && x < 5820) ||
    (north && x > 5500 && z > 7400) ||
    (east && x > 6560 && z > 8780);
  const seed = Math.round(x * 27 + z * 157);
  const terraces = lane || Math.max(w, d) < 10;
  // Survey heights here are largely placeholders. The lakeside villa rows
  // stay low, behind them are the taller paired cores from the skyline study.
  const small = h.estimated && north && x > 4810 && x < 5220;
  const levels = terraces
    ? 3
    : small
      ? 11 + Math.floor(sample(seed) * 4)
      : north
        ? (z > 7430 ? 19 : 27) + (seed % 6)
        : east
          ? 23 + (seed % 9)
          : 16 + (seed % 7);
  const pale = -(x - 5200) * 0.00013 + 0.97;
  const stone = terraces ? 0xe8dac5 : north && x < 5215 ? 0xd6b696 : east ? 0xdee1d8 : 0xddccb2;
  const wall = tone(stone, pale + sample(seed) * 0.115);
  const roof = terraces ? 0x894d34 : east ? 0x646d72 : 0x807360;
  return { height: levels * (terraces ? 3.35 : 3.12), levels, wall, roof, terraces, east };
}

export function residence(b: Batch, h: Building, white: boolean) {
  const a = estate(h);
  if (!a) return false;
  const { height, wall, terraces, roof, east } = a;
  shell(b, h, height, wall, roof, terraces ? 38 : east ? 37 : 36, white, ({ at }, w, angle) => {
    const broad = w > 13.5 && Math.abs(Math.sin(angle)) < 0.73;
    if (terraces || !broad) return;
    const n = Math.min(5, Math.max(1, Math.round(w / 17.6)));
    const bay = w / n;
    // Folded glazed projection. At several hundred metres, omit the
    // individual railings, back faces, interior floors and narrow trim.
    for (let i = 0; i < n; i++) {
      const u = bay * (i + 0.5) - w / 2,
        k = Math.min(3.12, bay * 0.234);
      const tint = tone(wall, east ? 0.7 : 0.78),
        l = u - k,
        r = u + k;
      const h = height - 0.6;
      b.surface = 36;
      b.quad(at(l, 0, 0.75), at(r, 0, 0.75), at(r, h, 0.75), at(l, h, 0.75), tint);
      b.surface = 0;
      b.quad(at(l, 0, 0), at(l, 0, 0.75), at(l, h, 0.75), at(l, h, 0), tint);
      b.quad(at(r, 0, 0.75), at(r, 0, 0), at(r, h, 0), at(r, h, 0.75), tint);
      b.quad(at(l, h, 0.77), at(r, h, 0.77), at(r, h, 0), at(l, h, 0), roof);
    }
  });
  if (terraces) {
    // Authored sloping tiles follow the long wall of each villa block.
    let w = 0,
      angle = 0;
    faces(h, (_x, _z, length, r) => {
      if (length > w) {
        w = length;
        angle = r;
      }
    });
    if (w > 10 && h.path.length === 4) {
      const { at } = frame(b, h.x, h.z, angle);
      const depth =
        Math.min(
          ...h.path.map(([u, v]) =>
            Math.abs((v - h.z) * Math.cos(angle) - (u - h.x) * Math.sin(angle)),
          ),
        ) + 0.35;
      for (const s of [-1, 1]) {
        const x = w / 2 + 0.41;
        b.quad(
          at(-x, height + 0.41, s * depth),
          at(x, height + 0.41, s * depth),
          at(x - 3.25, height + 2.62, 0),
          at(-x + 3.25, height + 2.62, 0),
          white ? 0xe7e4dd : roof,
        );
        b.tri(
          at(s * x, height + 0.41, -depth),
          at(s * x, height + 0.41, depth),
          at(s * (x - 3.25), height + 2.62, 0),
          white ? 0xe2dfdb : 0x764539,
        );
      }
    }
  }
  return true;
}

export function balconies(b: Batch, h: Building, x: number, z: number) {
  const a = estate(h);
  if (!a) return false;
  const { levels, terraces, roof, wall, height } = a;
  faces(h, (u, v, w, angle) => {
    if (w < 5.5 || Math.hypot(x - u, z - v) > 123) return;
    const { box } = frame(b, u, v, angle);
    const sign = Math.sin(angle),
      broad = w > 13.5 && Math.abs(sign) < 0.73;
    const tint = tone(wall, 0.73);
    const n = broad ? Math.min(5, Math.max(1, Math.round(w / (terraces ? 9 : 17.6)))) : 1,
      bay = w / n;
    const trim = terraces ? 0.14 : 0.83;
    box(0, 0.48, 0.09, w, 0.96, 0.216, 0x75665d);
    box(0, height - 1.19, 0.128, w, 0.394, 0.554, roof);
    for (let i = 0; i < n; i++) {
      const dx = bay * (i + 0.5) - w / 2,
        k = Math.min(3.12, bay * 0.234);
      if (broad && !terraces) {
        for (const s of [-1, 1]) {
          box(dx + s * k, height * 0.51, 0.37, 0.596, height * 0.993, 1.012, wall);
          box(dx + s * k, height - 0.026, 0.19, 0.975, 2.19, 1.518, tint);
        }
        box(dx, height - 0.355, 0.23, k * 2 + 1.465, 0.51, 1.77, roof);
        box(dx, height + 0.79, 0.27, k * 2 + 0.95, 0.289, 1.54, wall);
        const rear = Math.cos(angle) < 0;
        for (let j = 1; j < levels; j++) {
          const y = j * 3.12;
          const reaches = rear && j % 2 === 0;
          box(dx, y + 0.17, trim, 2 * k, 0.183, reaches ? 0.66 : 0.449, tint);
          if (y > 42 && Math.hypot(u - x, v - z) > 55) continue;
          // Balcony return, rail, window sill and projecting stone string course.
          box(dx, y + 1.187, 1.063, k * 2, 0.073, 0.095, 0x403b38);
          if (!rear) {
            box(dx, y + 0.745, 0.925, k * 2 - 0.43, 0.78, 0.075, 0x587586);
            box(dx, y + 2.77, 0.826, k * 2 - 0.53, 0.088, 0.165, 0xae9c84);
          }
          if (y < 24) {
            for (const s of [-1, 0, 1])
              box(dx + s * (k - 0.23), y + 0.732, 1.04, 0.064, 0.9, 0.067, 0x393c39);
            if (rear) box(dx - k - 0.87, y + 0.722, 0.212, 0.885, 0.615, 0.426, 0xaca398);
          }
        }
      }
      if (!broad && w < 8) continue;
      if (!broad && i > 0) continue;
      const radius = terraces ? 1.12 : 1.52;
      box(dx, 1.51, trim, 2 * radius, 3.02, 0.163, 0x2b404a);
      for (const s of [-1, 0, 1])
        box(dx + radius * s, 1.46, trim + 0.117, 0.109, 2.922, 0.157, 0x564234);
      box(dx, 3.05, trim + 0.55, radius * 2 + 0.94, 0.219, 1.62, roof);
      box(dx, 3.249, trim + 0.55, radius * 2 + 1.21, 0.166, 1.87, tint);
      for (const s of [-1, 1])
        box(dx + radius * 1.03 * s, 1.5, trim + 0.76, 0.233, 2.99, 0.31, wall);
      if (!terraces && !broad) {
        box(dx, height / 2 + 0.22, 0.169, 0.54, height, 0.37, tint);
        box(dx, height + 0.46, 0.038, 4.42, 1.12, 0.68, roof);
      }
    }
  });
  return true;
}

const trees: Point[] = [],
  solid: Point[][] = [];
function barrier(x: number, z: number, w: number, d: number, a = 0) {
  solid.push([
    transform(x, z, a, -w / 2, -d / 2),
    transform(x, z, a, w / 2, -d / 2),
    transform(x, z, a, w / 2, d / 2),
    transform(x, z, a, -w / 2, d / 2),
  ]);
}
const gates: [number, number, number, string][] = [
  [5233, 7432, -0.251 + Math.PI / 2, "尹山湖景花园"],
  [5206, 7456, -0.251 - Math.PI / 2, "保利悦玺"],
  [4687, 7536, -0.16, "保利居上"],
  [5778, 7509, 0, "阳光天地 · 翡丽湾"],
  [6416, 7858, Math.PI / 2 - 0.12, "中海双湾花园"],
  [6354, 8349, Math.PI / 2 + 0.38, "中海双湾锦园"],
  [5840, 8746, Math.PI, "湖居世家"],
];
const signs: Sign[] = [];
for (const [x, z, a, name] of gates) {
  const [u, v] = transform(x, z, a, 0, 2.948);
  signs.push({
    at: [u, 5.1, v],
    angle: a,
    title: name,
    color: "#4d3c30",
    ink: "#ffe5a9",
    w: 9.48,
    h: 1.45,
  });
  for (const s of [-1, 1]) {
    const [cx, cz] = transform(x, z, a, s * 6.72, 0);
    barrier(cx, cz, 3.05, 5.32, a);
    for (let j = 0; j < 5; j++) {
      const [tx, tz] = transform(x, z, a, s * (10.7 + j * 7.85), -1);
      trees.push([tx, tz]);
      barrier(tx, tz, 1.34, 1.34);
    }
  }
}
for (let i = 0; i < 23; i++)
  for (const s of [-1, 1]) {
    const x = 5205 - 6.35 * i + s * 11.6,
      z = 7459 - 24.43 * i;
    if (
      Math.abs(z - 7432) < 21 ||
      Math.abs(z - 7456) < 26 ||
      Math.abs(z - 7395) < 12 ||
      Math.abs(z - 7190) < 27
    )
      continue;
    trees.push([x, z]);
  }
for (let i = 0; i < 25; i++) {
  trees.push([4960 + i * 19, 7553 + sample(7283 + i) * 15]);
}
barrier(5316, 7443, 11.2, 11.2);
function draw(b: Batch, detail: boolean) {
  for (const [x, z, a] of gates) {
    const { box } = frame(b, x, z, a);
    b.surface = Flags;
    box(0, 0.045, -2.5, 21, 0.06, 14.4, 0xbda784);
    b.surface = 0;
    for (const s of [-1, 1]) {
      box(s * 6.72, 2.24, 0, 3.05, 4.5, 5.34, 0x9d8265);
      box(s * 6.72, 2.26, 2.703, 2.06, 3.76, 0.132, 0x392e2a);
      box(s * 6.72, 0.33, 0, 3.32, 0.659, 5.74, 0x66564a);
      for (const r of [-1, 1]) box(s * 6.72 + r * 1.21, 2.71, 2.722, 0.274, 4.69, 0.25, 0xd8bf96);
      for (let j = 0; j < 5; j++) {
        const u = s * (10.7 + j * 7.85);
        box(u, 0.386, -1, 1.58, 0.78, 1.51, 0xa4997d);
        box(u, 0.735, -1, 1.349, 0.28, 1.36, 0x697e39);
        if (j === 4) continue;
        box(u + s * 3.94, 0.37, -1, 6.35, 0.744, 0.39, 0xa99985);
        if (detail) {
          box(u + s * 3.94, 1.53, -1, 7.84, 0.114, 0.122, 0x493f3a);
          for (let r = 0; r < 19; r++)
            box(u + s * (0.88 + r * 0.338), 1.164, -1, 0.057, 0.92, 0.06, 0x4a443e);
        }
      }
    }
    b.surface = Wood;
    box(0, 4.825, 0, 16.93, 0.98, 5.74, 0x513729);
    box(0, 5.1, 2.868, 9.77, 1.52, 0.142, 0x4d3c30);
    box(0, 5.84, 0, 18.43, 0.361, 6.89, 0x392f2a);
    box(0, 6.053, 0, 18.91, 0.088, 7.349, 0xb29969);
    for (let j = -13; j <= 13; j++) box(j * 0.639, 5.481, 0, 0.144, 0.273, 6.764, 0x8c6541);
    b.surface = 0;
  }
  // Courtyard approach, pedestrian path, framed planted seat walls, and
  // fountain. The lake and its two islands still use the mapped water rings.
  const x = 5316,
    z = 7443;
  b.surface = Flags;
  b.box(5315, 0.038, 7443, 122, 0.033, 7.51, 0xd0bda5);
  b.pole(x, 0.046, z, 14, 0.042, 0xb8ac95, 48);
  b.surface = 0;
  b.pole(x, 0.088, z, 6, 0.26, 0x7c786b, 44);
  b.pole(x, 0.35, z, 5.48, 0.18, 0x587f7e, 44);
  for (let j = 0; j < 3; j++) {
    b.pole(x, 0.53 + j * 0.89, z, 0.66 - j * 0.139, 0.76, 0x5f554b, 12);
    b.pole(x, 1.19 + j * 0.89, z, 0.62 - j * 0.155, 0.23, 0x706254, 20, 1.54 - j * 0.419);
  }
  b.surface = Flags;
  b.box(5240, 0.035, 7601, 5.3, 0.025, 142.4, 0xb5926a);
  b.box(5272, 0.034, 7543, 582, 0.027, 4.65, 0xc7b198);
  b.surface = 0;
  for (let i = 0; i < 18; i++) {
    const u = 4968 + i * 32;
    b.box(u, 0.58, 7549, 3.16, 0.226, 0.58, 0x805b40);
    for (const s of [-1, 1]) b.box(u + s * 1.145, 0.303, 7549, 0.207, 0.603, 0.557, 0x394c49);
    b.pole(u + 2.62, 0.038, 7549, 0.079, 4.2, 0x424b48, 6);
    b.pole(u + 2.62, 4.18, 7549, 0.364, 0.419, 0xffe6a7, 8, 0.247);
  }
  b.surface = Grass;
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++)
      b.box(x + s * (13.2 + j * 10.8), 0.34, z - 6.46, 8.8, 0.69, 1.01, 0x588040);
  b.surface = 0;
}
export const yinshanhu: Landmark = {
  id: "yinshanhu",
  name: "尹山湖畔",
  x: 5370,
  z: 7990,
  radius: 1450,
  spawn: [5240.95, 7518, -0.251, 0.115],
  solid,
  exclude: [],
  trees,
  signs,
  lettering: signage,
  draw,
  facade: residence,
  detailFacade: balconies,
  keepClear: (x, z) => gates.some(([u, v]) => Math.hypot(x - u, z - v) < 21),
};
