import { Pieces, Finish as F, stone, white, trim, glass } from "./kit";
import { local, type Wing } from "./survey";

const sides = [-1, 1] as const;
const aluminium = 0xa9acaa,
  iron = 0x53515a,
  porcelain = 0xebe6d7,
  brick = 0xb35135;
const roofHeight = (x: number) => 16.2 + 1.54 * Math.sin(x * 0.076);

// Gallery view 22 looks across the two open screens to the stair landing.
// Work in the plane of the end wall, with +z pointing out of the hall.
function entrance(b: Pieces, half: number) {
  b.box(0, 3.09, -0.76, half * 2, 6.18, 1.5, brick, F.Brick);
  b.box(0, 7.17, -1.34, half * 2 - 1.17, 1.92, 1.12, porcelain);
  for (const s of sides) {
    b.box(s * 13, 3, 0, 8.16, 5.8, 0.23, brick, F.Brick);
    for (let i = 1; i <= 3; i++) b.box(s * 13, i * 1.13 + 0.21, 0.123, 8.17, 0.51, 0.075, trim);
    b.box(s * 20.36, 3.11, -0.05, 6.92, 5.78, 0.23, glass, F.Glazing);
    b.box(s * 20.36, 3.04, 0.12, 7.43, 0.19, 0.41, white);
    for (let i = -2; i <= 2; i++)
      b.box(s * 20.36 + i * 1.19, 3.1, 0.115, 0.088, 5.87, 0.22, white, F.Steel);
  }
  b.box(0, 2.09, 0.09, 13.4, 4.18, 0.32, 0x446472, F.Glazing);
  for (let i = -3; i <= 3; i++) {
    b.box(i * 1.91, 2.17, 0.29, 0.078, 4.34, 0.18, trim, F.Steel);
    if (i !== 3) b.box((i + 0.5) * 1.91, 1.12, 0.34, 1.75, 0.089, 0.17, aluminium, F.Steel);
  }
  // The upper landing opens into two recessed boxes flanking a solid pier.
  b.box(0.74, 10.01, -1.32, 18.73, 7.68, 1.23, 0x4c6062, F.Glazing);
  b.box(1.02, 9.35, 1.23, 5.06, 6.42, 4.67, white);
  for (const x of [-8.5, -1.5, 3.55, 10.56]) b.box(x, 9.33, 1.32, 0.41, 6.4, 4.53, white);
  b.box(1.02, 12.49, 1.23, 19.5, 0.38, 4.85, porcelain);
  b.box(1.02, 9.41, 1.3, 19.41, 0.31, 4.61, porcelain);
  for (const x of [-5.01, 7.02]) {
    for (const floor of [6.27, 9.5]) {
      b.box(x, floor + 0.63, 3.41, 6.72, 0.127, 0.118, white, F.Steel);
      b.box(x, floor + 1.03, 3.41, 6.72, 0.093, 0.118, white, F.Steel);
      for (let k = -4; k <= 4; k++)
        b.box(x + k * 0.72, floor + 0.55, 3.41, 0.069, 1.06, 0.09, aluminium, F.Steel);
    }
  }
  b.box(0.81, 5.96, 1.92, 22.58, 0.5, 5.72, trim);
  b.box(0.81, 6.24, 4.68, 22.67, 1.57, 0.43, brick, F.Brick);
  b.box(0.81, 7.06, 4.68, 22.79, 0.105, 0.49, stone);
  for (const x of [-8.39, 7.85]) b.box(x, 2.92, 3.71, 0.69, 5.84, 0.88, porcelain);
  // Two stair flights, a half-level platform and sloped masonry guards.
  for (let i = 0; i < 2; i++) {
    const x = 12.12 + i * 6.97,
      y = 6.21 - i * 3.105;
    const run = 5.44,
      rise = 3.105,
      angle = -Math.atan2(rise, run),
      length = Math.hypot(rise, run);
    b.box(
      x + run * 0.5,
      y - rise * 0.5 - 0.265,
      2.89,
      length + 0.12,
      0.46,
      3.71,
      trim,
      F.Masonry,
      0,
      0,
      angle,
    );
    for (let k = 0; k < 18; k++)
      b.box(
        x + ((k + 0.5) * run) / 18,
        y - ((k + 0.5) * rise) / 18 - 0.08,
        2.89,
        run / 18,
        0.235,
        3.69,
        stone,
        F.Stone,
      );
    if (i === 0) b.box(x + run + 0.765, y - rise - 0.19, 2.89, 1.64, 0.38, 3.86, trim);
    for (const z of [1.11, 4.63]) {
      b.box(
        x + run * 0.5,
        y - rise * 0.5 + 0.135,
        z,
        length + 0.22,
        1.73,
        0.394,
        brick,
        F.Brick,
        0,
        0,
        angle,
      );
      b.box(
        x + run * 0.5,
        y - rise * 0.5 + 1.13,
        z,
        length + 0.19,
        0.102,
        0.46,
        stone,
        F.Stone,
        0,
        0,
        angle,
      );
      if (i === 0) {
        b.box(x + run + 0.765, y - rise + 0.17, z, 1.73, 1.82, 0.39, brick, F.Brick);
        b.box(x + run + 0.765, y - rise + 1.13, z, 1.75, 0.109, 0.46, stone, F.Stone);
      }
    }
  }
}

export function sportHall(b: Pieces, p: Wing) {
  const a = p.w / 2,
    c = p.d / 2;
  b.frame(p);
  // The dark envelope is set back so light passes between the slats.
  b.box(0, 6.97, 0, p.w - 3.8, 13.94, p.d - 5.1, 0x343e4e, F.Steel);
  const bay = (p.w - 4.18) / 12;
  for (const s of sides) {
    const z = s * (c + 0.9);
    for (let i = -6; i <= 6; i++) {
      const x = i * bay,
        top = roofHeight(x) - 0.13;
      b.post(x, top / 2, s * (c + 2.94), 0.63, top, aluminium, F.Steel);
      b.post(x, 0.23, s * (c + 2.94), 0.85, 0.46, trim, F.Stone);
      b.box(x, top - 0.38, s * (c + 2.94), 0.85, 0.53, 1.04, stone, F.Steel);
      b.box(x, 6.1, z, 0.59, 12.2, 0.61, porcelain);
      b.box(x, 12.46, s * (c + 0.74), 0.42, 0.62, 4.53, white, F.Steel);
      b.box(x, top - 0.51, s * c, 0.397, 0.59, 8.51, iron, F.Steel);
      for (const y of [4.2, 8.41, 12.35]) b.post(x, y, s * (c + 2.94), 0.683, 0.073, iron);
      if (i === 6) continue;
      const center = x + bay * 0.5;
      b.box(center, 2.89, s * (c - 0.19), bay - 0.07, 5.69, 0.41, 0x507072, F.Glazing);
      b.box(center, 0.57, s * (c + 0.05), bay, 1.14, 0.42, brick, F.Brick);
      b.box(center, 3.03, s * (c + 0.04), bay, 0.214, 0.33, aluminium, F.Steel);
      for (const t of [-1, 0, 1])
        b.box(center + t * bay * 0.25, 3.33, s * (c + 0.15), 0.092, 4.52, 0.17, white, F.Steel);
      b.box(center, 12.54, s * (c + 2.02), bay + 0.08, 0.084, 2.02, aluminium, F.Steel);
      b.tier(1);
      for (let k = 0; k < 4; k++) {
        const d = bay * 0.25;
        b.box(
          x + (k + 0.5) * d,
          13.33,
          s * (c + 1.69),
          Math.hypot(d, 1.38),
          0.075,
          0.12,
          trim,
          F.Steel,
          0,
          0,
          (k % 2 ? 1 : -1) * Math.atan2(1.38, d),
        );
      }
      b.box(center, 14.02, s * (c + 1.69), bay, 0.134, 0.18, white, F.Steel);
      b.tier(0);
    }
    for (const y of [5.54, 8.71, 12.01]) b.box(0, y, z, p.w + 0.17, 0.39, 1.55, white);
    for (let j = 0; j < 9; j++)
      b.box(0, 5.94 + j * 0.684, z, p.w - 0.23, 0.235, 0.72, white, F.Steel, 0, s * 0.17);
    b.frame({ ...local(p, s * a, 0), yaw: p.yaw + (s * Math.PI) / 2 });
    entrance(b, c);
    for (const side of sides) {
      const x = side > 0 ? 18.43 : -17.41;
      const width = side > 0 ? 15.5 : 17.54;
      for (const y of [5.54, 8.71, 12.01]) b.box(x, y, 0.91, width, 0.39, 1.54, white);
      for (let j = 0; j < 9; j++)
        b.box(x, 5.94 + j * 0.684, 0.91, width, 0.23, 0.73, white, F.Steel, 0, 0.17);
      for (let i = 0; i <= 3; i++)
        b.box(x + (i / 3 - 0.5) * width, 9, 0.91, 0.43, 6.41, 0.88, white);
      b.box(side * (c + 0.81), 6.13, 0.92, 0.72, 12.26, 0.73, white);
      const top = roofHeight(s * a);
      b.box(side * (c + 0.81), top - 2.18, 0.92, 0.63, 4.04, 0.67, white);
      b.box(
        side * (c + 0.81),
        top - 0.84,
        0.91,
        1.21,
        1.09,
        0.66,
        white,
        F.Masonry,
        0,
        0,
        -side * 0.41,
      );
    }
    b.frame(p);
  }
  // The same section curve seats the columns, eave and soffit.
  const step = (p.w + 7.2) / 24;
  for (let i = -12; i < 12; i++) {
    const x = i * step,
      y0 = roofHeight(x),
      y1 = roofHeight(x + step);
    const angle = Math.atan2(y1 - y0, step),
      span = Math.hypot(y1 - y0, step);
    const u = x + step * 0.5,
      y = (y0 + y1) * 0.5;
    b.box(u, y, 0, span + 0.015, 0.59, p.d + 11.45, 0x909197, F.Steel, 0, 0, angle);
    b.box(u, y - 0.343, 0, span + 0.022, 0.117, p.d + 11.42, 0xd2c6af, F.Masonry, 0, 0, angle);
    for (const s of sides) {
      b.box(
        u,
        y - 0.32,
        s * (c + 5.71),
        span + 0.042,
        1.43,
        0.41,
        porcelain,
        F.Masonry,
        0,
        0,
        angle,
      );
      b.box(u, y + 0.38, s * (c + 5.72), span + 0.076, 0.09, 0.47, aluminium, F.Steel, 0, 0, angle);
    }
    if (i === -12 || i === 11)
      b.box(i === 11 ? x + step : x, y - 0.29, 0, 0.52, 1.4, p.d + 11.68, white);
  }
}
