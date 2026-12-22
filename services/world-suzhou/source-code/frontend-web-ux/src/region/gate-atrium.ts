import { Display, Glass } from "../finishes";
import { lerp, sample, type Point } from "../geography";
import { tone, type Batch } from "../mesh";
import { hallHalf, westEntry } from "./gate-axis";
import {
  bank,
  canopy,
  upperEast,
  eastFace,
  linkEdge,
  linkLevel,
  portico,
  posts,
  terrace,
} from "./gate-plan";
import type { Position } from "./sculta-parts";

// The two ends of the lobby are seen together in photographs looking through
// the gate. Keep the broad glazed entrance on Xingguang Street distinct from
// the higher open-air galleries and the three escalators at the west end.
function galleries(b: Batch, at: Position, west: boolean, detail: boolean) {
  const half = west ? hallHalf : 26;
  const count = detail ? 26 : 8;
  for (let level = 0; level < 3; level++) {
    const y = linkLevel(level);
    const point = (u: number, h: number, d: number) => {
      const v = west ? linkEdge(level, u) + 0.22 + d : upperEast(u) - 0.45 - d;
      return at(u, y + h, v);
    };
    for (let i = 0; i < count; i++) {
      const l = half * ((2 * i) / count - 1),
        r = half * ((2 * (i + 1)) / count - 1);
      const pane = (
        low: number,
        high: number,
        depth: number,
        color: number,
        finish = 0,
        shade = 0.78,
      ) => {
        b.surface = finish;
        b.quad(
          point(l, low, depth),
          point(r, low, depth),
          point(r, high, depth),
          point(l, high, depth),
          color,
          tone(color, shade),
        );
      };
      // Pale glass rail over a deep metal sill. The ceiling lights follow a
      // shallower curve, visible through the three-storey eastern curtain.
      pane(0.04, 6.64, 0, west ? 0x584f48 : 0x9f8776, Glass);
      pane(0.04, 1.1, 0.14, west ? 0x3f4241 : 0x8c7b71);
      pane(1.1, 1.89, 0.12, west ? 0x6d8787 : 0x9b9c92, Glass);
      if (!detail) continue;
      const n = sample(i + 87 * level);
      pane(1.9, 5.51, 0.09, tone(west ? 0x846f56 : 0xbda38b, 0.77 + n * 0.32), Display, 0.42);
      const strip = (x: number, h: number) =>
        point(x, 4.75 + h + 0.59 * Math.sin(x / 7 + level * 0.72), 0.127);
      b.quad(strip(l, 0), strip(r, 0), strip(r, 0.13), strip(l, 0.13), 0xf8d799);
      const curve = (x: number, h: number) =>
        point(x, 1.04 + h + 0.44 * Math.cos(x / 5.2 + level * 0.92), 0.167);
      b.surface = 0;
      b.quad(curve(l, 0), curve(r, 0), curve(r, 0.72), curve(l, 0.72), west ? 0x3d4344 : 0x857766);
      b.surface = Display;
      b.quad(curve(l, 0.72), curve(r, 0.72), curve(r, 0.81), curve(l, 0.81), 0xffde9e);
      pane(5.54, 5.69, 0.14, west ? 0xaca387 : 0xeac493, Display);
      pane(6.28, 6.56, 0.19, 0x424b50);
      b.surface = 0;
      b.quad(
        point(l, 0, 0.203),
        point(l + 0.082, 0, 0.203),
        point(l + 0.082, 6.63, 0.203),
        point(l, 6.63, 0.203),
        0x38484a,
      );
    }
  }
  b.surface = 0;
  if (!west) {
    // Terrace between the ground-floor entrance and the recessed glass.
    // Keep the parapet anchored to the edge of the ground footprint.
    for (let j = -12; j < 12; j++) {
      const rail = (i: number, y: number) =>
        at((i * hallHalf) / 12, terrace + y, eastFace((i * hallHalf) / 12) - 0.17);
      b.surface = Glass;
      b.quad(rail(j, 0), rail(j + 1, 0), rail(j + 1, 1.12), rail(j, 1.12), 0x8a9e9e);
      b.surface = 0;
      b.beam(rail(j, 1.14), rail(j + 1, 1.14), 0.15, 0.11, 0xb9b9ae);
      if (detail) b.beam(rail(j, 0), rail(j, 1.13), 0.08, 0.09, 0x53696b);
    }
    // Thin curtain-wall grid between the eastern galleries and the roof.
    for (let j = -13; j < 13; j++) {
      const p = (i: number, top: boolean) => {
        const u = i * 2;
        return at(u, top ? canopy(u, 0)[1] - 0.5 : 32.05, upperEast(u) - 0.33);
      };
      b.surface = Glass;
      b.quad(p(j, false), p(j + 1, false), p(j + 1, true), p(j, true), 0x77898a, 0xba9b7f);
      b.surface = 0;
      if (detail) b.beam(p(j, false), p(j, true), 0.098, 0.24, 0x4e5958);
    }
  }
}

function canopies(b: Batch, at: Position, detail: boolean) {
  const p = (u: number, v: number) => at(u, 7.56 + (92 - v) * 0.046, v);
  b.surface = Glass;
  b.quad(p(-16, 82.3), p(16, 82.3), p(16, 93.3), p(-16, 93.3), 0x94adb0);
  b.surface = 0;
  for (const u of posts) {
    const fork = at(u, 5.05, portico);
    b.beam(at(u, 0.015, portico), fork, 0.76, 0.72, 0xc7c9c2);
    for (const v of [82.6, 89.8]) b.beam(fork, p(u, v), 0.41, 0.53, 0xc6cbc3);
  }
  b.beam(p(-16, 82.3), p(16, 82.3), 0.28, 0.34, 0xd5d9d2);
  if (!detail) return;
  for (let k = -8; k <= 8; k++) b.beam(p(2 * k, 82.3), p(2 * k, 93.3), 0.17, 0.31, 0xc1cbc9);
  for (let k = 0; k < 5; k++)
    b.beam(p(-16, 84 + 1.8 * k), p(16, 84 + 1.8 * k), 0.16, 0.2, 0xc1cbc9);
  b.beam(at(bank.right, terrace, bank.top), at(hallHalf, terrace, bank.top), 0.38, 0.29, 0x606e6f);
  for (let i = 0; i < 20; i++) {
    const l = lerp(bank.right, hallHalf, i / 20),
      r = lerp(bank.right, hallHalf, (i + 1) / 20);
    const q = (x: number, y: number) => at(x, terrace + y, bank.top + 0.09);
    b.surface = Glass;
    b.quad(q(l, -1.3), q(r - 0.08, -1.3), q(r - 0.08, 1.35), q(l, 1.35), 0xa0b6b5);
    b.surface = 0;
    b.beam(q(l, 1.35), q(r, 1.35), 0.13, 0.13, 0x485654);
  }
}

export function atrium(b: Batch, at: Position, detail: boolean) {
  galleries(b, at, true, detail);
  galleries(b, at, false, detail);
  canopies(b, at, detail);
  // In the street view this soffit belongs to the elevated terrace, not
  // a canopy attached to the glass doors at the bottom of the west lobby.
  b.quad(
    at(-hallHalf, 10.85, westEntry),
    at(hallHalf, 10.85, westEntry),
    at(hallHalf, 10.85, bank.top),
    at(-hallHalf, 10.85, bank.top),
    0x8d7a67,
  );
}

// Projected bands behind fine bronze louvres. Use the same height fractions
// on every face so the storeys wrap around the bend in the shopfront.
export function screen(b: Batch, at: Position, a: Point, d: Point) {
  const p = (pt: Point, t: number, off: number) =>
    at(pt[0] - Math.sign(pt[0]) * off, lerp(12.5, canopy(pt[0], 1)[1] - 1.25, t), pt[1] + off);
  const panel = (l: number, h: number, off: number, c: number, lo = c) =>
    b.quad(p(a, l, off), p(d, l, off), p(d, h, off), p(a, h, off), c, lo);
  panel(0, 1, 0.32, 0x3b343b);
  for (let j = 0; j < 4; j++) {
    const low = j * 0.24 + 0.025;
    panel(low, low + 0.166, 0.354, 0x8a9194, 0x49515b);
    panel(low + 0.17, low + 0.219, 0.36, 0x342a2c);
  }
  const n = Math.max(1, Math.round(Math.hypot(d[0] - a[0], d[1] - a[1]) / 2.4));
  for (let j = 0; j < n; j++) {
    const q: Point = [lerp(a[0], d[0], j / n), lerp(a[1], d[1], j / n)];
    b.beam(p(q, 0, 0.41), p(q, 1, 0.41), 0.16, 0.19, 0x453737);
  }
  for (let j = 0; j < 64; j++)
    panel(j / 64, (j + 0.37) / 64, 0.49, sample(j) > 0.5 ? 0x382b2d : 0x423133);
}
