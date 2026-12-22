import { frame, tone } from "./mesh";
import { lerp, type Vec } from "./geography";
import { Lime, Wood, Tile } from "./finishes";
import type { Work } from "./workshop";
export const vermilion = 0x843423,
  walnut = 0x512319,
  glazed = 0x343b46,
  gilt = 0xaf7a37;
export const ivory = 0xe9dfcb;
const lead = 0x555960;
const lift = (t: number) => Math.pow(Math.abs(t), 5.38);
// Each upswept roof descends from the inner ring to a bowed outer edge.
// Neighbouring patches share the same hip vertices, including the kick.
export function skirt(
  b: Work,
  x: number,
  z: number,
  y: number,
  a: number,
  U: number,
  V: number,
  u: number,
  v: number,
  rise: number,
  turn: number,
  style: "tower" | "kiosk" | "hall" = "tower",
) {
  const detail = style === "tower";
  for (let side = 0; side < 4; side++) {
    const rot = a + (side * Math.PI) / 2;
    const { at } = frame(b, x, z, rot);
    const w = side % 2 ? V : U,
      d = side % 2 ? U : V,
      wi = side % 2 ? v : u,
      di = side % 2 ? u : v;
    const node = (s: number, t: number, offset = 0) =>
      at(
        lerp(w, wi, t) * s,
        y + rise * (0.34 * t + 0.66 * t * t) + turn * lift(s) * Math.pow(1 - t, 1.7) + offset,
        lerp(d, di, t),
      );
    const segments = detail ? 24 : 10,
      rows = detail ? 6 : 4;
    for (let i = 0; i < segments; i++) {
      const l = (2 * i) / segments - 1,
        r = (2 * (i + 1)) / segments - 1;
      b.surface = Tile;
      for (let j = 0; j < rows; j++) {
        const p = j / rows,
          q = (j + 1) / rows;
        b.quad(node(l, p), node(r, p), node(r, q), node(l, q), tone(glazed, 1.23 - 0.32 * q));
        b.quad(
          node(l, q, -0.21),
          node(r, q, -0.21),
          node(r, p, -0.21),
          node(l, p, -0.21),
          0x42251b,
        );
      }
      b.surface = Wood;
      b.beam(node(l, 0, -0.17), node(r, 0, -0.17), 0.18, 0.17, vermilion);
      b.beam(node(l, 0), node(r, 0), 0.22, 0.146, glazed);
      if (detail) b.beam(node(l, 0.09, -0.228), node(r, 0.09, -0.228), 0.13, 0.126, walnut);
      if (style === "hall" && side % 2 === 0) {
        // A purlin under the first tile joint supports the long eaves.
        // Interpolate along the built timbers, including their upturned
        // end segments. The analytic curve falls below those chords.
        const a = node(l, 0, -0.224),
          c = node(r, 0, -0.224),
          u = node(l, 1 / rows, -0.36),
          v = node(r, 1 / rows, -0.36);
        b.beam(u, v, 0.261, 0.207, walnut);
        const count = Math.round(((r - l) * w) / 0.32);
        for (let j = 0; j < count; j++) {
          const f = (j + 0.5) / count;
          b.beam(
            [lerp(a[0], c[0], f), lerp(a[1], c[1], f), lerp(a[2], c[2], f)],
            [lerp(u[0], v[0], f), lerp(u[1], v[1], f) + 0.096, lerp(u[2], v[2], f)],
            0.093,
            0.128,
            vermilion,
          );
        }
      }
    }
    b.surface = Tile;
    for (let j = 0; j < rows; j++) {
      b.beam(node(1, j / rows, 0.092), node(1, (j + 1) / rows, 0.092), 0.28, 0.227, lead);
      if (detail)
        b.beam(node(1, j / rows, -0.234), node(1, (j + 1) / rows, -0.234), 0.36, 0.28, walnut);
    }
    if (detail) {
      const n = Math.floor(w / 0.136);
      for (let i = 1; i < n; i++) {
        const s = -1 + (2 * i) / n;
        // Taper the cover tiles towards the hip. Each curved strip has a
        // ridge and shaded flank, independent of world or camera orientation.
        const ds = 0.046 / w;
        const shade = tone(lead, 0.9 + (i % 5) * 0.058);
        for (let j = 0; j < 4; j++) {
          const t = j / 4,
            q = (j + 1) / 4;
          b.quad(
            node(s - ds, t, 0.014),
            node(s, t, 0.083),
            node(s, q, 0.083),
            node(s - ds, q, 0.014),
            shade,
          );
          b.quad(
            node(s, t, 0.083),
            node(s + ds, t, 0.014),
            node(s + ds, q, 0.014),
            node(s, q, 0.083),
            shade,
          );
        }
        b.surface = Wood;
        b.beam(node(s, 0, -0.17), node(s, 0.17, -0.25), 0.089, 0.097, i % 2 ? 0x9e4e30 : 0x774326);
        b.surface = Tile;
      }
    }
    b.part("tail", node(1, 0, 0.025), rot + Math.PI * 0.216, glazed, turn * 0.463);
    if (detail) {
      const p = node(1, 0.095, -0.82);
      b.part("bell", p, 0, 0xac8047);
      b.pole(p[0], p[1] + 0.36, p[2], 0.015, 0.3, 0x31261f, 5);
    }
  }
}
// An upper gable visible in profile from the two gardens. The dark
// verge boards and geometric fretwork sit in front of the lime tympanum.
export function crown(
  b: Work,
  x: number,
  z: number,
  y: number,
  a: number,
  w: number,
  d: number,
  h: number,
) {
  const { at } = frame(b, x, z, a);
  function point(t: number, sign: number, s: number, offset = 0) {
    return at(
      w * s,
      y + h * (0.37 * t + 0.63 * t * t) + 0.23 * lift(s) + offset,
      (1 - t) * d * sign,
    );
  }
  // Mirror the winding with each slope and tile flank. Retain the same
  // diagonal on these curved quads so their actual surface never changes.
  function tile(flip: boolean, p: Vec, q: Vec, r: Vec, s: Vec, tint: number) {
    if (flip) b.quad(p, s, r, q, tint);
    else b.quad(p, q, r, s, tint);
  }
  for (const sign of [-1, 1]) {
    b.surface = Tile;
    const N = 22;
    for (let j = 0; j < 9; j++) {
      const l = j / 9,
        r = (j + 1) / 9;
      for (let i = 0; i < N; i++) {
        const s = (i * 2) / N - 1,
          u = ((i + 1) * 2) / N - 1;
        tile(
          sign < 0,
          point(l, sign, s),
          point(l, sign, u),
          point(r, sign, u),
          point(r, sign, s),
          glazed,
        );
      }
      for (const side of [-1, 1]) {
        b.surface = Lime;
        const p = point(l, sign, side),
          q = point(r, sign, side),
          foot = at(side * w, y - 0.09, 0);
        if (side === sign) b.tri(q, p, foot, ivory);
        else b.tri(p, q, foot, ivory);
        b.surface = Wood;
        b.beam(point(l, sign, side, -0.22), point(r, sign, side, -0.22), 0.267, 0.353, vermilion);
        b.surface = Tile;
        b.beam(point(l, sign, side, 0.075), point(r, sign, side, 0.075), 0.39, 0.196, lead);
      }
    }
    const n = Math.ceil(w / 0.125);
    for (let i = 0; i < n; i++) {
      const s = (2 * (i + 0.5)) / n - 1,
        ds = 0.058 / w;
      for (let j = 0; j < 6; j++) {
        const l = j / 6,
          r = (j + 1) / 6;
        for (const e of [-1, 1])
          tile(
            e === sign,
            point(l, sign, s, 0.08),
            point(r, sign, s, 0.08),
            point(r, sign, s + ds * e, 0.012),
            point(l, sign, s + ds * e, 0.012),
            lead,
          );
      }
    }
    b.surface = Wood;
    const p = (v: number, q: number) => at(sign * (w + 0.036), y + q, v);
    b.beam(p(-d, 0.06), p(d, 0.06), 0.244, 0.204, vermilion);
    for (let i = 0; i < 3; i++)
      for (let j = i - 2; j <= 2 - i; j++) {
        const v = j * 0.72,
          q = 0.51 + 0.465 * i;
        for (const side of [-1, 1]) {
          b.beam(p(v - 0.36, q), p(v, q + 0.22 * side), 0.099, 0.066, walnut);
          b.beam(p(v, q + 0.22 * side), p(v + 0.36, q), 0.099, 0.066, walnut);
        }
      }
    b.part("tail", at(w * sign, y + h + 0.14, 0), sign > 0 ? a + Math.PI : a, glazed, 1.47);
  }
  b.surface = Tile;
  for (let i = 0; i < 22; i++) {
    const l = i / 11 - 1,
      r = (i + 1) / 11 - 1;
    for (const dy of [0.06, 0.36])
      b.beam(point(1, 1, l, dy), point(1, 1, r, dy), dy > 0.1 ? 0.52 : 0.76, 0.32, glazed);
  }
}
export function joint(b: Work, p: Vec, a: number, size = 1) {
  const [x, y, z] = p,
    { at, box } = frame(b, x, z, a);
  b.surface = Wood;
  box(0, y, 0, 0.59 * size, 0.265 * size, 0.58 * size, walnut);
  for (let i = 0; i < 3; i++) {
    const level = y + (0.213 + i * 0.263) * size,
      over = i * 0.132 * size;
    b.part("gong", at(0, level, over), a, vermilion, (0.94 + i * 0.243) * size);
    b.part(
      "ang",
      at(0, level, over + 0.044),
      a + Math.PI / 2,
      i === 1 ? 0x672116 : 0x813d26,
      1.24 * size,
    );
    for (const dir of [-1, 1])
      box(
        dir * (0.34 + i * 0.125) * size,
        level + 0.19 * size,
        over,
        0.192 * size,
        0.127 * size,
        0.285 * size,
        i === 2 ? gilt : walnut,
      );
  }
}
