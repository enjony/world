import { gatePoint, gates } from "./gates";
import type { Outline, map } from "./geography";

// Estimated connections in gate-local metres, shared by the road surface,
// grass mask and curb cutouts. Negative IDs keep them separate from OSM.
// Match the South Gate and apartment links in Blender's shore.streets().
function path(id: string, points: Outline): Outline {
  const gate = gates.find((g) => g.id === id)!;
  return points.map(([u, v]) => {
    const { x, z } = gatePoint(gate, u, v);
    return [x, z];
  });
}
export const gatePaths: (typeof map.roads)[number][] = [
  [
    -101,
    15.6,
    0,
    path("south", [
      [0, 15.3],
      [0, 28.5],
    ]),
  ],
  [
    -102,
    4.2,
    0,
    path("south", [
      [0, -6.9],
      [0, -11.5],
      [8.5, -11.5],
    ]),
  ],
  [
    -103,
    4.6,
    0,
    path("apartments", [
      [0, -14],
      [0, -20.5],
      [-14, -20.5],
    ]),
  ],
];
