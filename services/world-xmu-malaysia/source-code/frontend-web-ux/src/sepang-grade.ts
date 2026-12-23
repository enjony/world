import level from "../../../data/sepang/grade.json" with { type: "json" };
import { clamp, smooth } from "./survey";

// The source elevation raster predates recent construction. Interpolate its
// graded 60 m stations beyond the campus and retain the surveyed gate slope
// until the outer kerb. Avenue's full frontage sits on a common level pad.
export function sepangGrade(x: number, z: number, base: number) {
  if (z > 110 && x >= -191 && x <= 191) {
    base *= 1 - smooth(162, 181, z - x * 0.143);
  }
  if (x >= -610 && x <= 490 && z >= -638 && z <= 253) return base;
  const u = clamp((x + 1500) / 60, 0, 50),
    v = clamp((z + 1500) / 60, 0, 50);
  const i = Math.min(49, Math.floor(u)),
    j = Math.min(49, Math.floor(v));
  const k = i + 51 * j;
  const a = level[k]! * (i + 1 - u) + level[k + 1]! * (u - i);
  const b = level[k + 51]! * (i + 1 - u) + level[k + 52]! * (u - i);
  return base + 0.1 * (a * (j + 1 - v) + b * (v - j));
}
