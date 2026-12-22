import { conform } from "./grade";
import type { Batch } from "../mesh";
import type { Point, Vec } from "../geography";
import { elevation, type Cell, type Way } from "./survey";
import { links, rise, roadLevel } from "./surface";
import type { Scale } from "./blocks";

const lanes = [0xcebfa1, 0xbab7a7, 0x9e9f98, 0x818784, 0x777f80, 0x697579, 0x7f7669];
export function streets(ground: Batch, structures: Batch, cell: Cell, scale: Scale) {
  const white = scale === "whitebox",
    walk = scale === "walk";
  for (const way of cell.ways) {
    const { span, path, kind, width } = way;
    const water = kind < 20,
      rail = kind === 26,
      ancient = way.name === "宝带桥";
    const paved = kind >= 22 && !rail;
    const level = roadLevel(way);
    const color = white
      ? water
        ? 0x95b9c9
        : 0xf2f1e8
      : water
        ? 0x528791
        : ancient
          ? 0xbeae94
          : lanes[kind - 20]!;
    const edge = white ? 0xd5d2c9 : span ? 0xa3a39b : 0xcac2ad;
    const half = width / 2;
    const axis = path.map(([x, z], i): Point => {
      const [ux, uz] = path[i - 1] ?? path[i]!;
      const [vx, vz] = path[i + 1] ?? path[i]!;
      const a = Math.hypot(x - ux, z - uz) || 1,
        b = Math.hypot(vx - x, vz - z) || 1;
      const dx = (x - ux) / a + (vx - x) / b,
        dz = (z - uz) / a + (vz - z) / b;
      const length = Math.hypot(dx, dz) || 1;
      return [-dz / length, dx / length];
    });
    ground.surface = water ? 1 : kind;
    for (const [i, { a, b, start, length }] of links(way).entries()) {
      const [u, v] = axis[i]!,
        [m, n] = axis[i + 1]!;
      const step = span ? (ancient ? 2 : walk ? 8 : 18) : cell.relief ? 38 : Infinity;
      const count = Math.max(1, Math.ceil(length / step));
      const at = (t: number, lateral: number, h = 0): Vec => {
        const f = t / count;
        const x = a[0] + (b[0] - a[0]) * f + (u + (m - u) * f) * lateral,
          z = a[1] + (b[1] - a[1]) * f + (v + (n - v) * f) * lateral;
        return [x, elevation(cell, x, z) + level + rise(way, start + f * length) + h, z];
      };
      for (let j = 0; j < count; j++) {
        const stripe = (left: number, right: number, y: number, c: number) => {
          const quad: [Vec, Vec, Vec, Vec] = [
            at(j, left, y),
            at(j, right, y),
            at(j + 1, right, y),
            at(j + 1, left, y),
          ];
          if (cell.relief && !span) conform(ground, cell, quad, level + y, c);
          else if (left < right) ground.quad(...quad, c);
          else ground.quad(quad[1], quad[0], quad[3], quad[2], c);
        };
        stripe(-half, half, 0, color);
        if (water) continue;
        if (rail) {
          if (!white)
            for (const side of [-0.72, 0.72]) stripe(side - 0.085, side + 0.085, 0.018, 0x373d3f);
        } else if (paved) {
          for (const side of [-1, 1]) {
            ground.surface = span ? kind : 20;
            stripe(side * (half - 0.04), side * (half + (span ? 0.22 : 1.6)), -0.012, edge);
            if (walk && !span) {
              stripe(side * (half + 0.03), side * (half + 0.21), 0.003, 0x978e7e);
              if (kind === 24) stripe(side * (half + 1.1), side * (half + 1.37), -0.006, 0xd0ae64);
            }
            ground.surface = kind;
            if (walk && kind >= 23)
              stripe(side * (half - 0.5), side * (half - 0.37), 0.009, 0xd7d4be);
          }
          if (!white && kind >= 23) stripe(-0.076, 0.076, 0.012, 0xf3d69b);
        }
        if (span)
          bridge(structures, way, at, j, start + (length * j) / count, length / count, white, walk);
      }
    }
  }
}

function bridge(
  batch: Batch,
  w: Way,
  at: (s: number, o: number, h?: number) => Vec,
  j: number,
  along: number,
  step: number,
  white: boolean,
  walk: boolean,
) {
  const ancient = w.name === "宝带桥";
  const light = white ? 0xe5e2d9 : ancient ? 0xc3b9a1 : 0xb2b6b3;
  const dark = white ? 0xc8c5b9 : ancient ? 0x877d6d : 0x747d79;
  const half = w.width / 2;
  const rail = w.kind === 26;
  const h = w.kind <= 21 ? 0.27 : 0.63;
  const y = rise(w, along + step / 2);
  const every = ancient ? w.span / 53 : 28;
  const p0 = at(j, -half, -h),
    p1 = at(j, half, -h),
    q0 = at(j + 1, -half, -h),
    q1 = at(j + 1, half, -h);
  batch.quad(p0, p1, q1, q0, dark);
  for (const side of [half, -half]) {
    const a = at(j, side),
      b = at(j + 1, side);
    batch.quad(a, b, at(j + 1, side, -h), at(j, side, -h), light, dark);
    if (rail || y < 0.17) continue;
    if (ancient) {
      batch.beam(at(j, side, 0.11), at(j + 1, side, 0.11), 0.24, 0.22, light);
      if (walk) {
        batch.beam(at(j, side, 0.71), at(j + 1, side, 0.71), 0.145, 0.13, light);
        batch.pole(a[0], a[1], a[2], 0.104, 0.88, light, 6);
      }
    } else {
      batch.beam(at(j, side, 0.38), at(j + 1, side, 0.38), 0.19, 0.72, light);
      if (walk) batch.beam(at(j, side, 0.85), at(j + 1, side, 0.85), 0.11, 0.12, 0x516562);
    }
  }
  const position = Math.ceil(along / every) * every;
  if (y < 0.52 || position >= along + step || position <= 0.2 || position >= w.span - 1) return;
  const t = j + (position - along) / step;
  const [x, py, z] = at(t, 0);
  const base = at(t, half);
  const angle = Math.atan2(base[2] - z, base[0] - x);
  batch.box(
    x,
    py / 2 - 0.2,
    z,
    w.width * 0.86,
    Math.max(0.5, py + 0.08),
    ancient ? 0.75 : 1.83,
    light,
    angle,
  );
  if (!ancient) {
    batch.box(x, py - 0.88, z, w.width, 0.88, 2.5, dark, angle);
    return;
  }
  // Radial soffit voussoirs along the Baodai footbridge.
  if (position + every >= w.span || y < 1) return;
  for (let k = 0; k < 10; k++) {
    const arch = (i: number, offset: number) => {
      const a = (i * Math.PI) / 10;
      return at(t + (every * (1 - Math.cos(a))) / (2 * step), offset, -1.34 + Math.sin(a) * 1.08);
    };
    const l = arch(k, -half),
      r = arch(k, half),
      u = arch(k + 1, -half),
      v = arch(k + 1, half);
    batch.quad(l, r, v, u, dark);
    for (const [a, b] of [
      [l, u],
      [r, v],
    ] as const) {
      batch.quad(
        a,
        b,
        [b[0], py - 0.1, b[2]],
        [a[0], py - 0.1, a[2]],
        k % 2 ? light : 0xb6ad9a,
        dark,
      );
    }
  }
}
