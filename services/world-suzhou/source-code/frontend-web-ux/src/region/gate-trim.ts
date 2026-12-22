// Loaded in one request with the nearby Sculta details. The white preview
// and distant views need none of the shopfronts, lamps, signs or glazing bars.
import trim from "../../../../data/survey/landmarks/gate-trim.json" with { type: "json" };
import { frame, tone, type Batch } from "../mesh";
import { Display, Glass } from "../finishes";
import { lerp, sample, type Vec } from "../geography";
import {
  bank,
  canopy,
  canopyX,
  canopyT,
  gate,
  localPlan,
  onSite,
  terrace,
  barrel,
  bronzeAt,
  setback,
  widthAt,
} from "./gate-plan";
import { lights, planting, tubs } from "./gate-courts";
import { shoreline } from "./gate-shore-details";
import { podiumDetails } from "./gate-podium-details";
import { gardenDetails } from "./gate-garden-details";
import { terraces } from "./gate-terraces";
import { lakeBays, passageShops, shopfronts } from "./gate-retail";
import type { Position } from "./sculta-parts";
export default trim;
export function decorate(b: Batch) {
  const { at } = frame(b, gate.x, gate.z, gate.angle);
  bronzeCurtain(b, at);
  glazingBars(b, at);
  gardenDetails(b, at);
  shoreline(b, at);
  podiumDetails(b, at);
  shopfronts(b, at, localPlan.plaza);
  passageShops(b, at);
  sign(b, at, true);
  sign(b, at, false);
  stairs(b, at);
  soffit(b, at);
  terraces(b, at);
  for (const ring of localPlan.podiums) lakeBays(b, at, ring);
  furniture(b, at);
}

// The arch seen from the plaza has warmer glazing between the projecting
// horizontal fins. Keep the two returns and the underside in deep shade.
function bronzeCurtain(b: Batch, at: Position) {
  const heights = [
    ...new Set(
      [...localPlan.opening, ...localPlan.seam].map((q) => q[0]!).filter((h) => h <= barrel),
    ),
  ].sort((a, b) => a - b);
  b.surface = Glass;
  for (const face of [-1, 1])
    for (const side of [-1, 1]) {
      for (let j = 1; j < heights.length; j++) {
        const low = heights[j - 1]!,
          high = heights[j]!;
        const n = Math.ceil(
          Math.max(bronzeAt(high) - widthAt(high), bronzeAt(low) - widthAt(low)) / 1.85,
        );
        const point = (y: number, i: number) =>
          at(side * lerp(widthAt(y), bronzeAt(y), i / n), y, setback + face * 20.987);
        for (let i = 0; i < n; i++) {
          const sky = high > 220 ? 0xcabab0 : 0xbbaea3;
          const color = tone(sky, 0.87 + 0.19 * sample(i * 317 + j * 997));
          b.quad(
            point(low, i),
            point(low, i + 1),
            point(high, i + 1),
            point(high, i),
            color,
            tone(color, 0.85),
          );
        }
      }
    }
  b.surface = 0;
}

// The roof skin is the audited Sculta sheet. Use the same sections for the
// seams and scattered pale frit in the darker central field, visible in DJI 0347.
function glazingBars(b: Batch, at: Position) {
  const rows = canopyX.map((u) => canopyT.map((t) => canopy(u, t)));
  const mix = (a: Vec, c: Vec, t: number): Vec => [
    lerp(a[0], c[0], t),
    lerp(a[1], c[1], t),
    lerp(a[2], c[2], t),
  ];
  for (let i = 1; i < rows.length; i++)
    for (let j = 1; j < canopyT.length; j++) {
      const a = rows[i - 1]![j - 1]!,
        c = rows[i]![j - 1]!,
        d = rows[i]![j]!,
        e = rows[i - 1]![j]!;
      const point = (s: number, t: number) => {
        // Sculta's sheet splits each cell on the a–d diagonal.
        const base = s > t ? mix(a, c, s - t) : mix(a, e, t - s);
        const across = Math.min(s, t);
        const u = base[0] + (d[0] - a[0]) * across;
        const y = base[1] + (d[1] - a[1]) * across;
        const v = base[2] + (d[2] - a[2]) * across;
        return at(u, y + 0.245, v + (j >= 8 ? 0.12 : 0));
      };
      const pale = Math.abs(a[0]) > 36;
      const seam = pale ? (j > 6 ? 0x4f777a : 0x98a5a2) : 0x859193;
      b.quad(point(0, 0), point(0.023, 0), point(0.023, 1), point(0, 1), seam);
      b.quad(point(0, 0), point(1, 0), point(1, 0.018), point(0, 0.018), seam);
      if (j > 5 && Math.abs(a[0]) < 179) {
        for (let k = 1; k < 4; k++) {
          const s = k / 4;
          b.quad(point(s, 0), point(s + 0.011, 0), point(s + 0.011, 1), point(s, 1), seam);
        }
        for (const t of [0.33, 0.67])
          b.quad(point(0, t), point(1, t), point(1, t + 0.019), point(0, t + 0.019), seam);
      }
      // The warm flecks on the glass are individual panels (sbp).
      const u = Math.abs((a[0] + c[0]) / 2);
      if (u > 74 && u < 166 && j <= 4) {
        const period = Math.floor((u - 74) / 8);
        const k = (4 - j) * 0.95 - period * 0.22;
        const palette = [0xb05c43, 0xdf814c, 0xf7b15f, 0xe3cb99];
        if (k > -0.8 && k < 2.2 && sample(i * 13 + j) > 0.19) {
          const start = (i % 2) * 0.38 + 0.08;
          b.quad(
            point(start, 0.06),
            point(start + 0.32, 0.06),
            point(start + 0.32, 0.92),
            point(start, 0.92),
            palette[(i + j) % 4]!,
          );
        }
      }
      if (pale || Math.abs(c[0]) > 36 || j >= 9) continue;
      for (let l = 0; l < 2; l++)
        for (let k = 0; k < 3; k++) {
          const seed = i * 80 + j * 6 + l * 3 + k;
          if (sample(seed) < 0.56) continue;
          const u = 0.08 + 0.5 * l,
            v = 0.07 + k / 3;
          b.quad(
            point(u, v),
            point(u + 0.31, v),
            point(u + 0.31, v + 0.2),
            point(u, v + 0.2),
            sample(seed + 564) < 0.55 ? 0xe5dcc1 : 0xa0b3b5,
          );
        }
    }
}

function stairs(b: Batch, at: Position) {
  const { top, foot, left, right } = bank;
  const step = (right - left) / 3;
  const p = (i: number, t: number, h: number) =>
    at(left + i * step, lerp(0.16, terrace, t) + h, lerp(foot, top, t));
  for (let i = 0; i <= 3; i++) {
    b.surface = Glass;
    b.quad(p(i, 0, 0), p(i, 1, 0), p(i, 1, 1.15), p(i, 0, 1.15), 0x98b4b7);
    b.surface = 0;
    b.beam(p(i, 0, 1.13), p(i, 1, 1.13), 0.23, 0.15, 0x282d2f);
    b.beam(p(i, 0, 0.19), p(i, 1, 0.19), 0.32, 0.34, 0xc7c6bc);
    if (i === 3) break;
    b.quad(
      p(i + 0.08, 0, 0.056),
      p(i + 0.92, 0, 0.056),
      p(i + 0.92, 1, 0.056),
      p(i + 0.08, 1, 0.056),
      0x293032,
    );
    for (let j = 0; j < 60; j++) {
      const t = j / 60;
      b.quad(
        p(i + 0.08, t, 0.07),
        p(i + 0.92, t, 0.07),
        p(i + 0.92, t + 0.002, 0.07),
        p(i + 0.08, t + 0.002, 0.07),
        0x89918d,
      );
    }
  }
}

// A single double-curved shell. Use the same metre profile as the Sculta
// roof. The central area has translucent fritted lights and a visible grid
// below, supported by two branching steel trees on the upper terrace.
function soffit(b: Batch, at: Position) {
  const p = (i: number, j: number, h = 0): Vec => {
    const [u, y, v] = canopy(2 * i, (j + 36) / 56);
    return at(u, y - 0.69 + h, v);
  };
  b.surface = Display;
  for (let i = -12; i < 12; i++) {
    for (let j = -36; j < 20; j++) {
      const n = sample(i * 89 + j + 1200);
      const c = n < 0.105 ? 0x77888a : n < 0.41 ? 0xbfc6c0 : n < 0.93 ? 0xdddfcf : 0xffefc4;
      b.quad(
        p(i + 0.047, j + 0.036),
        p(i + 0.955, j + 0.036),
        p(i + 0.955, j + 0.954),
        p(i + 0.047, j + 0.954),
        c,
        tone(c, 0.91),
      );
    }
  }
  b.surface = 0;
  for (let i = -12; i <= 12; i += 4)
    for (let j = -36; j < 20; j += 2)
      b.beam(p(i, j, -0.045), p(i, j + 2, -0.045), 0.16, 0.22, 0x65716f);
  for (const s of [-1, 1]) {
    const root = at(14.85 * s, terrace, 179.8);
    const edge = (level: number, side: number) =>
      at(
        s * (14.85 - side * (0.67 + 0.045 * level * level)),
        terrace + level * 3.1,
        179.8 + side * 0.86,
      );
    for (let i = 0; i < 7; i++) {
      for (const side of [-1, 1]) {
        b.beam(edge(i, side), edge(i + 1, side), 0.33, 0.39, 0x56646a);
        b.beam(edge(i, side), edge(i + 1, -side), 0.16, 0.19, 0x445355);
      }
    }
    for (const [x, z] of [
      [5, 11],
      [8, 17],
      [10, 7],
      [11, 18],
      [5, 4],
    ] as const) {
      const end = p(x * s, z);
      const foot = edge(7, x < 9 ? 1 : -1);
      b.beam(foot, end, 0.31, 0.37, 0x5e6b71);
      const fork: Vec = [
        lerp(foot[0], end[0], 0.65),
        lerp(foot[1], end[1], 0.65),
        lerp(foot[2], end[2], 0.65),
      ];
      b.beam(fork, p((x + 1) * s, z + 2), 0.21, 0.23, 0x707e80);
      b.beam(fork, p((x - 2) * s, z - 2), 0.21, 0.23, 0x707e80);
    }
    b.beam(root, edge(2, 1), 0.57, 0.54, 0x677572);
  }
}

// Raised wayfinding letters 苏州中心. Draw both signs in local metres so
// the inscription survives the offline mesh export. No font or image atlas.
function sign(b: Batch, at: Position, west: boolean) {
  const glyphs = [
    [
      [0, 2, 10, 2],
      [3, 0, 3, 3.3],
      [7, 0, 7, 3.3],
      [1.4, 5, 7.2, 5, 6.7, 9.6, 4.9, 9.3],
      [4.2, 3.7, 3.8, 6.8, 2.8, 8.7, 0.9, 10],
      [1.4, 6, 0.05, 8.4],
      [8.1, 6.2, 9.9, 8.65],
    ],
    [
      [2.7, 0.45, 2.7, 6, 2.2, 8, 1.15, 9.9],
      [5.9, 0.6, 5.9, 9.55],
      [9.5, 0.18, 9.5, 10],
      [1.05, 3.4, 0.22, 6.6],
      [3.87, 3.3, 4.68, 6.42],
      [7.02, 3.3, 8.02, 6.5],
    ],
    [
      [0.73, 7.47, 0.73, 2.5, 9.35, 2.5, 9.35, 7.47],
      [0.73, 6.53, 9.35, 6.53],
      [5, 0, 5, 10],
    ],
    [
      [1.44, 4.56, 0.25, 8.6],
      [3.38, 3.32, 3.38, 8.5, 4.14, 9.3, 7.12, 9.3, 7.72, 8.76, 8.04, 7.05],
      [4.2, 0.51, 6.73, 3.42],
      [8.1, 3.96, 9.87, 7.13],
    ],
  ];
  const s = west ? 1 : -1;
  const p = (x: number, y: number, d: number) =>
    at(s * x, terrace + 0.86 - y, (west ? bank.top : 92.2) + s * d);
  b.quad(
    p(-4.65, -0.23, 0.31),
    p(4.65, -0.23, 0.31),
    p(4.65, 1.99, 0.31),
    p(-4.65, 1.99, 0.31),
    0x374445,
  );
  b.surface = Display;
  for (const [i, glyph] of glyphs.entries()) {
    for (const stroke of glyph) {
      const atIndex = (j: number) =>
        p(2.21 * i - 4.2 + stroke[j]! * 0.175, stroke[j + 1]! * 0.175, 0.452);
      for (let k = 2; k < stroke.length; k += 2)
        b.beam(atIndex(k - 2), atIndex(k), 0.154, 0.159, 0xfff3d9);
    }
  }
  b.surface = 0;
}
function furniture(b: Batch, at: Position) {
  const { box } = frame(b, gate.x, gate.z, gate.angle);
  for (const [u, v] of planting) {
    box(u, 0.158, v, 2.38, 0.316, 2.38, 0x98958a);
    box(u, 0.316, v, 2.42, 0.13, 2.42, 0xd4c8af);
    box(u, 0.389, v, 1.97, 0.038, 1.97, 0x686a46);
  }
  // Low planters visible between the two podiums. Leave the centre open.
  for (const [u, v] of tubs) {
    box(u, 0.45, v, 1.58, 0.82, 1.58, 0x985945);
    box(u, 0.868, v, 1.69, 0.15, 1.69, 0xb97b5d);
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4,
        r = j === 0 ? 0 : 0.48;
      const [x, z] = onSite(u + r * Math.cos(a), v + r * Math.sin(a));
      b.pole(x, 0.91, z, 0.35, j === 0 ? 0.88 : 0.58, j % 2 ? 0x425628 : 0x60793b, 7, 0.51);
      b.pole(x, j === 0 ? 1.79 : 1.49, z, 0.51, 0.26, 0x70884c, 7, 0.22);
    }
  }
  for (const [u, v] of lights) {
    const [x, z] = onSite(u, v);
    const tall = v > 100 ? 5.68 : 7.2;
    b.pole(x, 0, z, 0.19, 0.83, 0x53605b, 6, 0.158);
    b.pole(x, 0.81, z, 0.103, tall - 0.81, 0x3b494b, 7, 0.088);
    for (const s of [-1, 1]) {
      const point = (y: number, w: number): Vec => at(u + s * w, y, v);
      b.beam(point(tall - 1.38, 0.05), point(tall - 0.46, 0.42), 0.089, 0.088, 0x505859);
      b.beam(point(tall - 0.53, 0.401), point(tall + 0.37, 0.559), 0.165, 0.184, 0xfdf0c3);
    }
  }
}
