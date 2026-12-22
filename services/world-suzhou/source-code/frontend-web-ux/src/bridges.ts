import type { Work } from "./workshop";
import { bank, bridges, deck, type Bridge, type Vec, transform, sample, tea } from "./geography";
import { frame, tone } from "./mesh";
import { Rock, Wood, Tile } from "./finishes";
import { massBridge, rail } from "./terrain";

export function buildBridge(b: Work, q: Bridge) {
  massBridge(b, q);
  const { at } = frame(b, q.x, q.z, q.axis);
  const v = q.width / 2,
    l = q.length / 2;
  const p = (u: number, h: number, z: number) => at(u, deck(q, u) + h + 0.04, z);
  if (q.roof) {
    covered(b, q);
    return;
  }
  const intervals = Math.round((l * 2) / 1.6);
  b.surface = Rock;
  for (const side of [-1, 1]) {
    // Ring stones share endpoints with the barrel underneath the deck.
    const soffit = (u: number) => deck(q, u) - 0.38 - 1.22 * Math.abs(u / l) ** 6;
    for (let i = 0; i < 36; i++) {
      const s = l * (i / 18 - 1),
        t = l * ((i + 1) / 18 - 1);
      const stone = tone(rail, 0.66 + sample(q.id + i) * 0.37);
      const a = at(s, soffit(s), side * (v + 0.045)),
        c = at(t, soffit(t), side * (v + 0.045));
      const ring: [Vec, Vec, Vec, Vec] = [
        a,
        c,
        at(t, soffit(t) + 0.26, side * (v + 0.045)),
        at(s, soffit(s) + 0.26, side * (v + 0.045)),
      ];
      if (side < 0) ring.reverse();
      b.quad(...ring, stone);
      b.beam(p(s, -0.063, side * v), p(t, -0.063, side * v), 0.178, 0.161, 0xb3ad99);
    }
    const z = side * (v - 0.127);
    for (let i = 0; i <= intervals; i++) {
      const x = (i / intervals - 0.5) * (q.length - 0.6);
      const [px, y, pz] = p(x, 0, z);
      b.box(px, y + 0.351, pz, 0.185, 0.7, 0.185, 0xa9a391, q.axis);
      b.part("pier", [px, y, pz], q.axis, 0xc5bca6, 0.94);
      if (i === intervals) break;
      const next = ((i + 1) / intervals - 0.5) * (q.length - 0.6);
      for (const h of [0.16, 0.684]) {
        b.beam(p(x, h, z), p(next, h, z), 0.136, 0.121, 0xb1aa98);
      }
      const a = x + 0.111,
        c = next - 0.111,
        tone1 = tone(0xa6a292, 0.87 + sample(i + 17) * 0.2);
      b.beam(p(a, 0.419, z), p(c, 0.419, z), 0.11, 0.421, tone1);
      for (const k of [-1, 1])
        for (const h of [0.289, 0.549])
          b.beam(
            p(a + 0.113, h, z + k * 0.057),
            p(c - 0.113, h, z + k * 0.057),
            0.036,
            0.032,
            0xc8bfa9,
          );
    }
    const [x, , z2] = p(side * (l - 0.16), 0, 0);
    b.box(x, -0.688, z2, 0.54, 1.34, q.width + 0.1, 0x787564, q.axis);
  }
  const r = Math.floor(q.length / 0.47);
  for (let i = 1; i < r; i++) {
    const u = (i / r - 0.5) * q.length;
    b.beam(p(u, 0.003, -v + 0.188), p(u, 0.003, v - 0.188), 0.028, 0.009, 0x777366);
  }
  for (const s of [-1, 1])
    b.plaque(
      q.name,
      p(0, -0.18, s * (v + 0.113)),
      q.axis + (s > 0 ? 0 : Math.PI),
      1.18,
      0.31,
      false,
    );
}

function covered(b: Work, q: Bridge) {
  const { at } = frame(b, q.x, q.z, q.axis);
  const v = q.width / 2 - 0.092,
    half = q.length / 2;
  const p = (u: number, h: number, z: number) => at(u, deck(q, u) + h + 0.04, z);
  for (const side of [-1, 1]) {
    const z = side * v;
    b.surface = Wood;
    for (let j = 0; j <= 4; j++) {
      const x = (half - 0.16) * (j / 2 - 1);
      const [px, py, pz] = p(x, 0, z);
      b.pole(px, py, pz, 0.1, 2.76, 0x6e3024, 12);
      b.part("foot", [px, py, pz], q.axis, 0x9b9687, 0.7);
      b.part(
        "bracket",
        p(x, 2.479, z + 0.103 * side),
        q.axis + (side * Math.PI) / 2,
        0x41251e,
        0.74,
      );
      if (j !== 4) {
        const end = (half - 0.16) * ((j + 1) / 2 - 1);
        for (const h of [0.165, 0.695, 2.48, 2.63])
          b.beam(
            p(x, h, z),
            p(end, h, z),
            0.122,
            h < 1 ? 0.086 : 0.16,
            h < 1 ? 0x923725 : 0x4a2b20,
          );
        for (let k = 0; k < 10; k++) {
          const u = x + ((0.5 + k) * (end - x)) / 10;
          b.beam(p(u, 0.18, z), p(u, 0.69, z), 0.045, 0.044, 0x8d3021);
          const a = (end - x) / 20;
          for (const d of [-1, 1])
            b.beam(p(u, 0.43 + d * 0.164, z), p(u + a * d, 0.43, z), 0.032, 0.031, 0x80261b);
        }
      }
      if (side === 1) b.beam(p(x, 2.51, -v - 0.25), p(x, 2.51, v + 0.25), 0.142, 0.17, 0x5f3623);
    }
    const hv = v + 0.62;
    const row = (u: number, r: number, dy = 0) =>
      p(u * side, 2.63 + 0.72 * r * r + 0.21 * (Math.abs(u) / half) ** 6 + dy, side * (1 - r) * hv);
    b.surface = Tile;
    const n = 54;
    for (let k = 0; k < n; k++) {
      const a = half * ((2 * k) / n - 1),
        c = half * ((2 * (k + 1)) / n - 1);
      for (let j = 0; j < 4; j++) {
        const u = j / 4,
          t = (j + 1) / 4;
        b.quad(row(a, u), row(c, u), row(c, t), row(a, t), 0x333435);
        b.quad(
          row(a, t, -0.106),
          row(c, t, -0.106),
          row(c, u, -0.106),
          row(a, u, -0.106),
          0x452e22,
        );
        b.beam(row(a, u, 0.027), row(a, t, 0.027), 0.086, 0.069, 0x444a49);
      }
      b.beam(row(a, 0, -0.021), row(c, 0, -0.021), 0.09, 0.174, 0x252b2d);
      if (side === 1) b.beam(row(a, 1, 0.071), row(c, 1, 0.071), 0.19, 0.166, 0x373839);
    }
  }
  for (const s of [-1, 1]) {
    b.plaque("小飞虹", p(s * (half - 0.145), 2.388, 0), q.axis - (s * Math.PI) / 2, 1.076, 0.392);
    b.plaque("小飞虹", p(s * (half - 0.344), 2.388, 0), q.axis + (s * Math.PI) / 2, 1.076, 0.392);
  }
}

export function curb(b: Work, start: number, end: number) {
  b.surface = Rock;
  for (let i = start; i < end; i += 2) {
    const a = bank(i),
      c = bank(i + 2);
    for (const side of ["west", "east"] as const) {
      const v = side === "east" ? 1 : -1;
      const t = (s: number, y: number, off = 0): Vec => [
        a[side] + (c[side] - a[side]) * s + (off + 0.126) * v,
        y,
        i + s * 2,
      ];
      b.beam(t(0, -0.021), t(1, -0.021), 0.42, 0.196, tone(0xaaa794, 0.74 + sample(i) * 0.42));
      b.beam(t(0, -0.275, -0.08), t(1, -0.275, -0.08), 0.219, 0.081, 0x746f62);
      if (
        bridges.some((q) => Math.abs(q.z - i - 1) < 3.46) ||
        side === "west" ||
        Math.abs(i + 1 - tea.z) < 8.3
      )
        continue;
      for (const j of [0.016, 0.984]) {
        const [x, , z] = t(j, 0);
        b.box(x, 0.311, z, 0.164, 0.59, 0.178, 0xada58f);
        b.box(x, 0.624, z, 0.19, 0.085, 0.195, 0xc0b9a2);
      }
      b.beam(t(0, 0.537), t(1, 0.537), 0.167, 0.134, 0xb9b4a1);
      b.beam(t(0, 0.17), t(1, 0.17), 0.151, 0.091, 0x928d7b);
    }
  }
}

export function pierPoint(b: Bridge, dir: number, extra = 0.9) {
  return transform(b.x, b.z, b.axis, dir * (b.length / 2 + extra), 0);
}
