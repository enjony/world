import { type Point, type Vec, lerp, transform } from "./geography";
import { frame } from "./mesh";
import { gateLength, moonY, type Building } from "./park-plan";
import { Lime, Flags, Wood, Tile } from "./finishes";
import { flyingRoof } from "./garden-roofs";
import type { Work } from "./workshop";

const wood = 0x542d21,
  carving = 0x743d2c,
  grey = 0x968c78;
export function building(b: Work, plan: Building, fine: boolean) {
  const { h, height: H, pillars, base, gate, ting, radius, walls, major, screens } = plan;
  if (gate) {
    door(b, plan);
    return;
  }
  const { at, box } = frame(b, h.x, h.z, h.angle);
  b.surface = Flags;
  if (!ting) {
    box(0, (base - 0.645) / 2, 0, h.width + 0.27, base + 0.645, h.depth + 0.27, 0xaba18c);
  } else {
    for (let tier = 0; tier < 3; tier++) {
      const r = radius + [0.77, 0.48, 0.18][tier]!;
      const y = (base / 3) * (tier + 1);
      const step = (i: number, lo = 0): Vec =>
        at(
          r * Math.cos((2 * Math.PI * i) / walls),
          y + lo,
          r * Math.sin((2 * Math.PI * i) / walls),
        );
      for (let i = 0; i < walls; i++) {
        b.tri(at(0, y, 0), step(i + 1), step(i), 0xb8ae97);
        const dy = tier ? -0.132 : -0.804;
        b.quad(step(i + 1, dy), step(i, dy), step(i), step(i + 1), 0x928b7a);
        if (fine) b.beam(step(i, -0.035), step(i + 1, -0.035), 0.031, 0.042, 0xd0c9b6);
      }
    }
  }
  const seats = flyingRoof(b, plan, fine);
  b.surface = Wood;
  for (const [i, [x, z]] of pillars.entries()) {
    const r = ting ? 0.088 : major ? 0.152 : 0.109;
    b.pole(x, base, z, r, seats[i]! - base + 0.004, wood, fine ? 12 : 8, r * 0.92);
    b.part("foot", [x, base, z], h.angle, grey, r / 0.156);
    const a = Math.atan2(z - h.z, x - h.x);
    b.part(
      "bracket",
      [x + 0.174 * Math.cos(a), H - 0.309, z + 0.174 * Math.sin(a)],
      a,
      carving,
      0.976,
    );
    b.box(x, H - 0.247, z, r * 3, 0.124, r * 3, carving, h.angle);
  }
  function span(a: Point, d: Point, level: number, w: number, depth: number, tint: number) {
    b.beam([a[0], level, a[1]], [d[0], level, d[1]], depth, w, tint);
  }
  function lattice(a: Point, d: Point, lo: number, hi: number, count: number) {
    const pt = (s: number, y: number): Vec => [lerp(a[0], d[0], s), y, lerp(a[1], d[1], s)];
    span(a, d, lo, 0.079, 0.087, wood);
    span(a, d, hi, 0.084, 0.102, wood);
    if (!fine) return;
    for (let i = 0; i < count; i++) {
      const s = i / count,
        t = (i + 1) / count,
        m = (s + t) * 0.5,
        y = (lo + hi) * 0.5;
      b.beam(pt(s, lo), pt(s, hi), 0.035, 0.038, wood);
      for (const k of [s, t])
        for (const h of [lo, hi]) b.beam(pt(k, y), pt(m, h), 0.027, 0.034, carving);
    }
  }
  if (ting) {
    for (let i = 0; i < walls; i++) {
      const a = pillars[i]!,
        d = pillars[(i + 1) % walls]!;
      span(a, d, H - 0.123, 0.215, 0.236, wood);
      lattice(a, d, H - 0.588, H - 0.266, 5);
    }
  } else {
    for (const k of [-1, 1]) {
      const long = h.width * 0.5 - 0.22,
        deep = h.depth * 0.5 - 0.3;
      const a = transform(h.x, h.z, h.angle, -long, k * deep),
        d = transform(h.x, h.z, h.angle, long, k * deep);
      span(a, d, H - 0.164, 0.255, 0.277, wood);
      lattice(a, d, H - 0.66, H - 0.282, Math.ceil(h.width / 0.38));
      box(k * long, H - 0.208, 0, 0.219, 0.265, h.depth - 0.292, wood);
      if (h.width > 7) {
        b.plaque(
          h.name!,
          at(0, H - 0.808, k * (deep + 0.155)),
          h.angle + (k < 0 ? Math.PI : 0),
          2.264,
          0.626,
        );
        for (const dir of [-1, 1]) {
          const x = dir * long * 0.611;
          const hook = at(x, H - 0.47, k * (deep + 0.212));
          b.beam(at(x, H - 0.21, k * deep), hook, 0.061, 0.065, carving);
          b.lantern(hook, 0.831);
        }
      }
      if (major && k === 1)
        for (let j = -2; j <= 2; j++) {
          const u = (j * long) / 2;
          box(u, H - 0.083, 0, 0.188, 0.188, h.depth + 0.439, 0x37231b);
        }
    }
  }
  for (const [a, d] of screens) {
    b.surface = Lime;
    span(a, d, base + 0.276, 0.552, 0.152, 0xe7ddc8);
    b.surface = Wood;
    span(a, d, base + 0.58, 0.088, 0.218, wood);
    if (ting) lattice(a, d, base + 0.647, base + 0.931, 4);
    else {
      const r = Math.max(3, Math.round(Math.hypot(a[0] - d[0], a[1] - d[1]) / 0.231));
      lattice(a, d, base + 0.668, base + 0.986, r);
      for (let k = 0; k <= r; k++) {
        const x = lerp(a[0], d[0], k / r),
          z = lerp(a[1], d[1], k / r);
        b.beam([x, base + 0.998, z], [x, H - 0.184, z], 0.042, 0.055, wood);
      }
      for (const y of [base + 1.229, H - 0.81, H - 0.548]) span(a, d, y, 0.057, 0.084, wood);
    }
  }
}

// A real opening through the body of the wall. The Sculta jamb is
// centred on the same circular profile and is recessed below grade.
function door(b: Work, { h }: Building) {
  const { at, box } = frame(b, h.x, h.z, h.angle);
  const r = 1.461,
    top = 2.996;
  b.surface = Lime;
  for (const k of [-1, 1]) {
    box(k * (gateLength + r) * 0.5, top / 2, 0, gateLength - r, top, 0.312, 0xf2eedf);
    box(k * (gateLength + r) * 0.5, 0.17, 0, gateLength - r, 0.34, 0.328, grey);
  }
  const atAngle = (t: number, v: number): Vec => at(r * Math.cos(t), moonY + r * Math.sin(t), v);
  for (let j = 0; j < 48; j++) {
    const a = (Math.PI * 2 * j) / 48,
      d = (Math.PI * 2 * (j + 1)) / 48;
    const y = j < 24 ? top : 0;
    for (const v of [-0.156, 0.156]) {
      const s = atAngle(a, v),
        t = atAngle(d, v);
      b.quad(s, t, [t[0], y, t[2]], [s[0], y, s[2]], 0xf2eedf);
    }
    b.quad(atAngle(a, -0.156), atAngle(d, -0.156), atAngle(d, 0.156), atAngle(a, 0.156), 0xb3b09e);
  }
  b.surface = Tile;
  b.part("moon", at(0, moonY, 0), h.angle, 0x646762);
  box(0, top + 0.082, 0, gateLength * 2 + 0.168, 0.166, 0.58, 0x343835);
  for (let i = -20; i <= 20; i++) box(i * 0.204, top + 0.169, 0, 0.079, 0.054, 0.629, 0x4c514d);
  for (const s of [-1, 1])
    b.plaque(h.name!, at(0, 2.814, 0.269 * s), h.angle + (s > 0 ? 0 : Math.PI), 1.4, 0.309, false);
}
