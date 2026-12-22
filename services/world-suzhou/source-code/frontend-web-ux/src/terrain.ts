import type * as T from "three";
import {
  profile,
  deck,
  transform,
  dongbei,
  entryWay,
  type Vec,
  type Bridge,
  type Lot,
  type Point,
} from "./geography";
import { Batch, frame } from "./mesh";
import { Grass, Flags, Rock, Lime, Tile } from "./finishes";
export const stone = 0x928e80,
  plaster = 0xf8f2df,
  tile = 0x36414a,
  timber = 0x532e23,
  rail = 0xbdb6a5;
export const riverLine = profile.map(([z, w, e]): [Point, Point] => [
  [w, z],
  [e, z],
]);

const strip = (a: Point, b: Point, width: number): [Point, Point] => {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return [transform(...a, angle, 0, -width / 2), transform(...a, angle, 0, width / 2)];
};
export function ribbon(batch: Batch, points: Point[], width: number, y: number, color: number) {
  let prev: [Point, Point] | undefined;
  points.forEach(([x, z], i) => {
    const [ax, az] = points[Math.max(i - 1, 0)]!,
      [bx, bz] = points[Math.min(i + 1, points.length - 1)]!;
    const now = strip([x, z], [x + bx - ax, z + bz - az], width);
    const at = (p: Point): Vec => [p[0], y, p[1]];
    if (prev) batch.quad(at(prev[0]), at(prev[1]), at(now[1]), at(now[0]), color);
    prev = now;
  });
}
export type ParkSurvey = Pick<typeof import("./park"), "ponds" | "paths" | "outline">;
export function land(park?: ParkSurvey, mat?: T.Material, boundary?: Point[]) {
  const { ponds, paths, outline } = park ?? { ponds: [], paths: [], outline: [] };
  const gardenPools = ponds.map((p) => p[0]!);
  const ground = new Batch(),
    water = new Batch();
  const river = [...riverLine.map((p) => p[0]), ...riverLine.map((p) => p[1]).reverse()];
  const outside: Point[] = boundary ?? [
    [-2350, -2700],
    [2200, -2700],
    [2200, 1700],
    [-2350, 1700],
  ];
  ground.surface = Grass;
  ground.patch(outside, [river, ...gardenPools], 0, 0x859058);
  water.patch(river, [], -1.08, 0x3f7a76);
  for (const [edge, ...islands] of ponds) {
    water.patch(edge!, islands, -0.52, 0x3f7a76);
    ground.surface = Grass;
    for (const ring of islands) ground.patch(ring, [], 0, 0x8e9963);
    ground.surface = Rock;
    for (const loop of [edge!, ...islands]) {
      for (let j = 0; j < loop.length; j++) {
        const [x, z] = loop[j]!,
          [u, v] = loop[(j + 1) % loop.length]!;
        ground.quad([x, -0.62, z], [u, -0.62, v], [u, 0, v], [x, 0, z], stone, 0x455445);
      }
    }
  }
  for (let i = 1; i < profile.length; i++) {
    const [z, w, e, r] = profile[i - 1]!,
      [s, a, b, c] = profile[i]!;
    ground.surface = Flags;
    ground.quad([w - 17, 0.012, z], [a - 17, 0.012, s], [a, 0.012, s], [w, 0.012, z], 0xaaa48f);
    ground.quad([e, 0.012, z], [b, 0.012, s], [c + 6, 0.012, s], [r + 6, 0.012, z], 0xb9b29f);
    ground.surface = Rock;
    for (const [l, m] of [
      [w, a],
      [e, b],
    ] as const) {
      ground.quad([l, -1.23, z], [m, -1.23, s], [m, 0.015, s], [l, 0.015, z], 0x888276, 0x364740);
    }
  }
  ground.surface = Flags;
  ribbon(
    ground,
    [[profile[0]![3], -1149.7], [-214.2, -1164.4], dongbei.at(-1)!],
    8,
    0.037,
    0xa89f91,
  );
  ribbon(ground, dongbei, 13, 0.042, 0xaba499);
  ribbon(ground, entryWay, 4, 0.051, 0xb6aea0);
  for (const [id, bridge, p] of paths)
    if (id !== 485084818)
      ribbon(ground, p, bridge ? 1.95 : 1.7, bridge ? 0.078 : 0.035, bridge ? 0x918576 : 0xc2baa3);
  if (outline.length) ribbon(ground, [...outline, outline[0]!], 0.6, 0.012, 0x777961);
  const landMesh = ground.finish("land", mat),
    waterMesh = water.finish("water");
  landMesh.castShadow = false;
  waterMesh.castShadow = false;
  return { landMesh, waterMesh };
}

export function massBridge(b: Batch, q: Bridge) {
  const { at } = frame(b, q.x, q.z, q.axis);
  const v = q.width / 2;
  for (let i = 0; i < 36; i++) {
    const start = (i / 36 - 0.5) * q.length,
      end = ((i + 1) / 36 - 0.5) * q.length;
    const lo = deck(q, start) + 0.04,
      hi = deck(q, end) + 0.04;
    const soffit = (u: number) =>
      deck(q, u) - 0.38 - 1.22 * Math.pow(Math.abs((2 * u) / q.length), 6);
    b.surface = Flags;
    b.quad(at(start, lo, -v), at(start, lo, v), at(end, hi, v), at(end, hi, -v), rail);
    b.surface = Rock;
    b.quad(
      at(start, soffit(start), v),
      at(start, soffit(start), -v),
      at(end, soffit(end), -v),
      at(end, soffit(end), v),
      stone,
    );
    for (const side of [-v, v]) {
      const face: [Vec, Vec, Vec, Vec] = [
        at(start, soffit(start), side),
        at(end, soffit(end), side),
        at(end, hi, side),
        at(start, lo, side),
      ];
      if (side < 0) face.reverse();
      b.quad(...face, stone);
    }
  }
}
export function massHouse(b: Batch, lot: Lot, open = false) {
  const { x, z, angle, width: w, depth: d, height: h } = lot;
  const { at, box } = frame(b, x, z, angle);
  b.surface = Lime;
  const rise = Math.min(2.55, d * 0.32);
  if (!open) box(0, h / 2, 0, w, h, d, plaster);
  else {
    for (const u of [-w / 2 + 0.2, w / 2 - 0.2])
      for (const v of [-d / 2 + 0.24, d / 2 - 0.24]) box(u, h / 2, v, 0.23, h, 0.23, timber);
    box(0, 0.08, 0, w, 0.16, d, stone);
  }
  for (const side of [-1, 1]) {
    b.surface = Tile;
    b.quad(
      at(-w * 0.5 - 0.27, h, side * (d / 2 + 0.5)),
      at(w * 0.5 + 0.27, h, side * (d / 2 + 0.5)),
      at(w * 0.5 + 0.27, h + rise, 0),
      at(-w * 0.5 - 0.27, h + rise, 0),
      tile,
    );
    b.surface = Lime;
    b.tri(
      at(side * w * 0.5, h, -d / 2),
      at(side * w * 0.5, h, d / 2),
      at(side * w * 0.5, h + rise, 0),
      plaster,
    );
  }
}
