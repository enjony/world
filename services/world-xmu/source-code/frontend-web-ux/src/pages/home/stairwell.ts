import type { Campus } from "./campus";
import { walks, type Floor } from "./walk-surfaces";

const oak = "#b58254",
  stone = "#c9c4b4",
  steel = "#465657";
type Storey = Exclude<Floor, 0>;
type Span = [left: number, right: number, back: number, front: number];

// Coordinates are relative to the same plinth as the façade. Split the floor
// around each well rather than putting an invisible staircase through a slab.
export function slab(
  c: Campus,
  level: Storey,
  y: number,
  [l, r, b, f]: Span,
  paint = stone,
  thickness = 0.24,
  platform = false,
) {
  const x = (l + r) / 2,
    z = (b + f) / 2;
  c.box(x, y - thickness / 2, z, r - l, thickness, f - b, paint);
  walks(c).landing(c, x, z, r - l, f - b, c.base! + y, level, platform);
}

export function partition(
  c: Campus,
  [l, r, b, f]: Span,
  bottom: number,
  top: number,
  paint: string,
) {
  const x = (l + r) / 2,
    z = (b + f) / 2;
  c.box(x, (bottom + top) / 2, z, r - l, top - bottom, f - b, paint);
  walks(c).wall(c, x, z, r - l, f - b, c.base! + bottom, c.base! + top);
}

export function rail(c: Campus, y: number, u: number, v: number, length: number, across = false) {
  const w = across ? length : 0.082,
    d = across ? 0.082 : length;
  walks(c).wall(c, u, v, w, d, c.base! + y - 0.06, c.base! + y + 1.06);
  for (const h of [0.17, 0.51, 0.94, 1.02])
    c.box(u, y + h, v, w, h === 1.02 ? 0.087 : 0.042, d, h === 1.02 ? oak : steel);
  const count = Math.ceil(length / 0.99);
  for (let i = 0; i <= count; i++) {
    const a = length * (i / count - 0.5);
    c.box(u + (across ? a : 0), y + 0.49, v + (across ? 0 : a), 0.056, 1, 0.056, steel);
  }
}

// A positive run faces the back of the hall, a return faces the front.
// Reverse the local frame for both the physical treads and the guard rails.
export function stairFlight(
  c: Campus,
  level: Storey,
  u: number,
  foot: number,
  end: number,
  width: number,
  bottom: number,
  top: number,
  count: number,
  enclose = level === 1,
) {
  const { ox, oz, axis, base } = c;
  const origin = c.project(u, foot);
  c.place(origin.x, origin.z, axis + (end > foot ? Math.PI : 0));
  const length = Math.abs(foot - end),
    run = length / count,
    rise = (top - bottom) / count;
  const stairs = walks(c);
  stairs.flight(c, 0, 0, width, run, count, base! + top, rise, level);
  for (let i = 0; i < count; i++) {
    const z = -(i + 0.5) * run,
      h = bottom + (i + 1) * rise;
    c.box(0, h - 0.12, z, width, 0.24, run + 0.001, i % 2 ? "#b8b4aa" : "#c3bfb5");
    c.box(0, h - 0.022, z + run / 2 - 0.03, width, 0.048, 0.065, "#edd7a1");
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.07);
      if (i % 3 === 0 || i === count - 1) c.box(x, h + 0.44, z, 0.057, 0.99, 0.057, steel);
      c.box(x, h + 0.034, z, 0.134, 0.095, run + 0.002, "#8b8980");
    }
  }
  const slope = Math.atan2(top - bottom, length),
    span = Math.hypot(length, top - bottom),
    mid = (bottom + top) / 2;
  c.box(0, mid - 0.204, -length / 2, width, 0.19, span, "#ded9ca", 0, 0, slope);
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.07);
    for (const h of [0.43, 0.81, 1.015])
      c.box(
        x,
        mid + h,
        -length / 2,
        0.08,
        h > 1 ? 0.087 : 0.047,
        span,
        h > 1 ? oak : steel,
        0,
        0,
        slope,
      );
    stairs.wall(c, x, -length / 2, 0.13, length - 0.04, base! + bottom, base! + top + 1.05);
  }
  // Enclose the space below the first flight. Leave the 1F passage under
  // the elevated 2F–3F staircase unobstructed.
  if (enclose) {
    for (const s of [-1, 1])
      for (let j = 0; j < count; j++) {
        const h = (j + 1) * rise;
        c.box(s * (width / 2 - 0.13), bottom + h / 2, -(j + 0.5) * run, 0.18, h, run, "#b9b2a0");
      }
    partition(c, [-width / 2, width / 2, -length, -length + 0.12], bottom, top - 0.24, "#b9b2a0");
  }
  c.place(ox, oz, axis);
}
