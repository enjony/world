import type { Campus } from "./campus";
import { type Pair, map } from "./geography";
import { GradedPaving } from "./graded-paving";
import { inGateApproach } from "./gate-clearance";
import { steppedPaths } from "./heightmap";
import { crossesRoad } from "./paving";
import { graded } from "./relief";
import { drives } from "./road-markings";

// Keep the existing raised walks, steps, plazas, slip roads and turns.
// Straight sections following the mapped Furong and Jiageng paths get
// edge courses. The texture under intersections remains uninterrupted.
const paths = new Set([
  152570627, 300460808, 300460809, 300460810, 300460812, 301006865, 301007287, 301007739, 301007744,
  301009147, 425103823,
]);
const lanes = new Set([
  151338203, 151338229, 151338238, 152570631, 155228883, 300925940, 301009264, 425103822,
]);
export function campusPaving(c: Campus) {
  const sections = new Map<number, GradedPaving>();
  for (const [id, width, bridge, points] of map.roads) {
    const style = paths.has(id) ? 1 : drives.has(id) ? 2 : lanes.has(id) ? 3 : undefined;
    if (!style || bridge || graded.has(id) || steppedPaths.has(id)) continue;
    let offset = 0;
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1]!,
        [u, v] = points[i]!,
        dx = u - x,
        dz = v - z;
      const length = Math.hypot(dx, dz),
        phase = offset;
      offset += length;
      if (length < 1.25) continue;
      const ax = dx / length,
        az = dz / length;
      const p = (s: number, t: number): Pair => [x + ax * s - az * t, z + az * s + ax * t];
      const half = width / 2;
      const n = Math.ceil(length / 1.15);
      let begin = -1;
      for (let k = 0; k <= n; k++) {
        const [a, b] = p(((k + 0.5) * length) / n, 0);
        const ok =
          k < n &&
          a > -1155 &&
          a < 15 &&
          b > -563 &&
          b < 185 &&
          !inGateApproach({ x: a, z: b }, 10) &&
          !crossesRoad(a, b, id, style === 1 ? 0.68 : half + 0.61) &&
          Math.hypot(a + 493.5, b + 98.7) > 12 + half &&
          Math.hypot(a + 810.2, b + 106.2) > 17;
        if (ok && begin < 0) begin = k;
        if (ok || begin < 0) continue;
        const start = (begin * length) / n,
          end = (k * length) / n;
        begin = -1;
        if (end - start < (style === 1 ? 1.45 : 6)) continue;
        const cell = Math.floor(a / 128) * 1024 + Math.floor(b / 128);
        let batch = sections.get(cell);
        if (!batch) sections.set(cell, (batch = new GradedPaving(c)));
        batch.strip(
          [p(start, -half), p(start, half), p(end, half), p(end, -half)],
          x,
          z,
          Math.atan2(-dz, dx),
          width,
          phase,
          style,
        );
      }
    }
  }
  for (const p of sections.values()) p.finish();
}
