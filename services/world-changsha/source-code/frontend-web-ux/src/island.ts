import type * as T from "three";
import { Leaves, shrub } from "./foliage";
import { Bark, Earth, Flags, Glass, Lime, Rock, Tile, Wood } from "./finishes";
import {
  inside,
  islandLevel as Y,
  lerp,
  nearLine,
  sample,
  survey,
  transform,
  type Point,
  type Vec,
} from "./geography";
import { greenway } from "./planting";
import { distance, frame, tone } from "./mesh";
import { stripRoad } from "./terrain";
import { Work } from "./workshop";
import {
  beds,
  crossing,
  crossingId,
  gallery,
  galleryPosts,
  gate,
  gazebos,
  houses,
  lanterns,
  orchard,
  pier,
  pillars,
  pond,
  rails,
  reserveIsland,
  routes,
  seats,
  wood,
  type Frame,
} from "./island-plan";

const cream = 0xeadfc8,
  brick = 0x994f39,
  charcoal = 0x3a3935,
  bronze = 0x976d3d;
function axes(b: Work, q: Frame) {
  const f = frame(b, q.x, q.z, q.angle);
  return {
    at: (x: number, y: number, z: number) => f.at(x, Y + y, z),
    box: (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
      f.box(x, Y + y, z, w, h, d, color),
  };
}
function sides(q: Frame) {
  return [0, 1, 2, 3].map((k) => {
    const angle = q.angle + (k * Math.PI) / 2;
    const width = k % 2 ? q.depth : q.width,
      depth = k % 2 ? q.width : q.depth;
    const [x, z] = transform(q.x, q.z, angle, 0, depth / 2);
    return { x, z, angle, width, depth };
  });
}

// A four-sided hipped roof with a raised ridge, capped hips and a shaded soffit.
function roof(b: Work, q: Frame, y: number, rise: number, tint: number, over = 0.51) {
  const { at, box } = axes(b, q);
  const w = q.width / 2 + over,
    d = q.depth / 2 + over;
  const length = Math.max(0.18, w - d * 0.73);
  b.surface = Wood;
  box(0, y - 0.095, 0, 2 * w, 0.19, 2 * d, charcoal);
  b.surface = Tile;
  const top = (s: number) => at(s * length, y + rise, 0);
  for (const s of [-1, 1]) {
    const a = at(-w, y, d * s),
      c = at(w, y, d * s);
    b.quad(a, c, top(1), top(-1), tone(tint, s > 0 ? 1 : 0.92));
    b.tri(at(w * s, y, -d), at(w * s, y, d), top(s), tone(tint, 0.83));
    for (const t of [-1, 1])
      b.beam(at(w * t, y + 0.037, d * s), top(t), 0.135, 0.147, tone(tint, 1.38));
  }
  b.beam(top(-1), top(1), 0.21, 0.195, tone(tint, 0.75));
}

// The customs house faces east. Its photograph shows two courses of six
// arches below a tiled roof and central dormer (Commons: 海关公廨旧址.jpg).
// The third surveyed level is represented by the attic.
function arch(
  b: Work,
  q: Frame,
  base: number,
  height: number,
  count: number,
  trim: number,
  posts: boolean,
) {
  const { at, box } = axes(b, q);
  const bay = (q.width - 0.37) / count,
    x0 = (-bay * count) / 2;
  const radius = bay * 0.44,
    rise = Math.min(radius * 0.82, height * 0.39),
    spring = base + height - rise - 0.33;
  b.surface = 0;
  for (let i = 0; i <= count; i++) {
    const x = x0 + bay * i;
    if (posts) {
      box(x, base + height / 2, 0, 0.37, height, 0.38, 0xb39270);
      box(x, base + 0.225, 0, 0.48, 0.45, 0.49, cream);
      box(x, spring, 0, 0.52, 0.18, 0.52, cream);
    }
    if (i === count) continue;
    const middle = x + bay / 2;
    const curve = (j: number, edge: number, v: number) => {
      const a = (Math.PI * j) / 12;
      return at(middle + (radius + edge) * Math.cos(a), spring + (rise + edge) * Math.sin(a), v);
    };
    for (let j = 0; j < 12; j++) {
      const left = curve(j, 0, 0.17),
        right = curve(j + 1, 0, 0.17);
      const top = (pt: Vec): Vec => [pt[0], Y + base + height, pt[2]];
      b.quad(left, right, top(right), top(left), trim);
      b.quad(curve(j, 0, -0.17), curve(j + 1, 0, -0.17), right, left, 0xc2b49c);
      b.quad(
        curve(j, 0, 0.186),
        curve(j + 1, 0, 0.186),
        curve(j + 1, 0.142, 0.186),
        curve(j, 0.142, 0.186),
        cream,
      );
    }
    if (posts) {
      box(middle, base + height - 0.23, 0.174, 0.195, 0.36, 0.084, cream);
      if (base < 1 && i === 2) continue;
      box(middle, base + 0.94, 0.015, bay - 0.22, 0.085, 0.14, 0xd4c9b5);
      for (let n = 1; n < 10; n++)
        box(x + (n * bay) / 10, base + 0.5, 0.015, 0.073, 0.82, 0.085, 0xded5bd);
    }
  }
}

type House = (typeof houses)[number];
function building(b: Work, q: House) {
  const customs = q.id === 1025997507;
  const near = customs || q.id === 1025997508 || q.id === 1025997509;
  const floors = customs || q.id === 1025997509 || q.height < 9 ? 2 : 3;
  const roofRise = customs ? 2.25 : Math.min(2.13, q.depth * 0.137);
  const eave = q.height - roofRise;
  const lift = 0.36,
    story = (eave - lift) / floors;
  const setback = customs ? 2.23 : 0;
  const wall = customs
    ? 0xb69469
    : q.id === 1025997508
      ? 0xc08b68
      : q.id === 1025997509
        ? 0xb86950
        : q.id % 2
          ? 0xe2d6bf
          : 0xae6546;
  const { box, at } = axes(b, q);
  b.surface = Rock;
  box(0, lift / 2, 0, q.width + 0.16, lift, q.depth + 0.16, 0xc7beab);
  b.surface = Lime;
  box(0, (lift + eave) / 2, -setback / 2, q.width, eave - lift, q.depth - setback, wall);
  b.surface = 0;
  for (let k = 1; k <= floors; k++)
    box(0, lift + k * story - 0.112, 0, q.width + 0.18, 0.184, q.depth + 0.18, cream);
  const walls = sides(q);
  for (const [edge, s] of walls.entries()) {
    if (edge === 2 && q.wing) continue;
    const f = axes(b, s);
    const offset = edge === 0 ? -setback : 0;
    const bays =
      customs && edge === 0 ? 6 : Math.max(2, Math.round(s.width / (near ? 3.46 : 4.15)));
    const cell = s.width / bays;
    const face = (x: number, y: number, w: number, h: number, tint: number, dz: number) => {
      const v = offset + dz;
      b.quad(
        f.at(x - w / 2, y - h / 2, v),
        f.at(x + w / 2, y - h / 2, v),
        f.at(x + w / 2, y + h / 2, v),
        f.at(x - w / 2, y + h / 2, v),
        tint,
      );
    };
    for (let i = 0; i <= bays; i++) {
      const x = (i - bays / 2) * cell;
      const onPorch = (u: number) => edge % 2 && (edge === 1 ? u : -u) > s.width / 2 - setback;
      if (near && !(customs && edge === 0) && !onPorch(x))
        f.box(x, eave / 2, 0, 0.23, eave, 0.21, cream);
      if (i === bays) break;
      const u = x + cell / 2;
      if (edge === 0 && q.id === 1025997508 && !q.wing && Math.abs(u) < 7.46) continue;
      if (onPorch(u)) continue;
      for (let n = 0; n < floors; n++) {
        const door = edge === 0 && n === 0 && i === (customs ? 2 : Math.floor(bays / 2));
        const w = door ? 1.8 : 1.28,
          h = door ? 2.27 : story * 0.534;
        const level = lift + n * story + (door ? h / 2 : story * 0.514);
        b.surface = 0;
        face(u, level, w + 0.204, h + 0.239, cream, 0.014);
        face(u, level, w, h, 0x513329, 0.03);
        b.surface = Glass;
        face(
          u,
          level,
          w - 0.169,
          h - 0.162,
          tone(0x29434a, 0.58 + sample(q.id + i * 11 + n) * 0.46),
          0.041,
        );
        b.surface = Wood;
        face(u, level, 0.074, h, 0x4f372e, 0.055);
        face(u, level + 0.187 * h, w, 0.065, 0x4a3228, 0.067);
        if (near) {
          for (const s of [-1, 1])
            face(u + s * w * 0.221, level, w * 0.024, h - 0.098, 0x634334, 0.053);
          face(u, level - 0.153 * h, w, 0.037, 0x624332, 0.063);
          if (door)
            for (const s of [-1, 1])
              face(u + s * w * 0.252, level - 0.31 * h, w * 0.423, 0.28 * h, 0x67412e, 0.066);
          b.surface = 0;
          f.box(u, level - h / 2 - 0.064, offset + 0.052, w + 0.226, 0.116, 0.213, 0xe7d7bb);
          f.box(u, level + h / 2 + 0.081, offset + 0.03, w + 0.288, 0.129, 0.23, cream);
        }
      }
    }
  }
  if (customs) {
    for (let i = 0; i < 2; i++) arch(b, walls[0]!, lift + i * story, story, 6, wall, true);
    const door = -q.width / 12;
    b.surface = Flags;
    box(door, 0.022, q.depth / 2 + 2.44, 3.63, 0.044, 4.87, 0xcbb699);
    for (let i = 0; i < 3; i++)
      box(door, 0.06 + i * 0.12, q.depth / 2 + 0.84 - 0.31 * i, 3.4, 0.12, 0.325, 0xd8cbb2);
  }
  const tint = customs
    ? 0x7e443a
    : q.id === 1025997509
      ? 0x4a5254
      : q.id === 926321423
        ? brick
        : 0x734538;
  roof(b, q, eave, roofRise, tint);
  if (customs) {
    b.surface = Lime;
    const front = q.depth * 0.405;
    box(0, eave + 0.772, front - 1.4, 3.12, 1.465, 2.79, wall);
    b.surface = 0;
    for (const x of [-0.71, 0.71]) {
      box(x, eave + 1, front, 0.792, 0.911, 0.12, cream);
      box(x, eave + 1, front + 0.041, 0.594, 0.72, 0.13, 0x353535);
    }
    b.tri(
      at(-1.56, eave + 1.49, front),
      at(1.56, eave + 1.49, front),
      at(0, eave + 2.19, front),
      wall,
    );
    for (const s of [-1, 1]) {
      b.surface = Tile;
      b.quad(
        at(0, eave + 2.19, front + 0.17),
        at(s * 1.77, eave + 1.41, front + 0.17),
        at(s * 1.77, eave + 1.41, front - 2.8),
        at(0, eave + 2.19, front - 2.8),
        tint,
      );
      b.beam(
        at(0, eave + 2.19, front + 0.17),
        at(s * 1.77, eave + 1.41, front + 0.17),
        0.14,
        0.139,
        charcoal,
      );
    }
  }
}

// Timber cross braces, lower arches and the pitched ceramic roofs are
// based on Orange_continent_head_2.jpg. Only the plan comes from OSM.
function boardwalk(b: Work) {
  b.surface = Wood;
  for (let i = 1; i < crossing.length; i++) {
    const at = (side: Point[], t: number, h: number): Vec => {
      const a = side[i - 1]!,
        c = side[i]!;
      return [lerp(a[0], c[0], t), Y + h, lerp(a[1], c[1], t)];
    };
    const [left, right] = rails;
    const length = distance(crossing[i - 1]!, crossing[i]!);
    b.quad(
      at(left, 0, 0.084),
      at(right, 0, 0.084),
      at(right, 1, 0.084),
      at(left, 1, 0.084),
      0x533420,
    );
    const boards = Math.ceil(length / 0.247);
    for (let k = 0; k < boards; k++) {
      const u = (k + 0.026) / boards,
        v = (k + 0.974) / boards;
      b.quad(
        at(left, u, 0.1),
        at(right, u, 0.1),
        at(right, v, 0.1),
        at(left, v, 0.1),
        tone(0x905632, 0.76 + sample(k + i * 91) * 0.418),
      );
    }
    for (const side of rails) {
      const color = 0x663b2c;
      const spans = Math.ceil(distance(side[i - 1]!, side[i]!) / 1.25);
      b.beam(at(side, 0, 0.107), at(side, 1, 0.107), 0.19, 0.158, color);
      b.beam(at(side, 0, 0.283), at(side, 1, 0.283), 0.09, 0.086, color);
      b.beam(at(side, 0, 0.798), at(side, 1, 0.798), 0.112, 0.086, 0x805038);
      for (let k = 0; k <= spans; k++) {
        const u = k / spans,
          v = (k + 1) / spans;
        if (i === 1 || k > 0) {
          b.beam(at(side, u, 0.021), at(side, u, 0.923), 0.148, 0.148, color);
          b.beam(at(side, u, 0.884), at(side, u, 0.934), 0.181, 0.181, 0x593425);
        }
        if (k === spans) break;
        for (const h of [0.298, 0.771])
          b.beam(at(side, u, h), at(side, v, 1.069 - h), 0.056, 0.079, color);
      }
    }
  }
}

function trails(b: Work) {
  boardwalk(b);
  for (const [i, [id, width, line]] of routes.entries()) {
    if (id === crossingId) continue;
    const path = width < 3;
    const level = Y + 0.021 + i * 0.0015;
    b.surface = Flags;
    stripRoad(b, line, width + 0.34, Y + 0.008, 0x9c917e);
    b.surface = path ? Flags : 0;
    stripRoad(b, line, width, level, path ? 0xc9ac84 : 0xb08b75);
    if (!path)
      for (const s of [-1, 1])
        stripRoad(b, line, 0.16, level + 0.006, 0xe6cec1, s * (width / 2 - 0.17));
  }
}

function coveredWalks(b: Work) {
  // The mapped gate spans the path. Only the posts occupy walking space.
  for (const q of [gate, ...gazebos]) {
    const entry = q === gate;
    const height = entry ? 4.35 : 3.37;
    b.surface = Rock;
    for (const [x, z] of pillars(q)) {
      b.surface = Rock;
      b.box(x, Y + 0.19, z, 0.548, 0.38, 0.548, 0x978a7e, q.angle);
      b.surface = Wood;
      b.box(
        x,
        Y + height / 2 + 0.15,
        z,
        0.344,
        height - 0.3,
        0.344,
        entry ? 0x64372a : 0x984d33,
        q.angle,
      );
      b.box(x, Y + height - 0.19, z, 0.53, 0.191, 0.53, cream, q.angle);
    }
    const { at, box } = axes(b, q);
    if (entry) {
      for (const sign of [-1, 1]) {
        const z = sign * (q.depth / 2 - 0.24);
        box(0, 3.58, z, q.width, 0.38, 0.42, 0x743d2e);
        box(0, 3.88, z, q.width, 0.14, 0.46, 0xc89c52);
        for (let j = -19; j <= 19; j++) box(j * 0.292, 4.13, z, 0.09, 0.374, 0.146, 0x70402a);
        b.plaque(
          "橘子洲",
          at(0, 3.64, z + sign * 0.29),
          q.angle + (sign < 0 ? Math.PI : 0),
          2.32,
          0.65,
        );
        for (const s of [-1, 1])
          b.beam(at(s * 3.98, 2.51, z), at(s * 3.02, 3.44, z), 0.21, 0.176, 0x904f2e);
      }
      roof(b, q, height, 1.71, 0x494647, 0.86);
    } else {
      b.surface = 0;
      box(0, height, 0, q.width + 0.22, 0.22, q.depth + 0.22, cream);
      for (const side of sides(q)) {
        const [x, z] = transform(side.x, side.z, side.angle, 0, -0.24);
        arch(b, { ...side, x, z }, height - 1.18, 1.18, 1, 0xd4c8af, false);
        arch(b, side, height + 0.1, 1.259, 3, 0xd4c8af, false);
        const { box: post } = axes(b, side);
        for (let i = 0; i <= 3; i++)
          post((i / 3 - 0.5) * (side.width - 0.37), height + 0.72, 0, 0.22, 1.28, 0.34, cream);
      }
      roof(b, q, height + 1.46, 1.08, 0x934b35, 0.56);
    }
  }
  b.surface = Tile;
  b.patch(gallery, [], Y + 3.26, 0x8e4937);
  // Opposite eave points follow the gallery footprint around two bends
  // and a short side arm into the waterside belvedere.
  for (const spans of [
    [
      [4, 5],
      [3, 6],
      [2, 7],
      [9, 8],
    ],
    [
      [0, 11],
      [1, 10],
    ],
  ] as const) {
    const row = spans.map(([i, j]) => {
      const [x, z] = gallery[i]!,
        [u, v] = gallery[j]!;
      return [
        [x, Y + 3.27, z],
        [(x + u) / 2, Y + 3.83, (z + v) / 2],
        [u, Y + 3.27, v],
      ] as [Vec, Vec, Vec];
    });
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1]!,
        c = row[i]!;
      for (const k of [0, 2] as const) b.quad(a[k], c[k], c[1], a[1], 0x994e3b);
      b.beam(a[1], c[1], 0.119, 0.12, 0x743823);
    }
  }
  b.surface = Flags;
  b.patch(gallery, [], Y + 0.06, 0xcead85);
  for (const [i, [x, z]] of galleryPosts.entries()) {
    const [u, v] = galleryPosts[(i + 1) % galleryPosts.length]!;
    b.surface = Wood;
    b.box(x, Y + 1.56, z, 0.164, 3.12, 0.164, 0x754334);
    b.box(x, Y + 0.235, z, 0.254, 0.47, 0.254, 0xa99883);
    b.box(x, Y + 2.941, z, 0.327, 0.15, 0.327, cream);
    b.beam([x, Y + 3.12, z], [u, Y + 3.12, v], 0.216, 0.28, 0x8a503c);
    b.beam([x, Y + 3.264, z], [u, Y + 3.264, v], 0.361, 0.084, 0xb86d46);
    const length = Math.hypot(u - x, v - z);
    if (length < 2) continue;
    for (const [a, c, s] of [
      [x, z, 1],
      [u, v, -1],
    ] as const) {
      b.beam(
        [a, Y + 2.42, c],
        [a + (s * 0.689 * (u - x)) / length, Y + 3.08, c + (s * 0.689 * (v - z)) / length],
        0.129,
        0.148,
        0x9c5734,
      );
    }
  }
}

function waterside(b: Work, leaves: Leaves) {
  // The stone landing, shallow garden pool and dog-leg timber crossing
  // share the measured water boundary. The bank sits above the flat lawn.
  b.surface = Glass;
  b.patch(pond, [], Y + 0.03, 0x3b674e);
  b.surface = Flags;
  b.patch(pier, [], Y + 0.078, 0xc9bda5);
  for (const [i, [x, z]] of pond.entries()) {
    const [u, v] = pond[(i + 1) % pond.length]!;
    if (
      inside(x, z, pier) ||
      inside(u, v, pier) ||
      nearLine(x, z, crossing, 2) ||
      nearLine(u, v, crossing, 2)
    )
      continue;
    b.surface = Rock;
    b.beam([x, Y + 0.058, z], [u, Y + 0.058, v], 0.366, 0.214, 0xb7ac91);
    if (i % 3 === 0) shrub(leaves, [x, Y + 0.082, z], 0.92, 71 * i + 43);
    // Ramp the grass heights down toward the water. Leave the timber
    // crossing and stone landing free of emergent stems.
    for (let k = 0; k < 3; k++) {
      const t = 0.216 + 0.24 * k;
      const a = x + (u - x) * t,
        c = z + (v - z) * t;
      if (inside(a, c, pier) || Math.abs(c + 738) < 6) continue;
      shrub(leaves, [a, Y + 0.146, c], 0.55 + 0.7 * sample(58 * i + k), 432 * i + k, 0x718b3d);
    }
  }
  for (let i = 0; i < 94; i++) {
    const x = -728 + sample(i + 330) * 44,
      z = -786 + sample(i + 805) * 97;
    if (!inside(x, z, pond) || Math.abs(z + 738) < 6 || inside(x, z, pier)) continue;
    const r = 0.19 + sample(i + 538) * 0.39;
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * 5.86 + i,
        p = (angle: number): Vec => [
          x + r * Math.cos(angle),
          Y + 0.084 + 0.032 * Math.sin(angle * 2),
          z + r * Math.sin(angle),
        ];
      b.surface = 0;
      b.tri([x, Y + 0.046, z], p(a), p(a + 0.837), i % 2 ? 0x80933d : 0x637c34);
    }
  }
}

function furniture(b: Work) {
  for (const q of seats) {
    const { at, box } = axes(b, q);
    b.surface = 0;
    for (const sign of [-1, 1]) {
      const u = sign * 0.746;
      for (const v of [-0.212, 0.224]) box(u, 0.217, v, 0.067, 0.428, 0.064, charcoal);
      box(u, 0.41, 0, 0.095, 0.083, 0.579, charcoal);
      b.beam(at(u, 0.39, -0.218), at(u, 0.955, -0.35), 0.053, 0.056, charcoal);
      b.beam(at(u, 0.632, 0.214), at(u, 0.63, -0.269), 0.056, 0.063, charcoal);
      box(u, 0.535, 0.21, 0.048, 0.194, 0.053, charcoal);
    }
    b.surface = Wood;
    for (let j = 0; j < 5; j++)
      box(0, 0.464, j * 0.11 - 0.22, 1.94, 0.047, 0.096, tone(0xb4733d, 0.85 + j * 0.056));
    for (let j = 0; j < 3; j++)
      box(0, 0.618 + 0.133 * j, -0.219 - 0.03 * j, 1.94, 0.111, 0.054, 0x9d5e36);
  }
  for (const q of lanterns) {
    const { x, z } = q;
    b.surface = 0;
    b.pole(x, Y, z, 0.187, 0.36, charcoal, 8, 0.129);
    b.pole(x, Y + 0.36, z, 0.086, 2.79, 0x333631, 8, 0.063);
    for (const h of [0.38, 2.86, 3.06]) b.pole(x, Y + h, z, 0.104, 0.064, bronze, 8);
    b.pole(x, Y + 3.12, z, 0.138, 0.155, charcoal, 8, 0.245);
    b.surface = Glass;
    b.pole(x, Y + 3.27, z, 0.199, 0.474, 0xffe3ae, 6, 0.249);
    b.surface = 0;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      b.beam(
        [x + 0.205 * Math.cos(a), Y + 3.26, z + 0.205 * Math.sin(a)],
        [x + 0.252 * Math.cos(a), Y + 3.76, z + 0.252 * Math.sin(a)],
        0.025,
        0.025,
        charcoal,
      );
    }
    b.pole(x, Y + 3.738, z, 0.352, 0.196, charcoal, 6, 0.044);
    b.pole(x, Y + 3.924, z, 0.057, 0.12, bronze, 6, 0.013);
  }
}

function flowerBeds(b: Work, leaves: Leaves) {
  for (const [i, q] of beds.entries()) {
    const { box, at } = axes(b, q);
    b.surface = Earth;
    box(0, 0.106, 0, q.width, 0.212, q.depth, 0x674736);
    b.surface = Rock;
    for (const s of [-1, 1]) {
      box(0, 0.13, s * (q.depth / 2 - 0.068), q.width, 0.26, 0.166, 0xd7c8a5);
      box(s * (q.width / 2 - 0.068), 0.13, 0, 0.166, 0.26, q.depth - 0.305, 0xc9b79b);
    }
    const rows = Math.ceil(q.width * 2.72);
    for (let j = 0; j < rows; j++) {
      const u = ((j + 0.5) * q.width) / rows - q.width / 2;
      for (let k = -1; k <= 1; k++) {
        const id = i * 1290 + j * 18 + k;
        const v = k * (q.depth / 2 - 0.36);
        const p = at(u, 0.185, v);
        shrub(leaves, p, k === 0 ? 0.593 : 0.413, id, 0x688131);
        for (let n = 0; n < 4; n++) {
          const seed = id * 11 + n;
          const [x, y, z] = at(
            u + 0.271 * (sample(seed * 17) - 0.5),
            0.45 + sample(696 + seed) * 0.19 + (k === 0 ? 0.139 : 0),
            v + 0.339 * (sample(seed * 91) - 0.5),
          );
          const tint = tone(
            k === 0 ? 0xd34025 : i % 2 ? 0xf0a72d : 0xffca54,
            0.68 + sample(12 + seed) * 0.61,
          );
          b.surface = 0;
          const a = seed * 0.41,
            dx = 0.008 * Math.cos(a),
            dz = 0.008 * Math.sin(a);
          b.quad(
            [x - dx, y, z - dz],
            [x + dx, y, z + dz],
            [p[0] + dx, Y + 0.211, p[2] + dz],
            [p[0] - dx, Y + 0.211, p[2] - dz],
            0x567129,
          );
          for (let j = 0; j < 6; j++) {
            const a = (j * Math.PI) / 3 + seed;
            const r = 0.062 + 0.032 * sample(seed + 20);
            const point = (t: number): Vec => [x + r * Math.cos(t), y + 0.028, z + r * Math.sin(t)];
            b.tri([x, y, z], point(a), point(a + 1.01), tint);
          }
          b.tri(
            [x - 0.033, y + 0.018, z - 0.016],
            [x + 0.03, y + 0.018, z - 0.016],
            [x, y + 0.022, z + 0.028],
            0xffce51,
          );
        }
      }
    }
  }
}

function citrus(b: Work, leaves: Leaves) {
  for (const [id, [x, z]] of orchard.entries()) {
    b.surface = Bark;
    b.pole(x, Y, z, 0.139, 1.42, 0x62513c, 7, 0.072);
    for (let k = 0; k < 8; k++) {
      const a = k * 2.399 + id;
      const u = Math.cos(a),
        v = Math.sin(a);
      const t = 1.36 + k * 0.16;
      const end: Vec = [x + 1.19 * u, Y + t, z + 1.19 * v];
      b.surface = Bark;
      b.beam([x, Y + 0.82 + k * 0.074, z], end, 0.064, 0.069, 0x634a35);
      for (let j = 0; j < 8; j++)
        leaves.spray(
          end,
          a + j * 2.4,
          0.87 + 0.784 * sample(k * 11 + j),
          1.4,
          1.24,
          tone(0x365d23, 0.75 + j * 0.083),
        );
      for (let j = 0; j < 3; j++) {
        const s = a + (j - 1) * 0.241;
        const px = x + 1.78 * Math.cos(s),
          pz = z + 1.78 * Math.sin(s);
        const py = Y + t + 0.28 * sample(id * 81 + k * 5 + j);
        b.surface = Bark;
        b.beam(end, [px, py + 0.051, pz], 0.021, 0.019, 0x715532);
        b.surface = 0;
        b.pole(px, py - 0.102, pz, 0.033, 0.068, 0xd57510, 6, 0.097);
        b.pole(px, py - 0.034, pz, 0.097, 0.097, 0xf9a125, 6, 0.057);
      }
    }
    shrub(leaves, [x, Y + 0.04, z], 0.69, id + 481);
  }
}

function understory(leaves: Leaves) {
  // Scatter low clusters within the OSM woodland, preserving room for
  // walkers on the paths and the ramp. Larger trees belong to grove.ts.
  for (let i = 0; i < 320; i++) {
    const x = -734 + sample(5832 + i) * 161,
      z = -1005 + sample(8547 + i) * 182;
    if (
      !inside(x, z, wood) ||
      reserveIsland(x, z) ||
      nearLine(x, z, greenway, 5) ||
      nearLine(x, z, survey.islandRamp, 5.5)
    )
      continue;
    shrub(leaves, [x, Y, z], 1 + sample(763 + i) * 0.87, 543 + i, i % 3 ? 0x557132 : 0x799242);
  }
  for (const q of houses) {
    for (const wall of sides(q)) {
      if (q.wing && wall.angle === q.angle + Math.PI) continue;
      const n = Math.floor(wall.width / 1.56);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n - 0.5;
        if (Math.abs(t) < 0.16) continue;
        const [x, z] = transform(wall.x, wall.z, wall.angle, t * wall.width, 0.64);
        if (
          nearLine(x, z, survey.islandRamp, 5.5) ||
          nearLine(x, z, greenway, 4) ||
          routes.some(([, w, line]) => nearLine(x, z, line, w / 2 + 0.93))
        )
          continue;
        shrub(leaves, [x, Y, z], 0.91 + 0.52 * sample(q.id + i), q.id + i, 0x608034);
      }
    }
  }
}

export function island(material: T.Material, leaf: T.Material): T.Group {
  const b = new Work(),
    leaves = new Leaves();
  trails(b);
  for (const q of houses) building(b, q);
  coveredWalks(b);
  waterside(b, leaves);
  furniture(b);
  flowerBeds(b, leaves);
  citrus(b, leaves);
  understory(leaves);
  const root = b.build("橘子洲 · 旧址与池园", material);
  leaves.addTo(root, leaf);
  return root;
}
