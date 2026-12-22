import type { Batch } from "../mesh";
import type { Vec } from "../geography";
import { elevation, type Cell } from "./survey";

// Road vertices must follow the same planes as the collision surface. Splitting
// only along the centreline still buries the uphill half of a bend. Split the
// entire strip along the X, Z and X+Z edges of the 64 m terrain triangles.
type Axis = 0 | 2 | 3;
function level(a: Vec, axis: Axis) {
  return axis === 3 ? a[0] + a[2] : a[axis];
}
function split(vertices: Vec[], axis: Axis, border: number): Vec[][] {
  const low: Vec[] = [],
    high: Vec[] = [];
  let prev = vertices[vertices.length - 1]!;
  let a = level(prev, axis) - border;
  for (const next of vertices) {
    const b = level(next, axis) - border;
    if (a * b < 0) {
      const t = a / (a - b);
      const p: Vec = [prev[0] + (next[0] - prev[0]) * t, 0, prev[2] + (next[2] - prev[2]) * t];
      low.push(p);
      high.push(p);
    }
    if (b <= 0) low.push(next);
    if (b >= 0) high.push(next);
    prev = next;
    a = b;
  }
  return [low, high].filter((r) => r.length > 2);
}
export function conform(batch: Batch, cell: Cell, strip: Vec[], height: number, color: number) {
  let polygons = [strip];
  for (const axis of [0, 2, 3] as const) {
    const values = strip.map((p) => level(p, axis));
    const last = Math.max(...values);
    for (let line = (Math.floor(Math.min(...values) / 64) + 1) * 64; line < last; line += 64)
      polygons = polygons.flatMap((r) => split(r, axis, line));
  }
  for (const polygon of polygons) {
    for (const p of polygon) p[1] = elevation(cell, p[0], p[2]) + height;
    const a = polygon[0]!;
    for (let i = 2; i < polygon.length; i++) {
      const b = polygon[i - 1]!,
        c = polygon[i]!;
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if (Math.abs(up) < 1e-8) continue;
      if (up > 0) batch.tri(a, b, c, color);
      else batch.tri(a, c, b, color);
    }
  }
}
