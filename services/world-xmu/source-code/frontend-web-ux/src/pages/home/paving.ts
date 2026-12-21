import { shuttleLots } from "./transit-lots";
import { map, distanceToSegment, inside, type Pair } from "./geography";
import { eastPaths } from "./east-plan";
import { artsApproach } from "./haibin-plan";
import { gatePaths } from "./gate-paving";

type RoadEdge = { a: Pair; b: Pair; width: number; id: number };
const cells = new Map<number, RoadEdge[]>();
const cell = (n: number) => Math.floor(n / 32);
const key = (x: number, z: number) => x * 256 + z;

// One inventory for the terrain paint, pedestrian contact, vegetation mask
// and junction cutouts. The synthetic links are not OSM way IDs.
export const surfaceRoads: typeof map.roads = [
  ...map.roads,
  ...gatePaths,
  artsApproach,
  ...eastPaths.map((p, i): (typeof map.roads)[number] => [-201 - i, 7.5, 0, p]),
];
// Depot hardstanding is not an additional campus road in the slope survey.
export const paving: typeof map.roads = [
  ...surfaceRoads,
  ...shuttleLots.map((path, i): (typeof map.roads)[number] => [
    -401 - i,
    i === 0 ? 9 : 7.2,
    0,
    path,
  ]),
];

for (const [id, width, bridge, path] of paving) {
  if (bridge) continue;
  const margin = width / 2 + 3;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!;
    const segment = { a, b, width, id };
    const toX = cell(Math.max(a[0], b[0]) + margin);
    const toZ = cell(Math.max(a[1], b[1]) + margin);
    for (let x = cell(Math.min(a[0], b[0]) - margin); x <= toX; x++) {
      for (let z = cell(Math.min(a[1], b[1]) - margin); z <= toZ; z++) {
        const index = key(x, z);
        if (!cells.has(index)) cells.set(index, []);
        cells.get(index)!.push(segment);
      }
    }
  }
}

export function crossesRoad(x: number, z: number, except: number, margin: number) {
  return cells
    .get(key(cell(x), cell(z)))
    ?.some(
      ({ id, width, a, b }) =>
        id !== except && width >= 4 && distanceToSegment(x, z, a, b) < width * 0.5 + margin,
    );
}

export function isFootpath(id: number, width: number) {
  return (
    width < 4 ||
    (id < 0 && width < 5) ||
    id === 127162237 ||
    id === 1319649931 ||
    id === 1444709496 ||
    id === 1444709498
  );
}

export function surfaceHeight(x: number, z: number) {
  const roads = cells.get(key(cell(x), cell(z)));
  let height = -0.062;
  if (roads)
    for (const { id, width, a, b } of roads) {
      const edge = distanceToSegment(x, z, a, b) - width * 0.5;
      if (edge < 1)
        height = Math.max(height, isFootpath(id, width) ? -0.03 : edge <= 0 ? 0.002 : -0.015);
    }
  if (Math.hypot(x + 1172, z + 313) < 15) return 0.024;
  if (Math.hypot(x + 493.5, z + 98.7) < 11) return 0.031;
  if (map.fields.some(([, p]) => inside(p, x, z)))
    return x < -900 && z > -160 && z < -26 ? 0.03 : 0.012;
  if (z > 100 && map.sand.some((p) => inside(p, x, z))) return Math.max(height, -0.04);
  return height;
}
