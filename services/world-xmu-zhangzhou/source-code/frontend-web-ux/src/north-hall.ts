import { Pieces, Finish as F, white, stone, glass, trim } from "./kit";
import { local, type Wing } from "./survey";

const brick = 0xad513d;
const sides = [-1, 1] as const;

// The deep asymmetric eaves frame a long linear roof light. The short flank
// terminates above a flat service block, as seen from the track (photo 33).
export function northHall(b: Pieces, p: Wing) {
  const h = 16.7;
  b.frame(p);
  b.box(-20, h / 2, -2.5, 36, h, 31.8, brick);
  b.box(-20, h, -2.5, 36.48, 0.42, 32.42, 0xc3c6c3);
  b.box(-11, 7.63, 0, 42, 15.26, 26, brick);
  b.box(12, 7.61, 0.18, 39, 15.22, 19.46, 0x4b3b37);
  b.box(-32, 17.2, -11.5, 5.4, 2.2, 6.3, stone);
  b.box(-32, 18.33, -11.5, 5.71, 0.22, 6.62, trim);
  for (const s of sides) {
    b.box(-20, 17.31, -2.5 + s * 16, 36.5, 0.85, 0.23, white);
    b.box(-20, 7.98, -2.5 + s * 15.89, 36.1, 12.98, 0.36, 0x70372b);
    for (let j = 0; j < 4; j++) {
      const y = j * 4.12;
      b.box(-20, y + 3.82, -2.5 + s * 16.13, 36.5, 0.38, 0.83, white);
      b.box(-20, y + 2.13, -2.5 + s * 16.1, 34.74, 2.5, 0.14, glass, F.Glazing);
    }
    for (let j = 0; j <= 10; j++) {
      b.box(-37.4 + j * 3.48, 8.3, -2.5 + s * 16.22, 0.34, 16.6, 0.47, stone);
    }
  }
  // This face follows the curve of the roof in short chamfered bays.
  const edge = [
    [-36, 12.9],
    [-16, 14.7],
    [-9, 16.89],
    [-1, 18.26],
    [6, 18.78],
    [14, 17.83],
    [20, 16.24],
    [26, 12.86],
    [30, 9.46],
    [34, 6.24],
    [36, 4.78],
  ] as const;
  for (let i = 1; i < edge.length; i++) {
    const [x, z] = edge[i - 1]!,
      [u, v] = edge[i]!;
    const width = Math.hypot(u - x, v - z),
      n = Math.ceil(width / 4.8);
    b.frame({ ...local(p, (x + u) / 2, (z + v) / 2), yaw: p.yaw - Math.atan2(v - z, u - x) });
    b.box(0, 7.78, -2.32, width + 0.29, 15.56, 4.4, 0x423531);
    for (let k = 0; k < 4; k++) {
      const y = 3.89 * k;
      b.box(0, y + 2.08, 0, width + 0.09, 3.46, 0.3, glass, F.Glazing);
      b.box(0, y + 0.56, 0.05, width + 0.11, 1.12, 0.46, brick);
      b.box(0, y + 3.83, 0.21, width + 0.43, 0.29, 0.81, white);
      b.tier(1);
      for (let j = 0; j < n * 2; j++)
        b.box(width * (j / (2 * n) - 0.5), y + 2.35, 0.19, 0.1, 2.75, 0.11, trim, F.Steel);
      b.tier(0);
    }
    for (let j = 0; j < n; j++) {
      const x = width * (j / n - 0.5);
      b.box(x, 8, 0.56, 0.42, 16, 0.69, stone);
      b.box(x, 0.31, 0.56, 0.63, 0.62, 0.82, trim);
    }
  }
  b.frame(p);
  b.box(15, 7.2, -10.2, 31, 14.4, 2.4, brick);
  for (let i = 0; i <= 3; i++) {
    b.box(15, 3.92 * i + 1.97, -11.55, 30, 2.78, 0.39, glass, F.Glazing);
    b.box(15, 3.92 * i + 0.32, -11.78, 31, 0.68, 0.64, white);
  }
  for (let j = 0; j <= 8; j++) b.box(3.85 * j, 7.24, -11.82, 0.44, 14.48, 0.71, stone);
  // The entrance columns, recessed windows and rooftop pergola all face the plaza.
  b.box(34.4, 8.3, -1.65, 10.8, 16.6, 14.82, brick);
  b.box(39.88, 9.23, -1.65, 0.34, 13.78, 13.98, glass, F.Glazing);
  for (const s of sides) {
    const z = -1.65 + s * 5.21;
    b.box(39.64, 8.52, z, 2.36, 17.04, 3.95, brick);
    b.box(40.86, 4.03, z, 0.23, 7.13, 1.94, glass, F.Glazing);
    b.box(41.01, 3.47, z, 0.16, 6.65, 0.095, trim);
    b.box(40.92, 11.42, z, 0.35, 2.65, 0.81, glass, F.Glazing);
    b.box(41.62, 3.28, -1.65 + s * 2.52, 0.58, 6.56, 0.61, white);
    b.box(41.27, 13.09, -1.65 + s * 2.84, 0.48, 11.75, 0.32, white);
    for (let i = 0; i < 4; i++) b.box(40.46, 4.11 * i + 3.32, z, 1.06, 0.46, 4.11, stone);
  }
  b.box(40.53, 13.23, -1.65, 0.94, 7.86, 5.42, brick);
  b.put("drum", 41.05, 14.07, -1.65, 1.38, 0.15, 1.38, stone, F.Steel, Math.PI / 2, Math.PI / 2);
  b.box(41.9, 6.15, -1.65, 4.1, 0.31, 7.8, white);
  b.box(43.83, 6.72, -1.65, 0.44, 1.19, 7.93, white);
  b.box(41.08, 0.1, -1.65, 6.47, 0.22, 8.43, trim, F.Stone);
  for (let i = 0; i < 6; i++) {
    b.box(34.5 + 1.94 * i, 20.23, -1.65, 0.34, 0.37, 7.31, white, F.Steel);
  }
  // Both pitched Sculta solids have the same rise at the central skylight.
  b.put("sail", -1.5, 18.41, 10.25, 83, 0.35, 20.74, 0xbc5031, F.Tile, 0, 0.153);
  b.put("fin", 14.5, 18.44, -7.83, 49, 0.34, 9.43, 0xb44c31, F.Tile, 0, -0.327);
  for (const s of sides) b.box(1.1, 19.92, -1.68 + 1.62 * s, 86, 0.68, 0.32, white);
  b.box(1.1, 19.87, -1.68, 85.81, 0.28, 3.11, 0x516a78, F.Glazing);
  for (let i = -19; i < 22; i++) b.box(2 * i, 20.04, -1.68, 0.14, 0.17, 3.24, white, F.Steel);
}
