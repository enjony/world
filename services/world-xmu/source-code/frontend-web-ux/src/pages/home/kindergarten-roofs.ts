import * as T from "three";
import type { Campus } from "./campus";

// A low red roof with the projecting, split ridge visible from Baicheng.
// X follows the ridge. The western gable is the end visible from the road.
const profile = new T.Shape();
profile.moveTo(-0.5, 0);
profile.lineTo(0, 1);
profile.lineTo(0.5, 0);
profile.closePath();
const gable = new T.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false })
  .translate(0, 0, -0.5)
  .rotateY(Math.PI / 2);
const cream = "#f9ede0";
const slate = "#41414b";

export function gardenRoof(
  c: Campus,
  west: number,
  east: number,
  z: number,
  depth: number,
  level: number,
  end: boolean,
) {
  const x0 = west - 1.28;
  const x1 = east + (end ? 1.06 : 0.26);
  const half = depth / 2 + 1.11;
  const rise = half * 0.225;
  const pitch = tiledGable(c, x0, x1, z, half, rise, level, end);
  gardenPanels(c, x1 - x0, z, half, rise, level, pitch, end);
}

// Straight terracotta ridges also appear on the north and courtyard
// wings at Yifu. Only the Baicheng nursery has the roof panel schedule.
export function tiledGable(
  c: Campus,
  x0: number,
  x1: number,
  z: number,
  half: number,
  rise: number,
  level: number,
  end = true,
) {
  const length = x1 - x0;
  const x = (x0 + x1) / 2;
  const pitch = Math.atan(rise / half);
  const side = Math.hypot(half, rise);
  const top = level + rise;
  c.add(gable, x, level - 0.035, z, length - 0.46, rise, 2 * half, "#9f5140");
  c.box(x, level - 0.14, z, length, 0.26, half * 2, cream);
  for (const s of [-1, 1]) {
    const v = z + (s * half) / 2;
    c.rooftop = true;
    c.box(x, level + rise / 2, v, length, 0.18, side, "#c56245", 0, 0, s * pitch);
    c.rooftop = false;
    c.box(x, level - 0.11, z + s * half, length, 0.31, 0.18, cream);
    c.box(x, level + 0.064, z + s * half, length + 0.08, 0.089, 0.21, "#ac4731");
    if (c.high) {
      // Narrow raised rows in the same instance batch as the main roof.
      const count = Math.ceil(length / 0.38);
      for (let i = 0; i < count; i++) {
        c.box(
          x0 + ((i + 0.5) * length) / count,
          level + rise / 2 + 0.099,
          v,
          0.084,
          0.064,
          side,
          i % 3 ? "#d67b54" : "#cd6c45",
          0,
          0,
          s * pitch,
        );
      }
    }
    for (const front of end ? [x0, x1] : [x0]) {
      const outward = front === x0 ? -1 : 1;
      c.box(front, level + rise / 2 - 0.09, v, 0.28, 0.34, side + 0.17, cream, 0, 0, s * pitch);
      c.box(front, level + rise / 2 + 0.11, v, 0.3, 0.095, side + 0.24, "#b65038", 0, 0, s * pitch);
      c.box(
        front + outward * 0.29,
        top + 0.38,
        z + s * 0.13,
        0.13,
        0.98,
        0.1,
        slate,
        0,
        -outward * 0.3,
        s * -0.12,
      );
      c.box(
        front + outward * 0.055,
        top + 0.202,
        z + s * 0.095,
        1.05,
        0.185,
        0.12,
        slate,
        0,
        outward * 0.07,
      );
    }
  }
  c.box(x, top + 0.12, z, length + 0.46, 0.21, 0.32, "#555159");
  return pitch;
}
function gardenPanels(
  c: Campus,
  length: number,
  z: number,
  half: number,
  rise: number,
  level: number,
  pitch: number,
  end: boolean,
) {
  // Skylight rows and panels distinguish the two long roofs from above.
  if (!end || length < 30) return;
  for (const s of [-1, 1]) {
    const north = z < 0;
    const columns = north ? 8 : 4;
    const width = north ? 2.14 : 4.48;
    for (let i = 0; i < columns; i++) {
      const u = (north ? -11.7 : -11.1) + i * (north ? 3.45 : 5.96);
      const v = z + s * half * 0.46;
      const y = level + rise * 0.54 + 0.2;
      c.box(u, y, v, width, 0.14, 3.44, "#cfb4a1", 0, 0, s * pitch);
      c.box(
        u,
        y + 0.099,
        v,
        width - 0.18,
        0.09,
        3.23,
        north ? "#e3be96" : "#505560",
        0,
        0,
        s * pitch,
      );
      if (c.high && !north) {
        for (const j of [-1, 0, 1]) {
          c.box(u + j * 1.06, y + 0.18, v, 0.048, 0.03, 3.23, "#b7afa0", 0, 0, s * pitch);
        }
      }
    }
  }
}
