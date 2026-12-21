import { hallSurface } from "./fengyu-plan";
import { porticoSurface } from "./college-steps";
import { canteenSurface } from "./nanguang-plan";
import type { Campus } from "./campus";
import { map, distanceToSegment } from "./geography";
import { steppedPaths } from "./heightmap";
import { terrainHeight } from "./relief";

// Trace each mapped flight along its own centreline. Bound the rise in a
// single step and keep the shallow landing slabs level across the path.
const ridgeStairs = new Set([301007738, 301007740, 301007743, 301007744, 151338236, 425104201]);

function flights() {
  return map.roads.flatMap(([id, width, , path]) => {
    if (!steppedPaths.has(id)) return [];
    return path.slice(1).map(([x1, z1], index) => {
      const [x0, z0] = path[index]!;
      const span = Math.hypot(x1 - x0, z1 - z0);
      const ux = (x1 - x0) / span,
        uz = (z1 - z0) / span;
      // Some end nodes miss a junction by a few decimetres, or meet
      // the middle of a segment. Trim both outer corners at the kerb,
      // including side steps that meet another pedestrian path.
      const junctions = map.roads.flatMap(([way, w, bridge, points]) =>
        bridge || steppedPaths.has(way) || way === 151338217
          ? []
          : points.slice(1).flatMap((b, j) => {
              const a = points[j]!;
              return Math.min(distanceToSegment(x0, z0, a, b), distanceToSegment(x1, z1, a, b)) <=
                w / 2
                ? [{ a, b, radius: w / 2 }]
                : [];
            }),
      );
      function trim(start: number, direction: number) {
        let offset = 0;
        while (offset < span / 2) {
          const d = start + direction * offset;
          const overlap = junctions.some(({ a, b, radius }) =>
            [-width / 2, 0, width / 2].some(
              (side) =>
                distanceToSegment(x0 + d * ux - side * uz, z0 + d * uz + side * ux, a, b) < radius,
            ),
          );
          if (!overlap) break;
          offset += 0.05;
        }
        return offset;
      }
      const from = trim(0, 1),
        to = span - trim(span, -1);
      const x = x0 + from * ux,
        z = z0 + from * uz,
        length = to - from;
      const count = Math.max(1, Math.ceil(length / 0.43)),
        run = length / count;
      const tops = Array.from({ length: count }, (_, i) => {
        let high = -Infinity;
        // Include the uphill corners. The tread must cover the highest
        // point of the base triangles without projecting like a shelf.
        for (const d of [i * run, (i + 1) * run])
          for (const side of [-width / 2, 0, width / 2])
            high = Math.max(high, terrainHeight(x + d * ux - side * uz, z + d * uz + side * ux));
        return high + 0.014;
      });
      // On the surveyed ridge, join adjacent short paving samples into
      // stone courses. A shallow section becomes a longer landing. Round
      // upwards to leave the cut soil below the tread at all six corners.
      const ridge = ridgeStairs.has(id);
      if (ridge) {
        const low = Math.min(...tops),
          high = Math.max(...tops);
        if (high - low > 0.13) {
          const rise = (high - low) / Math.ceil((high - low) / 0.138);
          for (let i = 0; i < tops.length; i++)
            tops[i] = low + Math.ceil((tops[i]! - low) / rise - 1e-7) * rise;
        }
      }
      return {
        ridge,
        id,
        x,
        z,
        ux,
        uz,
        length,
        width,
        run,
        tops,
        minX: Math.min(x, x1) - width / 2,
        maxX: Math.max(x, x1) + width / 2,
        minZ: Math.min(z, z1) - width / 2,
        maxZ: Math.max(z, z1) + width / 2,
      };
    });
  });
}

export const stairFlights = flights();

export function stairSurface(x: number, z: number, base: number) {
  let highest = porticoSurface(x, z, canteenSurface(x, z, hallSurface(x, z, base)), terrainHeight);
  for (const f of stairFlights) {
    if (x < f.minX || x > f.maxX || z < f.minZ || z > f.maxZ) continue;
    const dx = x - f.x,
      dz = z - f.z;
    if (Math.abs(dz * f.ux - dx * f.uz) > f.width / 2) continue;
    const t = dx * f.ux + dz * f.uz;
    // A restored end node and a foot approaching it must select the
    // same slab even if the projection is a few ulps outside the span.
    if (t < -1e-7 || t > f.length + 1e-7) continue;
    highest = Math.max(
      highest,
      f.tops[Math.min(f.tops.length - 1, Math.max(0, Math.floor(t / f.run)))]!,
    );
  }
  return highest;
}

export function buildStairs(c: Campus) {
  for (const f of stairFlights) {
    c.place(f.x, f.z, Math.atan2(-f.uz, f.ux));
    const uphill = f.tops[0]! < f.tops.at(-1)!;
    for (let i = 0; i < f.tops.length; ) {
      let end = i + 1;
      const level = f.tops[i]!;
      while (end < f.tops.length && f.tops[end] === level) end++;
      c.base = level;
      const x = (i + end) * 0.5 * f.run,
        run = (end - i) * f.run;
      const edge = uphill ? x - run / 2 + 0.023 : x + run / 2 - 0.023;
      c.box(x, -0.32, 0, run + 0.002, 0.64, f.width, i % 3 === 0 ? "#b6aea2" : "#bfb6a9");
      c.box(edge, 0.002, 0, 0.044, 0.009, f.width - 0.054, "#e3d7c2");
      if (f.ridge)
        for (const side of [-1, 1])
          c.box(x, -0.234, side * (f.width / 2 + 0.072), run + 0.002, 0.61, 0.15, "#9b9688");
      i = end;
    }
  }
  c.base = undefined;
  c.place();
}
