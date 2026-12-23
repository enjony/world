import type { Campus } from "./campus";
import { walks } from "./walk-surfaces";
import { partition } from "./stairwell";
const brass = "#b69b6b",
  steel = "#465657";

// The opening is clear for its entire width. Glass sidelights, lintels
// and the floor number remain visible from both sides of the threshold.
export function portal(
  c: Campus,
  y: number,
  ceiling: number,
  u: number,
  v: number,
  l: number,
  r: number,
  text: string,
  paint: string,
) {
  const half = 1.54;
  for (const [a, b] of [
    [l, u - half],
    [u + half, r],
  ] as const) {
    const x = (a + b) / 2,
      w = b - a;
    partition(c, [a, b, v - 0.12, v + 0.12], y, ceiling, paint);
    if (w > 0.56) {
      for (const sign of [-1, 1]) {
        c.box(x, y + 1.62, v + sign * 0.139, w - 0.22, 1.84, 0.042, "#466069");
        c.box(x, y + 1.82, v + sign * 0.167, w - 0.22, 0.055, 0.042, "#b2bab3");
        c.box(x, y + 1.62, v + sign * 0.17, 0.046, 1.84, 0.048, "#c3c1b9");
      }
    }
  }
  partition(c, [u - half, u + half, v - 0.12, v + 0.12], y + 2.53, ceiling, paint);
  for (const s of [-1, 1]) {
    c.box(u + s * (half + 0.08), y + 1.34, v, 0.16, 2.68, 0.56, "#e6d7be");
    c.box(u + s * (half + 0.08), y + 0.23, v, 0.22, 0.46, 0.61, "#826d53");
  }
  c.box(u, y + 2.96, v, 3.74, 0.75, 0.54, "#822f24");
  c.sign(text, u, y + 2.97, v + 0.282, 3.52, 0.58, "#922f24", "#fff0cd");
  c.sign("出  口", u, y + 2.97, v - 0.282, 2.13, 0.58, "#266157", "#fffdf1", Math.PI);
}

export function table(c: Campus, u: number, y: number, v: number, color: string) {
  // Bench backs and stools are included in the footprint. Leave the aisles
  // continuous across the whole floor, including next to the service queues.
  walks(c).wall(c, u, v, 2.16, 2.14, c.base! + y, c.base! + y + 0.85);
  c.box(u, y + 0.77, v, 2.14, 0.081, 0.87, "#c69961");
  for (const s of [-1, 1]) {
    c.box(u + s * 0.72, y + 0.35, v, 0.09, 0.72, 1.72, steel);
    c.box(u, y + 0.438, v + s * 0.86, 2.02, 0.095, 0.34, color);
  }
  c.box(u + 0.54, y + 0.917, v, 0.22, 0.19, 0.15, "#e8e5d7");
}

export function buffet(
  c: Campus,
  x: number,
  y: number,
  v: number,
  width: number,
  menu: string,
  color: string,
) {
  const l = x - width / 2,
    r = x + width / 2;
  partition(c, [l, r, v - 1.7, v + 0.5], y, y + 1.02, color);
  c.box(x, y + 1.05, v, width + 0.11, 0.094, 1.18, "#ddd7c8");
  c.box(x, y + 1.78, v - 1.61, width, 1.72, 0.18, "#404645");
  c.box(x, y + 2.63, v - 0.55, width, 0.16, 2.17, "#dac9a6");
  c.box(x, y + 2.42, v + 0.41, width, 0.53, 0.24, color);
  c.sign(menu, x, y + 2.42, v + 0.551, width - 0.23, 0.46, color, "#fff2d5");
  for (const side of [-1, 1])
    c.box(x + side * (width / 2 - 0.055), y + 1.82, v + 0.16, 0.094, 1.68, 0.11, brass);
  for (let i = -1; i <= 1; i++) {
    c.box(x + i * width * 0.266, y + 1.143, v - 0.23, width * 0.22, 0.104, 0.58, "#787e77");
    c.box(
      x + i * width * 0.266,
      y + 1.2,
      v - 0.23,
      width * 0.2,
      0.045,
      0.49,
      ["#bc7547", "#c69946", "#849958"][i + 1]!,
    );
  }
}

export function lights(c: Campus, y: number, x: number, z: number, width: number) {
  c.box(x, y - 0.17, z, width, 0.19, 0.47, "#938776");
  c.box(x, y - 0.278, z, width - 0.14, 0.05, 0.38, "#fff6d7");
}
