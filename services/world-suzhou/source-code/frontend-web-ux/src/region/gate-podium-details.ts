import { Display } from "../finishes";
import { lerp, type Point } from "../geography";
import type { Batch } from "../mesh";
import type { Position } from "./sculta-parts";
import {
  eave,
  galleryBack,
  galleryEdge,
  gallerySpan,
  podiumDeck,
  podiumSpring,
  podiumWings,
  vaultSteps,
  vaultV,
  vaultY,
} from "./gate-podium";

// The two light-box arrays have different lengths and gaps. They are fixed
// to the actual west faces of the asymmetric podiums, above pedestrian level.
function bays(b: Batch, at: Position, start: Point, end: Point, north: boolean) {
  const point = (t: number, h: number, d: number) =>
    at(lerp(start[0], end[0], t), h, lerp(start[1], end[1], t) + d);
  const strip = (l: number, r: number, y: number, h: number, d: number, color: number) => {
    b.quad(point(l, y, d), point(r, y, d), point(r, h, d), point(l, h, d), color);
  };
  b.surface = 0;
  strip(0, 1, 6.8, 21.5, 0.26, 0x243542);
  for (const h of [7, 11, 15, 19, 21.5]) strip(0, 1, h, h + 0.21, 0.32, 0x4c616d);
  for (const t of north ? [0.057, 0.352, 0.477, 0.602, 0.831] : [0.082, 0.381, 0.542, 0.703]) {
    const w = north ? 0.116 : 0.151;
    strip(t - 0.006, t + w + 0.006, 8.5, 20.6, 0.36, 0x162737);
    b.surface = Display;
    strip(t, t + w, 8.8, 20.2, 0.4, 0x98b7c6);
    b.surface = 0;
  }
  for (const h of [22, 24.9, 28, 30.8]) {
    strip(0, 1, h, h + 0.37, 0.29, 0xd2cbb7);
    for (let j = 0; j < 12; j++) {
      const k = north ? j : 11 - j;
      if ((k + Math.floor(h)) % 7 >= 3 && h !== 24.9) continue;
      strip(j / 12, (j + 1) / 12 - 0.002, h + 0.38, h + 2.47, 0.26, 0xc9bba4);
    }
  }
  const inner = north ? 1 : 0;
  const outer = north ? 0 : 1;
  const floor = (t: number, d: number) => point(t, podiumDeck + 0.042, d);
  b.quad(floor(inner, -0.1), floor(outer, -0.1), floor(outer, -21), floor(inner, -7.7), 0xb39d83);
  b.beam(point(0, podiumDeck + 0.84, 0), point(1, podiumDeck + 0.84, 0), 0.15, 0.17, 0x526162);
  for (let j = 0; j <= 12; j++)
    b.beam(point(j / 12, podiumDeck, 0), point(j / 12, podiumDeck + 0.89, 0), 0.09, 0.09, 0x495960);
  // Small plant screens seen at opposite ends of the outside terraces.
  if (north) {
    for (let j = 0; j <= 5; j++)
      b.beam(
        point(0.01, podiumDeck + 1.5, -1.4 - j),
        point(0.16, podiumDeck + 1.5, -1.4 - j),
        0.72,
        0.34,
        0xa9a493,
      );
    for (const x of [0.01, 0.16])
      b.beam(
        point(x, podiumDeck + 0.7, -0.8),
        point(x, podiumDeck + 0.7, -7),
        0.24,
        1.45,
        0x45515a,
      );
  } else {
    for (let j = 0; j < 6; j++) {
      const t = 0.58 + 0.065 * j;
      const a = point(t, podiumDeck + 1.94, -1.4),
        c = point(t, podiumDeck + 1.94, -6.6);
      b.beam(a, c, 2.9, 0.4, 0x635648);
      for (const d of [-1.6, -6.4])
        b.beam(point(t, podiumDeck, d), point(t, podiumDeck + 2, d), 0.18, 0.18, 0x4b4341);
    }
  }
}

export function podiumDetails(b: Batch, at: Position) {
  for (const [i, { ring, stations }] of podiumWings.entries()) {
    bays(b, at, ring[0]!, ring[1]!, i === 0);
    const atRoof = (u: number, t: number) => at(u, vaultY(t) + 0.095, vaultV(u, t));
    for (const [index, u] of stations.entries()) {
      for (let k = 0; k < vaultSteps; k++) {
        const t = k / vaultSteps;
        const a = atRoof(u, t),
          d = atRoof(u, t + 1 / vaultSteps);
        const edge = u === -30 || u === 30;
        if (edge) {
          b.beam(a, d, 0.24, 0.17, 0x3d535d);
          b.beam(
            at(u, a[1] + 0.99, vaultV(u, t)),
            at(u, d[1] + 0.99, vaultV(u, t + 1 / vaultSteps)),
            0.12,
            0.15,
            0x7c8b90,
          );
          b.beam(a, at(u, a[1] + 1, vaultV(u, t)), 0.099, 0.099, 0x4d606b);
        } else {
          const dir = index === stations.length - 1 ? -1 : 1;
          b.quad(
            a,
            d,
            atRoof(u + 0.16 * dir, t + 1 / vaultSteps),
            atRoof(u + 0.16 * dir, t),
            0xc6c4b9,
          );
        }
      }
      if (!index) continue;
      const last = stations[index - 1]!;
      for (let k = 0; k <= vaultSteps; k += 4) {
        const t = k / vaultSteps;
        b.beam(atRoof(last, t), atRoof(u, t), 0.16, 0.16, 0xbcbcb3);
      }
      const atEave = (x: number, y: number, offset = 0.34) => at(x, y, galleryEdge(x) + offset);
      for (const h of [34.4, 36.08, 37.76, eave - 0.21]) {
        b.quad(
          atEave(last, h),
          atEave(u, h),
          atEave(u, h + 0.21),
          atEave(last, h + 0.21),
          0xb9b9ab,
        );
      }
      if (index === 2 || index === 5) {
        b.quad(
          atEave(last, 34.03, 0.26),
          atEave(u, 34.03, 0.26),
          atEave(u, 39.4, 0.26),
          atEave(last, 39.4, 0.26),
          0xd8c5ab,
        );
      }
    }
  }

  // The middle roof is short. Continue its ribs back to the guardrail
  // without covering the open court between the two tower shafts.
  for (const u of gallerySpan) {
    const t = (galleryBack(u) - podiumSpring) / (galleryEdge(u) - podiumSpring);
    const point = (j: number) =>
      at(u, vaultY(lerp(t, 1, j / 5)) + 0.12, lerp(galleryBack(u), galleryEdge(u), j / 5));
    for (let j = 0; j < 5; j++) b.beam(point(j), point(j + 1), 0.15, 0.16, 0xbdb9ac);
  }
  b.surface = 0;
}
