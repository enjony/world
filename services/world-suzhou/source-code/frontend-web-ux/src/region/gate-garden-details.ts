// Local trims only. The solid terrace plates are also present in whitebox.
import { Glass, Display } from "../finishes";
import { lerp, sample, type Point } from "../geography";
import { tone, type Batch } from "../mesh";
import { gardens, gardenTop } from "./gate-gardens";
import type { Position } from "./sculta-parts";

// Behind the folded glass edge the two roof fields differ in angle, area
// and finish. Positions are estimated in the planes of the two roof decks.
function glazing(b: Batch, at: Position, sign: number, outline: Point[]) {
  const north = sign < 0;
  const a = north ? -1.187 : -0.873;
  const c = Math.cos(a),
    s = Math.sin(a);
  const u = north ? 169.9 : 159.5,
    v = north ? 75.1 : 103.5;
  const point = (x: number, z: number, h: number) =>
    at(sign * (u + x * c - z * s), gardenTop + h, v + x * s + z * c);
  const panel = (x: number, z: number, w: number, d: number, h: number, color: number) =>
    b.quad(point(x, z, h), point(x + w, z, h), point(x + w, z + d, h), point(x, z + d, h), color);
  const span = north ? 62 : 46,
    width = span / 2;
  const x = -span / 2,
    z = -width / 2;
  b.surface = Glass;
  // The glazed perimeter is wider on the curved side of the lawn.
  for (let i = 0; i < outline.length; i++) {
    const [p, q] = outline[i]!,
      [l, r] = outline[(i + 1) % outline.length]!;
    const pointAt = (t: number, m: number, h: number) =>
      at(lerp(sign * u, lerp(p, l, t), m), gardenTop + h, lerp(v, lerp(q, r, t), m));
    b.quad(
      pointAt(0, 0.87, 0.073),
      pointAt(1, 0.87, 0.073),
      pointAt(1, 0.999, 0.073),
      pointAt(0, 0.999, 0.073),
      i % 2 ? 0x2c7678 : 0x3c8086,
    );
    b.surface = 0;
    b.quad(
      pointAt(0, 0.87, 0.081),
      pointAt(0.022, 0.87, 0.081),
      pointAt(0.022, 0.999, 0.081),
      pointAt(0, 0.999, 0.081),
      0xa0b0a9,
    );
    b.surface = Glass;
  }
  b.surface = 0;
  panel(x - 0.72, z - 0.72, span + 1.44, width + 1.44, 0.113, 0x223f43);
  const cell = span / 14;
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 7; j++) {
      const n = sample(sign * 702 + i * 237 + j * 19);
      panel(
        x + i * cell,
        z + j * cell,
        cell,
        cell,
        0.137,
        tone(north ? 0x36543e : 0x71a446, 0.8 + n * 0.45),
      );
    }
  if (north) {
    // Faint rectilinear partitions visible in the northern field.
    for (let k = 0; k < 3; k++)
      panel(x + 1.4, z + 1.4 + (k * (width - 2.8)) / 2, span - 2.8, 0.18, 0.16, 0xaab99d);
    for (let k = 0; k < 5; k++)
      panel(x + 1.4 + (k * (span - 2.8)) / 4, z + 1.4, 0.18, width - 2.8, 0.16, 0xaab99d);
    panel(x - 1, z + width * 0.56, 12, width * 0.25, 0.21, 0x95ada5);
  } else {
    // An inset strip of glazed panels interrupts one side of the turf.
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) panel(x + 2 * i + 3, -z - 2 * j - 2, 1.87, 1.87, 0.163, 0x387575);
    panel(-0.1, z, 0.2, width, 0.19, 0x4b7a40);
  }
}

export function gardenDetails(b: Batch, at: Position) {
  for (const { sign, levels } of gardens) {
    for (const [level, { edge, y }] of levels.entries()) {
      if (level === levels.length - 1) {
        glazing(b, at, sign, edge);
        continue;
      }
      const higher = levels[level + 1]!.edge;
      for (let i = 0; i < edge.length; i++) {
        const j = (i + 1) % edge.length;
        const along = (index: number, t: number, h: number) => {
          const [p, q] = edge[index]!,
            [l, r] = higher[index]!;
          return at(lerp(p, l, t), y + h, lerp(q, r, t));
        };
        const strip = (lo: number, hi: number, offset: number, tint: number) =>
          b.quad(
            along(i, offset, lo),
            along(j, offset, lo),
            along(j, offset, hi),
            along(i, offset, hi),
            tint,
          );
        b.surface = Glass;
        strip(0.085, 1.11, 0.026, 0x63939b);
        b.surface = 0;
        strip(1.08, 1.19, 0.023, 0xb8c0b9);
        const [x0, v0] = edge[i]!,
          [x1, v1] = edge[j]!;
        if (level > 0) {
          const low = levels[level - 1]!.y;
          // Narrow amber strip under each stone nosing, wrapping the bend.
          b.surface = Display;
          strip(-0.57, -0.39, -0.1, 0xffd48f);
          b.surface = 0;
          const n = Math.ceil(Math.hypot(x0 - x1, v0 - v1) / 4.3);
          for (let k = 0; k < n; k++) {
            const u = lerp(x0, x1, k / n),
              v = lerp(v0, v1, k / n);
            const mul = (f: number, h: number) => at(u + f * (x1 - x0), h, v + f * (v1 - v0));
            b.quad(
              mul(0, low + 0.06),
              mul(0.04 / n, low + 0.06),
              mul(0.04 / n, y - 0.65),
              mul(0, y - 0.65),
              0x2d4049,
            );
          }
        }
        if (i > 23 || Math.hypot(x0 - higher[i]![0], v0 - higher[i]![1]) < 3.7 || i % 7 === 5)
          continue;
        // Planted strips stop at the end of each return, leaving the
        // back of the terrace as a continuous, light-coloured path.
        const n = sample(1510 + level * 41 + i + sign);
        const foliage = tone(0x5f824c, 0.7 + 0.58 * n);
        const h = 0.6 + 0.21 * n;
        strip(0.12, h, 0.11, 0x395637);
        strip(0.12, h, 0.31, 0x405c39);
        b.quad(along(i, 0.11, h), along(j, 0.11, h), along(j, 0.31, h), along(i, 0.31, h), foliage);
        if (i % 3 === 0 && n > 0.23) {
          const [x, , z] = along(i, 0.21, 0);
          b.pole(x, y + 0.48, z, 0.09, 1.36, 0x5c5344, 5, 0.068);
          b.pole(x, y + 1.59, z, 0.63, 0.89, 0x486336, 7, 1.06);
          b.pole(x, y + 2.48, z, 1.06, 1.21, tone(foliage, 1.14), 7, 0.43);
        }
      }
    }
  }
  b.surface = 0;
}
