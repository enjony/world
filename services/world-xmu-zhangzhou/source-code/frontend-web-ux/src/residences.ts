import { Pieces, Finish as F, trim, white, glass, stone } from "./kit";
import type { Wing } from "./survey";

// Separate roofs repeat over pairs of flats. The stair and lift cores are
// visible above the eaves. The short returns have mostly blind end walls.
export function apartments(b: Pieces, w: Wing) {
  const { h, d, levels } = w;
  const count = Math.max(2, Math.round(w.w / (levels < 10 ? 18.6 : 22.8)));
  const span = w.w / count;
  const fh = h / levels;
  const pale = 0xe3e3de,
    ink = 0x686876;
  b.frame(w);
  b.box(0, h / 2, 0, w.w - 1, h, d - 1.12, 0xa8a6a3);
  for (const s of [-1, 1]) {
    b.box(s * (w.w / 2 - 0.43), h * 0.5, 0, 0.92, h, d - 0.28, pale);
    b.box(s * (w.w / 2 + 0.05), h * 0.5, -d * 0.23, 0.15, h, 2.74, trim);
    for (let k = 0; k < levels; k++) {
      b.box(
        s * (w.w / 2 + 0.13),
        (k + 0.55) * fh,
        -d * 0.23,
        0.16,
        fh * 0.61,
        2.22,
        glass,
        F.Glazing,
      );
      b.box(s * (w.w / 2 + 0.22), (k + 0.19) * fh, -d * 0.23, 0.42, 0.18, 2.57, stone);
    }
  }
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) * 0.5) * span;
    const cap = span * 0.82;
    const rose = 0xc4674e;
    b.box(u, h + 0.19, 0, span - 0.4, 0.47, d + 0.78, white);
    b.put("gable", u - cap / 2, h + 1.85, 0, d + 0.3, w.rise, 0.44, white, F.Masonry, Math.PI / 2);
    b.put("gable", u + cap / 2, h + 1.85, 0, d + 0.3, w.rise, 0.44, white, F.Masonry, Math.PI / 2);
    b.put(
      "roof",
      u,
      h + 0.33 + w.rise / 2,
      0,
      d + 0.9,
      w.rise,
      cap + 0.39,
      rose,
      F.Tile,
      Math.PI / 2,
    );
    b.box(u, h + w.rise + 0.37, 0, cap + 0.66, 0.19, 0.26, white);
    b.box(u, h + 0.77, -d * 0.46, 3.57, 4.38, 4.57, trim);
    b.box(u, h + 2.96, -d * 0.46, 3.92, 0.24, 4.92, white);
    for (const s of [-1, 1]) {
      const side = s * d * 0.5;
      b.box(u, h * 0.5, side - s * 0.47, span - 0.13, h, 0.18, 0x465469, F.Glazing);
      for (let k = 0; k < levels; k++) {
        const y = k * fh;
        b.box(u, y + 0.44, side - s * 0.22, span, 0.83, 0.52, ink);
        b.box(u, y + fh - 0.285, side - s * 0.26, span, 0.57, 0.5, pale);
        b.box(u, y + 0.01, side + s * 0.33, span * 0.31, 0.22, 1.9, pale);
        b.box(u, y + 0.64, side + s * 1.15, span * 0.306, 1.1, 0.092, 0x333638, F.Steel);
        b.box(u, y + 1.21, side + s * 1.13, span * 0.312, 0.08, 0.175, white, F.Steel);
        b.tier(1);
        for (let j = -2; j <= 2; j++) {
          const x = u + span * j * 0.17;
          if (j !== 0)
            b.box(x, y + fh * 0.51, side - 0.23 * s, 1.43, fh * 0.58, 0.28, 0x596574, F.Glazing);
          b.box(u + j * span * 0.06, y + 0.61, side + s * 1.196, 0.055, 1.14, 0.054, trim, F.Steel);
        }
        b.tier(0);
      }
      for (const j of [-1, -0.67, -0.34, 0.34, 0.67, 1]) {
        const at = u + j * span * 0.474;
        b.box(at, h / 2, side + 0.09 * s, Math.abs(j) < 0.4 ? 0.68 : 0.98, h, 1.34, pale);
        b.box(at + 0.07, h - 0.16, side + 0.12 * s, 1.34, 0.43, 1.64, white);
      }
      b.box(u - span * 0.36, h * 0.5, side + 0.05 * s, 2.54, h, 1.61, 0xbbbbb9);
      b.box(u - span * 0.36, h * 0.5, side + 0.89 * s, 0.58, h, 0.19, 0x676a72, F.Steel);
    }
  }
}
