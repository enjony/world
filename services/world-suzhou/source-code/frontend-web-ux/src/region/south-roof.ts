import { Lime, Tile } from "../finishes";
import type { Vec } from "../geography";
import { type Batch, frame } from "../mesh";
import { ash, tile, timber } from "./south-eaves";

export function hallRoof(
  b: Batch,
  detail: boolean,
  x: number,
  z: number,
  angle: number,
  w: number,
  l: number,
  h: number,
) {
  const { at, box } = frame(b, x, z, angle);
  const span = w / 2 + 0.66,
    run = l / 2 + 1.14,
    rise = run * 0.42;
  const slices = detail
    ? [-span, -span + 0.94, -span + 2.2, span - 2.2, span - 0.94, span]
    : [-span, -span + 2, span - 2, span];
  const rows = detail ? 4 : 2;
  b.surface = Tile;
  for (const sign of [-1, 1]) {
    function pt(x: number, t: number, dy: number): Vec {
      const curl = Math.max(0, (Math.abs(x) - span + 2.2) / 2.2);
      return at(
        sign * x,
        h + rise * (0.56 * t + 0.44 * t * t) + 0.51 * curl * curl * (1 - 0.43 * t) + dy,
        sign * run * (1 - t),
      );
    }
    for (let j = 1; j < slices.length; j++) {
      const left = slices[j - 1]!,
        right = slices[j]!;
      b.quad(pt(left, 0, -0.21), pt(right, 0, -0.21), pt(right, 0, 0), pt(left, 0, 0), 0x302d2a);
      for (let i = 0; i < rows; i++) {
        const a = i / rows,
          c = (i + 1) / rows;
        b.quad(pt(left, a, 0), pt(right, a, 0), pt(right, c, 0), pt(left, c, 0), tile);
        b.quad(
          pt(right, a, -0.21),
          pt(left, a, -0.21),
          pt(left, c, -0.21),
          pt(right, c, -0.21),
          0x50362a,
        );
        if (j === 1)
          b.quad(pt(left, a, 0), pt(left, c, 0), pt(left, c, -0.21), pt(left, a, -0.21), ash);
        if (j === slices.length - 1) {
          b.quad(pt(right, c, 0), pt(right, a, 0), pt(right, a, -0.21), pt(right, c, -0.21), ash);
          if (detail) b.beam(pt(right, a, 0.04), pt(right, c, 0.04), 0.17, 0.2, ash);
        }
      }
      // Resolve the joint at the wall, including the curled eave corners.
      const back = sign * (l / 2 - 0.012),
        lx = Math.max(-w / 2, left),
        rx = Math.min(w / 2, right);
      const t = 1 - Math.abs(back) / run;
      b.quad(
        at(sign * lx, h - 0.035, back),
        at(sign * rx, h - 0.035, back),
        pt(rx, t, -0.08),
        pt(lx, t, -0.08),
        timber,
      );
      if (sign === 1) b.beam(pt(left, 1, 0.04), pt(right, 1, 0.04), 0.31, 0.34, 0x52555a);
    }
    if (detail) {
      box(0, h - 0.19, sign * (run - 0.35), w + 0.2, 0.26, 0.27, timber);
      for (let i = 0; i <= w; i++)
        box(i - w / 2, h - 0.265, sign * (run - 0.76), 0.11, 0.13, 1.41, 0x603e31);
    }
    // The lime gable ends terminate against the sloped soffit.
    b.surface = Lime;
    const peak = at((sign * w) / 2, h + rise - 0.15, 0);
    const shoulder = at((sign * w) / 2, h - 0.02, 0);
    for (const direction of [-1, 1]) {
      let p = peak;
      for (let j = 1; j <= rows; j++) {
        const t = 1 - (j * l) / (2 * run * rows);
        const q = at(
          (sign * w) / 2,
          h + rise * (0.56 * t + 0.44 * t * t) - 0.026,
          direction * run * (1 - t),
        );
        if (sign === direction) b.tri(shoulder, p, q, 0xe4ddc7);
        else b.tri(shoulder, q, p, 0xe4ddc7);
        p = q;
      }
      const toe = at((sign * w) / 2, h - 0.02, (direction * l) / 2);
      if (sign === direction) b.tri(shoulder, p, toe, 0xe4ddc7);
      else b.tri(shoulder, toe, p, 0xe4ddc7);
    }
    b.surface = Tile;
  }
}
