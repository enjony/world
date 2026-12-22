import { Pieces, Finish as F, white, trim, stone, glass, tiles, red } from "./kit";
import type { Wing } from "./survey";
import { swallowRoof } from "./library";

const pair = [-1, 1] as const;
const limestone = 0xe5e1d8;
const iron = 0x595c59;
// Elevation facing the lotus pond. The horizontal screens stand in front of
// the glazing. The four masonry spines rise past the recessed ground storey.
export function readingRoom(b: Pieces, p: Wing) {
  b.frame(p);
  const w = p.w,
    d = p.d,
    h = p.h;
  b.box(0, h / 2, 0, w - 0.35, h, d - 1.08, limestone);
  b.box(0, 0.5, 0, w + 0.12, 1, d + 0.26, 0x989993, F.Stone);
  b.box(0, h * 0.5, -d / 2 + 0.41, 62.4, h - 0.8, 0.38, 0x2e4953, F.Glazing);
  b.box(0, 4.72, -d / 2, 63.6, 0.43, 1.22, white);
  b.box(0, h - 0.37, -d / 2, 63.8, 0.69, 1.18, stone);
  for (let i = -14; i <= 14; i++) {
    b.box(2.13 * i, 2.51, -9.27, 0.12, 3.98, 0.25, trim, F.Steel);
    b.box(2.13 * i, 11.14, -9.4, 0.09, 10.25, 0.13, iron, F.Steel);
  }
  for (let i = 0; i <= 19; i++) {
    const y = 5.08 + 0.568 * i;
    b.box(0, y, -9.66, 57.5, 0.124, 0.54, i % 4 === 0 ? white : trim, F.Steel, 0, 0.31);
    if (i % 4 === 0) b.box(0, y - 0.25, -9.36, 59.38, 0.14, 0.18, 0x485258);
  }
  for (const s of pair) {
    for (const x of [6.61, 25.42]) {
      b.box(s * x, 10.79, -9.63, 7.55, 11.84, 1.65, limestone);
      b.box(s * x, 16.68, -9.59, 7.79, 0.24, 2.56, stone);
      // Narrow return legs keep the pier open on the ground floor.
      for (const edge of pair) {
        b.box(s * x + edge * 3.39, 2.44, -10.11, 0.52, 4.87, 0.94, limestone);
        b.box(s * x + edge * 3.39, 0.48, -10.11, 0.76, 0.96, 1.17, trim, F.Stone);
      }
      b.box(s * x, 2.61, -9.68, 1.18, 4.88, 1.04, stone);
      b.box(s * x, 5.23, -9.88, 7.91, 0.27, 1.58, white);
      for (let i = 0; i < 3; i++) {
        const y = 7.24 + 3.58 * i;
        b.box(s * x, y, -10.493, 3.25, 0.62, 0.124, 0x223a43, F.Glazing);
        b.box(s * x, y - 0.34, -10.62, 3.49, 0.15, 0.28, white);
        for (const j of [-1, 0, 1])
          b.box(s * x + j * 0.81, y, -10.61, 0.044, 0.55, 0.11, trim, F.Steel);
      }
    }
    b.box(31.69 * s, 8.64, -9.4, 4.19, 16.26, 1.54, limestone);
    for (let i = -3; i <= 3; i++) {
      const z = i * 2.49;
      b.box((s * w) / 2, 8.77, z, 1.03, 16, 1.13, stone);
      for (let j = 0; j < 4; j++) {
        b.box(s * (w / 2 - 0.145), 2.64 + j * 3.65, z + 1.18, 0.39, 2.33, 1.21, glass, F.Glazing);
        b.box(s * (w / 2 + 0.08), 1.36 + j * 3.65, z + 1.17, 0.67, 0.26, 1.5, white);
      }
    }
    b.box(s * 25, 16.79, 0, 17.91, 0.58, d + 0.84, white);
    b.put("roof", s * 26, 18.82, 0, d + 1.17, 3.91, 16.92, tiles, F.Tile, Math.PI / 2);
    b.put("gable", s * 33.61, 18.78, 0, d - 0.25, 3.92, 0.48, red, F.Masonry, Math.PI / 2);
    for (const t of pair) {
      b.box(s * 33.91, 18.87, t * 4.88, 0.26, 0.23, 10.9, white, F.Masonry, 0, t * 0.38);
      b.box(s * 29, 17.16, t * 9.88, 10, 0.29, 0.42, stone);
    }
    b.box(s * 33.7, 19.61, 0, 0.44, 1.85, 0.7, white);
    for (const k of pair) {
      b.box(s * 33.85, 19.15, k * 2.7, 0.17, 1.03, 2.37, 0x382422, F.Timber);
      for (let n = -1; n <= 1; n++)
        b.box(s * 33.98, 19.15, k * 2.7 + n * 0.79, 0.21, 1.07, 0.065, white);
    }
    for (let i = -3; i <= 3; i++) {
      b.box(s * 33.88, 9.11, i * 2.49, 0.4, 15.28, 0.43, white);
    }
    b.box(s * 32.94, 21.34, 0, 4.06, 0.34, 0.52, stone);
    b.box(16 * s, 2.48, -10.01, 1.04, 4.7, 1.44, white);
    b.box(20 * s, 2.48, -10.01, 0.77, 4.71, 1.27, white);
  }
  // A recessed clerestory sits below the two lines of red tiles.
  b.box(0, 17.81, 0, 48.1, 2.36, 17.2, 0x45332c, F.Timber);
  for (let i = -15; i <= 15; i++) {
    b.box(1.54 * i, 17.74, -8.71, 1.22, 1.68, 0.08, 0x24363e, F.Glazing);
    b.box(1.54 * i - 0.72, 17.82, -8.87, 0.151, 2.41, 0.34, red, F.Timber);
  }
  swallowRoof(b, 0, 18.67, 0, 51, 21.52, 4.25, false);
  b.box(0, 22.21, 0, 29.6, 1.91, 9.73, red, F.Timber);
  swallowRoof(b, 0, 22.34, 0, 34.5, 12.81, 3.27, true);
  for (const s of pair) {
    b.box(14.17 * s, 26.3, 0, 3.22, 1.79, 0.64, tiles, F.Tile);
    b.box(s * 14.72, 26.83, 0, 0.21, 2.45, 0.97, white, F.Masonry, 0, 0, -s * 0.33);
    for (let n = -4; n <= 4; n++) {
      const x = s * 8.6 + n * 1.27;
      b.box(x, 25.93, 0, 0.143, 3.63, 0.4, white);
    }
  }
  for (let i = -9; i <= 9; i++) b.box(i * 1.52, 7.5, 9.22, 1.9, 11.4, 0.29, glass, F.Glazing);
  for (let i = -4; i <= 4; i++) b.box(i * 3.53, 8.2, 9.43, 0.33, 13, 0.45, stone);
}

// Stair halls and covered landings terminate the parallel wings. The glazed
// towers are narrower than the red stair cores visible behind them.
export function stairHall(b: Pieces, p: Wing) {
  const s = p.x < 0 ? -1 : 1;
  const x = p.x,
    z = p.z - p.w / 2 + 3.96;
  b.frame();
  const y = p.h;
  b.box(x, y * 0.51, z, 13.2, y * 1.02, 9.2, 0x833d31);
  b.box(x, y + 1.15, z, 12.6, 2.3, 8.46, red);
  b.put("roof", x, y + 3.24, z, 15, 3.65, 10.83, tiles, F.Tile);
  b.put("gable", x, y + 3.05, z - 4.68, 13.2, 3.3, 0.26, limestone);
  for (const k of pair) {
    b.box(x + k * 3.71, y + 3.28, z - 5.43, 8.4, 0.24, 0.32, stone, F.Masonry, 0, 0, -k * 0.44);
    b.box(x + k * 6.27, y * 0.51, z - 4.681, 0.54, y + 0.47, 0.55, white);
  }
  const tx = x + s * 3.86;
  b.box(tx, y * 0.59, z - 4.69, 4.62, y * 1.18, 1.4, 0x5692a0, F.Glazing);
  for (let i = 0; i <= 5; i++) b.box(tx, 0.25 + i * y * 0.228, z - 5.42, 4.94, 0.2, 0.35, stone);
  for (let i = -2; i <= 2; i++)
    b.box(tx + i * 1.17, y * 0.599, z - 5.45, 0.14, y * 1.2, 0.21, trim, F.Steel);
}

export function libraryRear(b: Pieces) {
  b.frame();
  b.box(0, 20, -18.45, 58, 27.5, 0.87, 0x2f444b, F.Glazing);
  for (const s of pair) {
    for (const [x, w, h] of [
      [5.06, 5.4, 35.72],
      [20.8, 6.1, 33.51],
      [28.1, 4.21, 27.79],
    ] as const) {
      b.box(s * x, h * 0.515, -18.96, w, h * 0.97, 2.5, limestone);
      b.box(s * x, h, -18.95, w + 0.34, 0.29, 2.91, white);
      for (let i = 0; i < 3; i++) {
        b.box(s * x, h - 2.16 - i * 3.75, -20.255, w * 0.51, 0.83, 0.106, 0x223236, F.Glazing);
        b.box(s * x, h - 2.67 - i * 3.75, -20.33, w * 0.57, 0.18, 0.4, white);
      }
    }
    b.box(s * 12.28, 23.8, -19.56, 9.2, 17.77, 0.44, glass, F.Glazing);
    b.box(s * 12.22, 33.31, -19.65, 9.25, 0.41, 1.01, stone);
    b.box(s * 12.22, 34.08, -19.42, 9.09, 1.24, 0.32, red, F.Timber);
    for (let i = -3; i <= 3; i++) {
      b.box(s * 12.22 + i * 1.19, 34.34, -19.8, 0.85, 0.71, 0.48, 0x1d2c31, F.Glazing);
      b.box(s * 12.22 + i * 1.19, 35.09, -19.67, 0.18, 0.62, 1.24, 0x71261c, F.Timber);
    }
    for (let i = 0; i < 5; i++) b.box(s * 12.28, 18.91 + i * 3.21, -19.895, 9.27, 0.37, 0.4, white);
    for (let i = -4; i <= 4; i++)
      b.box(s * 12.28 + i, 25.88, -19.87, 0.095, 14.45, 0.26, trim, F.Steel);
    b.box(s * 11.77, 19.63, -19.83, 4.9, 4.61, 0.52, red);
    for (let j = -3; j <= 3; j++) {
      b.box(s * 30.65, 20.48, -9.4 + j * 2.36, 0.27, 11.27, 1.38, glass, F.Glazing);
      for (let i = 0; i < 3; i++)
        b.box(s * 30.87, 16.8 + i * 3.65, -9.4 + j * 2.36, 0.35, 0.22, 1.66, stone);
    }
  }
  b.box(0, 26.78, -19.49, 5.1, 14, 1.23, 0x243b48, F.Glazing);
  b.put("lunette", 0, 31.46, -20.19, 5.84, 2.94, 0.59, limestone);
  for (let i = 0; i < 3; i++) b.box(0, 23.51 + i * 3.12, -20.28, 5.58, 0.29, 0.274, stone);
  for (let j = -7; j <= 7; j++) b.box(j * 1.31, 36.92, -17.05, 1.1, 1.87, 1.13, glass, F.Glazing);
}
