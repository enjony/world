import * as T from "three";
import type { Campus } from "./campus";
import { bays, courses, podium, seatPoint, sections, stand, taper } from "./shangxian";

type Point = [number, number, number];

// Build one indexed mesh per stone finish. Reusing a translated box for
// each course would give the inner and outer bends the same radius.
export function stoneCourses(c: Campus) {
  const { top, landing } = stand;
  const batches = new Map<string, { vertices: number[]; indices: number[] }>();
  function quad(a: Point, b: Point, d: Point, e: Point, tone: string) {
    let batch = batches.get(tone);
    if (!batch) {
      batch = { vertices: [], indices: [] };
      batches.set(tone, batch);
    }
    const i = batch.vertices.length / 3;
    batch.vertices.push(...a, ...b, ...d, ...e);
    batch.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function point(station: number, depth: number, height: number): Point {
    const p = seatPoint(station, depth);
    return [p.x, taper(station) * height, p.z];
  }

  for (const { a, b, kind } of bays) {
    const cuts = [a, ...sections.map(([s]) => s).filter((s) => s > a && s < b), b];
    const rows = courses(kind);
    const aisle = rows.length === stand.steps;
    function strip(back: number, front: number, h: number, tone: string, lip: boolean) {
      for (let i = 1; i < cuts.length; i++) {
        const left = cuts[i - 1]!,
          right = cuts[i]!;
        const A = point(left, back, h),
          B = point(left, front, h);
        const C = point(right, front, h),
          D = point(right, back, h);
        const a0 = point(left, back, 0),
          b0 = point(left, front, 0);
        const c0 = point(right, front, 0),
          d0 = point(right, back, 0);
        quad(A, B, C, D, tone);
        if (lip) {
          const p = point(left, front, h - 0.048),
            q = point(right, front, h - 0.048);
          quad(b0, c0, q, p, tone);
          quad(p, q, C, B, aisle ? "#e3d8c6" : "#d6cdbb");
        } else quad(b0, c0, C, B, tone);
        if (back === 0) quad(d0, a0, A, D, tone);
        if (i === 1) quad(a0, b0, B, A, tone);
        if (i === cuts.length - 1) quad(c0, d0, D, C, tone);
      }
    }
    strip(0, landing, top, "#b6ab99", false);
    for (const [i, { back, height, depth }] of rows.entries()) {
      if (kind === "podium" && i < podium.steps) continue;
      strip(
        back,
        back + depth,
        height,
        aisle ? "#cfc4b2" : i % 4 === 2 ? "#b0a79c" : "#c2b7a7",
        kind !== "end",
      );
    }
  }
  for (const [color, { vertices, indices }] of batches) {
    const mesh = new T.BufferGeometry();
    mesh.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    c.add(mesh, 0, 0, 0, 1, 1, 1, color);
  }
}
