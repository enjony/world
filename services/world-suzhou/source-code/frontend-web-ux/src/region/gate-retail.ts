import { Display, Glass } from "../finishes";
import { lerp, sample, type Point } from "../geography";
import { tone, type Batch } from "../mesh";
import { screen as bronzeScreen } from "./gate-atrium";
import { canopy, eastFace, localPlan } from "./gate-plan";
import { hallHalf, westEntry } from "./gate-axis";
import type { Position } from "./sculta-parts";

// Street-scale interpretation of the shopfronts in Benoy's western photograph.
// Keep the extent of each bay on its surveyed edge. No interior is implied.
function bays(
  b: Batch,
  at: Position,
  start: Point,
  end: Point,
  kind: "mall" | "door" | "lake" | "quay",
) {
  const [x, z] = start;
  const w = Math.hypot(end[0] - x, end[1] - z);
  const dx = (end[0] - x) / w,
    dz = (end[1] - z) / w;
  const p = (u: number, y: number, d: number) => at(x + dx * u - dz * d, y, z + dz * u + dx * d);
  const entrance = kind === "door",
    quay = kind === "quay",
    lake = kind === "lake" || quay;
  const count = entrance ? 10 : Math.max(1, Math.round(w / (lake ? 5 : 6.25)));
  const step = w / count;
  const behindScreen =
    kind === "mall" && z >= 198 && end[1] >= 198 && Math.min(Math.abs(x), Math.abs(end[0])) < 75;
  const metal = quay ? 0x5e4e43 : lake ? 0x9db5bd : 0x483f3d;
  const pane = (
    l: number,
    r: number,
    low: number,
    high: number,
    d: number,
    color: number,
    mode = 0,
    shade = 0.79,
  ) => {
    b.surface = mode;
    b.quad(p(l, low, d), p(r, low, d), p(r, high, d), p(l, high, d), color, tone(color, shade));
  };
  for (let j = 0; j < count; j++) {
    const left = j * step,
      right = left + step,
      mid = (left + right) / 2;
    const n = sample(Math.round(13 * x + z) + j * 37);
    const doorway = entrance ? j >= 2 && j <= 7 : lake ? j % 5 === 2 : j % 4 === 1;
    const lit = !doorway && n > (quay ? 0.4 : lake ? 0.79 : 0.38);
    const c =
      entrance && doorway
        ? n > 0.82
          ? 0x45595e
          : 0x687777
        : lit
          ? n > 0.74
            ? 0xe4be89
            : 0xbda18e
          : doorway
            ? 0x32515b
            : 0x638e97;
    const frame = j % 4 === 0 ? 0.21 : 0.085;
    pane(left, right, 0.16, 4.84, 0.169, c, lit ? Display : Glass, 0.46);
    // Recess the glass between deep bronze piers and a projecting transom.
    pane(left, left + frame, 0.11, 4.88, 0.246, metal);
    b.surface = 0;
    b.quad(
      p(left + frame, 0.11, 0.165),
      p(left + frame, 0.11, 0.248),
      p(left + frame, 4.88, 0.248),
      p(left + frame, 4.88, 0.165),
      0x6c6359,
    );
    pane(mid - 0.046, mid + 0.046, 0.17, 4.83, 0.22, metal);
    pane(left, right, 3.27, 3.43, 0.225, metal);
    pane(left, right, 4.27, 4.39, 0.23, lit ? 0xffdfab : 0xc6c6b4, lit ? Display : 0);
    if (entrance && doorway) {
      // Two recessed sliding leaves, transom lights and a darker sill.
      for (const x of [left, mid]) {
        const end = x + step / 2;
        pane(x + 0.1, end - 0.12, 0.28, 3.15, 0.186, 0x89948f, Display, 0.29);
        pane(x + 0.11, end - 0.15, 1.45, 1.53, 0.207, 0xb4b3a0);
        pane(x + 0.08, x + 0.24, 0.19, 3.22, 0.22, 0xc1beb0);
        pane(x + 0.19, end - 0.17, 3.47, 4.2, 0.19, 0xdcd9c3, Display, 0.63);
      }
    }
    if (doorway) {
      for (const k of [-1, 1]) {
        const door = mid + k * step * 0.31;
        pane(door - 0.06, door + 0.06, 0.17, 3.27, 0.243, metal);
        pane(mid + 0.14 * k - 0.028, mid + 0.14 * k + 0.028, 0.93, 1.86, 0.248, 0xd4c9aa);
      }
      pane(left, right, 0.105, 0.215, 0.22, 0x7b7f79);
    } else if (lit) {
      for (const side of [-1, 1]) {
        const l = mid + side * 0.248 * step;
        pane(l - 0.52, l + 0.52, 0.25, 0.72, 0.19, 0x8a6956);
        pane(
          l - 0.34,
          l + 0.34,
          0.72,
          2.34 - 0.42 * n,
          0.19,
          side > 0 ? 0xffebc7 : 0xbcc3c1,
          Display,
        );
      }
    }
    if (quay) {
      // Short projecting awnings in groups, broken at each doorway.
      // A warm under-light on the transom is visible from the promenade.
      const out = doorway ? 1.81 : 1.37;
      const cloth = doorway ? 0xd0bd9d : n > 0.55 ? 0x804740 : 0x476765;
      b.surface = 0;
      b.quad(
        p(left, 3.59, 0.17),
        p(right, 3.59, 0.17),
        p(right, 3.25, out),
        p(left, 3.25, out),
        cloth,
      );
      pane(left, right, 3.02, 3.25, out, cloth);
      pane(left, right, 3.06, 3.1, out + 0.015, 0xe8ca94);
      pane(left + 0.26, right - 0.26, 3.3, 3.356, 0.58, 0xffdb96, Display);
      // Upper advertising panels have no brand artwork.
      const base = doorway ? 0x294342 : 0x493b32;
      pane(left + 0.04, right - 0.04, 3.65, 4.71, 0.34, base);
      if (w > 5 && j % 2 === 0) {
        // A small brass fan motif and two inlaid lines, without lettering.
        b.surface = Display;
        const c = n > 0.5 ? 0xb0ccc2 : 0xf1cf92;
        for (let k = 0; k < 5; k++) {
          const tip = (i: number) => p(mid + 0.53 * Math.cos(i), 3.91 + 0.54 * Math.sin(i), 0.372);
          b.tri(p(mid, 3.91, 0.372), tip(0.14 + 0.575 * k), tip(0.63 + 0.575 * k), c);
        }
        pane(left + 0.31, mid - 0.71, 4.11, 4.16, 0.366, c, Display);
        pane(mid + 0.71, right - 0.31, 4.11, 4.16, 0.366, c, Display);
      }
      b.surface = 0;
    }
    if (lake) continue;
    if (entrance) {
      // Double-height glass with a light transom over the sliding doors.
      // The two rounded bronze ceiling returns seen behind the door
      // glass are part of the exterior reflection, not playable rooms.
      const center = Math.abs(mid - w / 2) < 7.2;
      const color = center ? 0xd7d9cb : doorway ? 0xab946f : 0x796958;
      pane(left, right, 4.8, 10.95, 0.18, color, Display, 0.66);
      if (center) {
        for (let k = 0; k < 3; k++) {
          const u = left + (k * step) / 3;
          pane(u + 0.17, u + step / 3 - 0.08, 5.3, 6.4, 0.192, 0xe2e6d7, Display);
          pane(u, u + 0.12, 4.92, 6.54, 0.21, 0x4b5755);
        }
      }
      if (z > 180 && j === 0) {
        const inset = (t: number, side: number) => {
          const f = Math.sin(Math.PI * t);
          return p(w / 2 + side * (w / 2 - 18.9 * f), 8.12 - 1.68 * Math.cos(Math.PI * t), 0.21);
        };
        for (const sign of [-1, 1]) {
          b.surface = 0;
          const outer = (t: number) =>
            p(w / 2 + sign * w * 0.51, 8.12 - 1.68 * Math.cos(Math.PI * t), 0.21);
          for (let i = 0; i < 18; i++) {
            const f = i / 18,
              g = (i + 1) / 18;
            b.quad(outer(f), inset(f, sign), inset(g, sign), outer(g), 0x604637, 0x795136);
          }
        }
      }
      pane(left, left + 0.1, 4.82, 10.95, 0.24, metal);
      pane(mid - 0.04, mid + 0.04, 4.82, 10.95, 0.235, 0x626960);
      pane(left, right, 8.84, 8.97, 0.25, 0xb4aa93);
      pane(left, right, 10.58, 10.7, 0.24, 0xffe1a6, Display);
      for (const post of [left, mid])
        for (const y of [5.2, 7.8, 9.9])
          pane(post - 0.068, post + 0.15, y, y + 0.18, 0.263, 0xffe2ac, Display);
      continue;
    }
    for (const h of behindScreen ? [6] : [6, 12]) {
      const a = sample(j * 11 + h + Math.floor(z * 9));
      const warm = a > (h === 6 ? 0.52 : 0.87);
      pane(
        left,
        right,
        h,
        h + 4.79,
        0.17,
        warm ? 0xb39a7a : a > 0.34 ? 0x5f8995 : 0x4b6474,
        warm ? Display : Glass,
        0.54,
      );
      pane(left, left + 0.14, h, h + 4.84, 0.23, metal);
      for (const f of [0.33, 0.67]) {
        const u = left + step * f;
        pane(u - 0.054, u + 0.054, h, h + 4.84, 0.22, metal);
      }
      pane(left, right, h + 3.8, h + 3.96, 0.21, metal);
    }
  }
  for (const h of lake
    ? [4.92]
    : entrance
      ? [10.83]
      : behindScreen
        ? [4.92, 10.83]
        : [4.92, 10.83, 16.91]) {
    pane(0, w, h - 0.11, h + 0.45, 0.205, 0x34404a);
    pane(0, w, h - 0.18, h - 0.06, 0.25, lake ? 0xa3b4ba : 0xf5ce94, lake ? 0 : Display);
    b.surface = 0;
    b.quad(
      p(0, h + 0.45, 0.16),
      p(w, h + 0.45, 0.16),
      p(w, h + 0.45, 0.68),
      p(0, h + 0.45, 0.68),
      0xc8bfb1,
    );
    pane(0, w, h + 0.39, h + 0.54, 0.68, 0x9d9384);
  }
  b.surface = 0;
}

// The dark louvres above the shopfronts wrap round both corners, set back
// progressively under the lip of the glass canopy.
function corner(b: Batch, at: Position, a: Point, d: Point) {
  const v = (p: Point, t: number) =>
    at(p[0] - Math.sign(p[0]) * 0.23, lerp(12.5, canopy(p[0], 1)[1] - 1.25, t), p[1] + 0.39);
  // Continue the glazing above the last bay around the corner.
  if (Math.min(Math.abs(a[0]), Math.abs(d[0])) === hallHalf) {
    const base = Math.sign(a[0]) * hallHalf;
    const sign = Math.sign(base);
    for (const y of [18.5, 23.3, 28.1, 32.9, 37.7]) {
      const q = (i: number, h: number) => at(base - sign * 0.16, y + h, 166 + i * 2);
      for (let i = 0; i < 16; i++) {
        b.surface = Glass;
        b.quad(q(i, 0), q(i + 1, 0), q(i + 1, 4.82), q(i, 4.82), 0x5d7276, 0x283434);
        b.surface = 0;
        b.quad(q(i, 0), q(i + 0.04, 0), q(i + 0.04, 4.82), q(i, 4.82), 0x293941);
      }
      const band = (i: number, h: number) => at(base - sign * 0.38, y + h, 166 + i * 2);
      b.quad(band(0, 0.07), band(16, 0.07), band(16, 0.6), band(0, 0.6), 0x9daba7);
    }
    b.beam(at(base, 12.5, 198), v([base, 198], 0.98), 0.31, 0.44, 0x615150);
  }
  bronzeScreen(b, at, a, d);
}
export function shopfronts(b: Batch, at: Position, outlines: number[][][]) {
  for (const ring of outlines.slice(0, 2)) {
    for (const [i, a] of ring.entries()) {
      const d = ring[(i + 1) % ring.length]!;
      if (Math.abs(a[0]!) === hallHalf && Math.abs(d[0]!) === hallHalf) {
        const x = a[0]!;
        if (x < 0) bays(b, at, [x, 198], [x, westEntry], "mall");
        else bays(b, at, [x, westEntry], [x, 198], "mall");
        continue;
      }
      const outside = Math.min(a[1]!, d[1]!) >= 140;
      if (
        outside ||
        (Math.max(a[1]!, d[1]!) < 95 && Math.max(Math.abs(a[0]!), Math.abs(d[0]!)) < 96)
      )
        bays(b, at, a as Point, d as Point, "mall");
      if (outside && Math.max(Math.abs(a[0]!), Math.abs(d[0]!)) < 36)
        corner(b, at, a as Point, d as Point);
    }
  }
  bays(b, at, [-hallHalf, westEntry], [hallHalf, westEntry], "door");
  bays(b, at, [hallHalf, eastFace(hallHalf)], [-hallHalf, eastFace(-hallHalf)], "door");
}
// Barrel awnings and horizontal rails face into the pedestrian passage.
// Interpolate the actual inner edge of each podium, including its skew.
export function passageShops(b: Batch, at: Position) {
  for (const [i, ring] of localPlan.podiums.entries()) {
    const s = i === 0 ? -1 : 1;
    const a = i === 0 ? ring[2]! : ring.at(-1)!,
      d = i === 0 ? ring[1]! : ring[0]!;
    const p = (v: number, h: number, r: number) =>
      at(lerp(a[0]!, d[0]!, (v - a[1]!) / (d[1]! - a[1]!)) - s * r, h, v);
    const pane = (l: number, r: number, lo: number, hi: number, off: number, c: number) =>
      b.quad(p(l, lo, off), p(r, lo, off), p(r, hi, off), p(l, hi, off), c, tone(c, 0.74));
    for (let j = 0; j < 10; j++) {
      const v = -49 + 9.8 * j;
      b.surface = Glass;
      pane(v, v + 9.8, 0.14, 11.9, 0.38, j % 3 ? 0x4b5a66 : 0x7f4d40);
      b.surface = 0;
      for (const h of [1.2, 4.7, 7.6, 11.7]) pane(v, v + 9.8, h, h + 0.13, 0.46, 0x969c97);
      for (let k = 0; k < 6; k++) {
        const z = v + (9.8 * k) / 6;
        pane(z, z + 0.082, 0.14, 11.9, 0.46, 0x354146);
      }
      // Omit advertising artwork. Keep the frames and alternating glazed bays.
      pane(v, v + 9.8, 12, 23.9, 0.44, 0x262e38);
      pane(v + 0.26, v + 9.54, 12.48, 23.51, 0.5, j % 4 === 1 ? 0x799bab : 0x414351);
      for (const h of [24.3, 26.75, 29.15, 31.6, 33.28, 34.92, 36.56, 38.2, 39.84, 41.48, 43.12]) {
        pane(v, v + 9.8, h, h + 0.17, 0.44, 0x303639);
        b.quad(p(v, h, 0.21), p(v + 9.8, h, 0.21), p(v + 9.8, h, 0.61), p(v, h, 0.61), 0x474d4f);
      }
    }
    for (const z of [-24, 0, 24]) {
      const arch = (j: number, t: number) =>
        p(z - 5.3 * Math.cos((j * Math.PI) / 12), 5.95 + 1.84 * Math.sin((j * Math.PI) / 12), t);
      for (let j = 0; j < 12; j++) {
        b.quad(arch(j, 0.25), arch(j + 1, 0.25), arch(j + 1, 4.9), arch(j, 4.9), 0x344952);
        b.beam(arch(j, 4.9), arch(j + 1, 4.9), 0.19, 0.22, 0x849195);
      }
      for (const sign of [-1, 1]) {
        b.beam(p(z + sign * 5.26, 6, 0.37), p(z + sign * 5.26, 6, 4.91), 0.21, 0.21, 0x879596);
        b.beam(
          p(z + sign * 5.26, 6, 4.91),
          p(z + sign * 5.26, 11.74, 0.37),
          0.088,
          0.083,
          0xc3c1af,
        );
      }
    }
  }
}

export function quayBays(b: Batch, at: Position, a: Point, d: Point) {
  bays(b, at, a, d, "quay");
}

export function lakeBays(b: Batch, at: Position, ring: number[][]) {
  for (const [i, a] of ring.entries()) {
    const d = ring[(i + 1) % ring.length]!;
    if (a[1]! < -48 && d[1]! < -48) bays(b, at, a as Point, d as Point, "lake");
  }
}
