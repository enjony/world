import plaza from "../../../../data/survey/landmarks/plaza.json" with { type: "json" };
import { centreRoof } from "./gate-roof";
import { Glass, TowerGlass } from "../finishes";
import { atrium, screen } from "./gate-atrium";
import { hallHalf } from "./gate-axis";
import { clamp, lerp, type Vec } from "../geography";
import { tone, type Batch } from "../mesh";
import { canopy, deckEnd, localPlan, upperEast } from "./gate-plan";
import { addSolids, type Position } from "./sculta-parts";
import { gardens, gardenTop } from "./gate-gardens";
import { panel, silver } from "./east-kit";

export function course(
  b: Batch,
  at: Position,
  ring: number[][],
  lo: number,
  hi: number,
  offset: number,
  color: number,
  finish = 0,
) {
  const area = ring.reduce((s, p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return s + p[0]! * q[1]! - q[0]! * p[1]!;
  }, 0);
  const n = Math.sign(area);
  b.surface = finish;
  for (let i = 0; i < ring.length; i++) {
    const [u, v] = ring[i]!,
      [x, z] = ring[(i + 1) % ring.length]!;
    const d = Math.hypot(x! - u!, z! - v!);
    if (d < 0.01) continue;
    const dx = (offset * n * (z! - v!)) / d,
      dz = (offset * n * (u! - x!)) / d;
    const point = (end: number, y: number) => at(lerp(u!, x!, end) + dx, y, lerp(v!, z!, end) + dz);
    b.quad(
      point(0, lo),
      point(1, lo),
      point(1, hi),
      point(0, hi),
      color,
      tone(color, finish ? 0.78 : 0.89),
    );
  }
  b.surface = 0;
}

function curtain(b: Batch, at: Position, detail: boolean) {
  // Section through the western lip, and the narrower eastern fascia behind
  // the tower. Both follow the as-mapped canopy and meet at its wing tips.
  const n = detail ? 126 : 52;
  for (const front of [true, false]) {
    const width = front ? [-32.8, 35.1] : [-26, 26];
    const joints = front ? width : [-deckEnd, ...width, deckEnd];
    // Insert vertical joints at both ends of the entrance. Otherwise a
    // uniformly sampled curtain can leave a slit through a rounded corner.
    const samples = [
      ...Array.from({ length: n + 1 }, (_, i) => -186 + (382.1 * i) / n).filter((u) =>
        joints.every((x) => Math.abs(x - u) > 0.5),
      ),
      ...joints,
    ].sort((a, d) => a - d);
    const edge = (i: number, depth: number, down = 0): Vec => {
      const u = samples[i]!;
      const [x, y, v] = canopy(u, front ? 1 : 0);
      return at(x, y - down, v + (front ? 1 : -1) * depth);
    };
    for (let j = 0; j < samples.length - 1; j++) {
      const a = samples[j]!,
        d = samples[j + 1]!;
      const [, , v] = canopy(a, front ? 1 : 0),
        [, , w] = canopy(d, front ? 1 : 0);
      // Sample each end on the same curve as its neighbour. Using one
      // average depth per panel leaves a gap at every change of slope.
      const depthAt = (u: number) =>
        front ? 1.18 + 3.7 * clamp((Math.abs(u) - 58) / 30, 0, 1) : 1.59;
      const leftDepth = depthAt(a),
        rightDepth = depthAt(d);
      const c = front ? (Math.abs(a) > 74 ? 0x6bc8ca : 0xe0e2d4) : 0xa5b5b7;
      b.quad(
        edge(j, 0.06),
        edge(j + 1, 0.06),
        edge(j + 1, 0.06, rightDepth),
        edge(j, 0.06, leftDepth),
        c,
        tone(c, 0.7),
      );
      b.quad(
        edge(j, 0.06, leftDepth),
        edge(j + 1, 0.06, rightDepth),
        edge(j + 1, -1.4, rightDepth),
        edge(j, -1.4, leftDepth),
        0xb4bfb7,
      );
      const dist = Math.abs((a + d) * 0.5);
      const slats = front && dist < 75;
      const recessed = !front && dist <= deckEnd;
      // Let the bronze storefronts turn into the entrance. The roof projects
      // over both curved corners. Its soffit remains visible from the square.
      if (d <= width[0]! || a >= width[1]!) {
        const bottom = front ? 12.5 : 17.9;
        const q = (x: number, z: number, f: number, off: number) => {
          const h = canopy(x, front ? 1 : 0)[1] - depthAt(x);
          const depth =
            (front ? (slats ? 0.04 : 0.42) : recessed ? 6.15 : -0.29) + off * (front ? 1 : -1);
          return at(x, lerp(bottom, h, f), z + depth);
        };
        const left = (f: number, off = 0) => q(a, v, f, off);
        const right = (f: number, off = 0) => q(d, w, f, off);
        const color = slats ? 0x61565b : front ? 0x548592 : recessed ? 0x1e3037 : 0x486877;
        panel(b, left(0), right(0), right(1), left(1), color, detail ? 2 : 1, j, false);
        b.surface = 0;
        if (detail && slats) screen(b, at, [a, v], [d, w]);
        else if (detail && !recessed) {
          b.beam(left(0, 0.12), left(1, 0.12), 0.14, 0.15, 0x52646a);
          for (let k = 0; k < 6; k++) {
            const t = k / 6,
              end = t + 0.098 / 6;
            b.quad(left(t, 0.19), right(t, 0.19), right(end, 0.19), left(end, 0.19), 0x83979a);
          }
        }
      }
      if (detail) {
        for (const [h, k] of [
          [0.3, 0.3],
          [leftDepth * 0.48, rightDepth * 0.48],
          [leftDepth - 0.18, rightDepth - 0.18],
        ] as const)
          b.beam(edge(j, 0.16, h), edge(j + 1, 0.16, k), 0.18, 0.23, silver);
        b.beam(edge(j, 0.15), edge(j, 0.15, leftDepth), 0.11, 0.15, 0x496674);
      }
    }
  }
  atrium(b, at, detail);
  // Upper decks along both sides of the recessed foyer, and the branching
  // support trees beneath the free-form glass roof (Benoy section).
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const end = 70 - k * 3;
      const q = Array.from({ length: 11 }, (_, i) => {
        const u = s * lerp(hallHalf, end, i / 10);
        return [u, upperEast(u) + 7.5 + 5 * k];
      });
      q.push([s * end, 198 - k * 2.5], [s * hallHalf, 198 - k * 2.5]);
      const y = 18.5 + k * 4.8;
      course(b, at, q, y, y + 4.8, 0, 0x587581, Glass);
      course(b, at, q, y + 4.2, y + 4.9, 0.25, 0xb7bcb0);
      b.patch(
        q.map(([x, z]) => {
          const v = at(x!, 0, z!);
          return [v[0], v[2]];
        }),
        [],
        y + 4.8,
        0x889b8b,
      );
    }
    for (const u of [31, 58, 86, 122, 152]) {
      const pt = (t: number) => at(...canopy(u * s, t));
      const mid = pt(0.5);
      const foot: Vec = [mid[0], u < 65 ? 32.9 : 18.45, mid[2]];
      const fork: Vec = [mid[0], mid[1] - 10, mid[2]];
      b.beam(foot, fork, 1.25, 1.25, 0xb1bcb9);
      for (const target of [0.21, 0.76]) b.beam(fork, pt(target), 0.88, 0.8, 0xb5c1bc);
    }
  }
  for (const { levels } of gardens) {
    for (const [index, { edge, y }] of levels.entries()) {
      if (index) {
        course(b, at, edge, y - 0.69, y + 0.035, 0.22, 0xe2d6c1);
        if (detail)
          course(b, at, edge, levels[index - 1]!.y + 0.03, y - 0.69, 0.06, 0x405f6a, Glass);
      }
      // Put the paving above the corresponding Sculta solid, including
      // the lowest promenade. Keep the exposed terraces open to the sky.
      b.patch(
        edge.map(([u, v]) => {
          const p = at(u, 0, v);
          return [p[0], p[2]];
        }),
        [],
        y + 0.045,
        y === gardenTop ? 0x296466 : 0xc8c6b8,
      );
    }
  }
}

export function centre(b: Batch, at: Position, detail: boolean) {
  addSolids(
    b,
    at,
    plaza,
    (k) => k.startsWith("w") || k.startsWith("link") || k === "shoreArcade" || k === "shoreLantern",
  );
  centreRoof(b, at);
  for (const part of localPlan.volumes) {
    if (!part.outline || part.kind === "shore") continue;
    if (part.kind === "tower") {
      const { outline, levels, height } = part;
      for (let i = 1; i <= levels!; i++) {
        if (!detail && i % 5 && i !== levels) continue;
        const y = (height! * i) / levels!,
          trim = i === levels || i % 9 === 0;
        course(b, at, outline, y - (trim ? 1.12 : 0.31), y, 0.11, trim ? 0xb6cbce : 0x859fa7);
        if (detail)
          course(
            b,
            at,
            outline,
            y - 2.82,
            y - (trim ? 1.12 : 0.31),
            0.07,
            i % 3 === 0 ? 0x527885 : 0x5c828e,
            TowerGlass,
          );
      }
    } else if (part.kind === "gallery") course(b, at, part.outline, 9.4, 10, 0.08, 0xb9bda9);
    else for (const y of [6, 12, 18]) course(b, at, part.outline, y - 0.62, y, 0.11, 0xa6b6b2);
  }
  for (const g of localPlan.plaza.slice(0, 2)) {
    for (const h of [5.8, 11.8, 18.3]) course(b, at, g, h - 1, h, 0.12, 0xd4c8b3);
    if (detail) for (const h of [0.5, 6, 12]) course(b, at, g, h, h + 4.4, 0.06, 0x58707a, Glass);
  }
  curtain(b, at, detail);
}
