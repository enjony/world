import { frame, tone } from "./mesh";
import type { Work } from "./workshop";
import { Lime, Tile, Wood } from "./finishes";
import { sample, type Lot, type Vec } from "./geography";
import { tile } from "./terrain";

// Long two-sided roof, with a curved sweep from the bargeboard up
// to the ridge. Panels, fascia, pan tiles and inside ceiling share it.
export function gable(
  work: Work,
  lot: Lot,
  detail: boolean,
  style: "shop" | "hall" | "awning" = "shop",
) {
  const { x, z, width: w, depth: d, height: h, angle, id } = lot;
  const { at, box } = frame(work, x, z, angle);
  const hall = style === "hall",
    awning = style === "awning";
  const lip = hall ? 1.07 : awning ? 0.08 : 0.61;
  const width = w / 2 + (hall ? 0.98 : awning ? 0.07 : 0.13),
    depth = d / 2 + lip;
  const rise = awning
    ? 0.38
    : hall
      ? Math.min(3.2, depth * 0.68)
      : Math.min(2.38, depth * (0.402 + sample(id) * 0.095));
  const up = awning ? 0.04 : hall ? 0.76 : 0.08 + sample(id + 9) * 0.16;
  const n = detail ? 6 : 3,
    slices = detail ? 10 : 4;
  const color = tone(tile, 0.75 + 0.55 * sample(id + 38));
  const lift = (u: number, t: number) =>
    h + rise * (0.14 * t + 0.86 * t ** 1.64) + up * (Math.abs(u) / width) ** 5 * (1 - 0.8 * t);
  for (const side of [-1, 1]) {
    const p = (u: number, t: number, y = 0): Vec =>
      at(u * side, lift(u, t) + y, side * depth * (1 - t));
    work.surface = Tile;
    for (let i = 0; i < slices; i++) {
      const a = width * ((2 * i) / slices - 1),
        b = width * ((2 * (i + 1)) / slices - 1);
      for (let j = 0; j < n; j++) {
        const s = j / n,
          t = (j + 1) / n;
        work.quad(p(a, s), p(b, s), p(b, t), p(a, t), color);
        work.quad(p(a, t, -0.135), p(b, t, -0.135), p(b, s, -0.135), p(a, s, -0.135), 0x412d23);
        if (i === 0) {
          work.quad(p(a, s, -0.135), p(a, s), p(a, t), p(a, t, -0.135), color);
        } else if (i === slices - 1) {
          work.quad(p(b, t, -0.135), p(b, t), p(b, s), p(b, s, -0.135), color);
        }
      }
      work.quad(p(a, 0, -0.135), p(b, 0, -0.135), p(b, 0), p(a, 0), color);
      if (detail) work.beam(p(a, 0, -0.13), p(b, 0, -0.13), 0.13, 0.095, 0x2d2825);
    }
    // Half-round rows, the crown and shaded lip are separate surfaces.
    if (detail) {
      const bays = Math.ceil((width * 2) / (hall ? 0.194 : 0.217));
      for (let k = 0; k <= bays; k++) {
        const u = (k / bays - 0.5) * (width * 2 - 0.076);
        const glaze = tone(color, 0.98 + 0.48 * sample(id + 5 * k));
        for (let j = 0; j < n; j++) {
          const s = j / n,
            t = (j + 1) / n;
          work.quad(
            p(u - 0.046, s, 0.012),
            p(u, s, 0.067),
            p(u, t, 0.067),
            p(u - 0.046, t, 0.012),
            glaze,
          );
          work.quad(
            p(u, s, 0.067),
            p(u + 0.046, s, 0.012),
            p(u + 0.046, t, 0.012),
            p(u, t, 0.067),
            tone(glaze, 0.68),
          );
        }
        work.tri(p(u - 0.046, 0, 0.012), p(u + 0.046, 0, 0.012), p(u, 0, 0.067), 0x273039);
        if (k % 2 === 0) work.beam(p(u, 0, -0.12), p(u, 0.29, -0.12), 0.088, 0.122, 0x543625);
      }
    }
    if (!hall && !awning) {
      // The gable follows the roof profile instead of filling the loft
      // with a triangle that would poke through the curved tiles.
      for (const end of [-1, 1]) {
        const edge = side * end * w * 0.5;
        for (let j = 0; j < n; j++) {
          const s = 1 - (d / 2 / depth) * (1 - j / n),
            t = 1 - (d / 2 / depth) * (1 - (j + 1) / n);
          const base = (u: number) => p(edge, u, h - 0.07 - lift(edge, u));
          const points: [Vec, Vec, Vec, Vec] = [
            base(s),
            base(t),
            p(edge, t, -0.035),
            p(edge, s, -0.035),
          ];
          if (end < 0) points.reverse();
          work.surface = Lime;
          work.quad(...points, 0xe2dfcf);
          work.surface = Tile;
          work.beam(p(edge, s, 0.065), p(edge, t, 0.065), 0.188, 0.185, 0x414344);
        }
      }
    }
  }
  work.surface = Tile;
  box(0, h + rise + 0.086, 0, 2 * width + 0.11, 0.263, 0.24, color);
  box(0, h + rise + 0.222, 0, 2 * width + 0.205, 0.054, 0.283, 0x494b4c);
  if (detail && !awning)
    for (const end of [-1, 1]) {
      work.part(
        "chi",
        at(end * (width - 0.21), h + rise + 0.196, 0),
        angle + (end < 0 ? Math.PI : 0),
        0x3b4144,
        hall ? 1.33 : 0.9,
      );
    }
  work.surface = Wood;
  box(0, h - 0.265, 0, w - (hall ? 0.03 : 0.3), 0.24, d - (hall ? 0.12 : 0.36), 0x56392a);
}

// A single shallow front shed over the lower storey of a waterside shop.
export function canopy(work: Work, lot: Lot, top: number, projection: number, detail: boolean) {
  const { at } = frame(work, lot.x, lot.z, lot.angle);
  const w = lot.width / 2 + 0.035,
    f = lot.depth / 2;
  const p = (u: number, t: number, h = 0) =>
    at(u, top + 0.39 * t * t + h, f + projection * (1 - t));
  work.surface = Tile;
  for (let i = 0; i < 3; i++) {
    const a = i / 3,
      b = (i + 1) / 3;
    work.quad(p(-w, a), p(w, a), p(w, b), p(-w, b), 0x323a3e);
    work.quad(p(-w, b, -0.104), p(w, b, -0.104), p(w, a, -0.104), p(-w, a, -0.104), 0x482d23);
    for (const k of [-w, w]) work.beam(p(k, a), p(k, b), 0.107, 0.153, 0x303333);
  }
  work.beam(p(-w, 0, -0.05), p(w, 0, -0.05), 0.112, 0.145, 0x302a24);
  if (!detail) return;
  const count = Math.round((w * 2) / 0.206);
  for (let i = 0; i <= count; i++) {
    const x = (w - 0.04) * ((i / count) * 2 - 1);
    work.beam(p(x, 0, 0.032), p(x, 0.5, 0.03), 0.073, 0.062, 0x525658);
    work.beam(p(x, 0.5, 0.032), p(x, 1, 0.03), 0.073, 0.062, 0x4b5356);
    if (i % 3 === 0) work.beam(p(x, 0, -0.12), p(x, 1, -0.21), 0.099, 0.1, 0x624637);
  }
}
