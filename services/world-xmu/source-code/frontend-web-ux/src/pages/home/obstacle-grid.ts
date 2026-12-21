import type { Obstacle } from "./game";

// The gate and the full campus build separate, append-only lists of static
// obstacles. Key by the list so the staged index travels with the district.
// Moving buses use their own current poses and must never enter this grid.
type Index = { count: number; cells: Map<number, Obstacle[]> };
const indexes = new WeakMap<readonly Obstacle[], Index>();
const cell = (metres: number) => Math.floor(metres / 32);
const key = (x: number, z: number) => x * 8192 + z;
const empty: readonly Obstacle[] = [];
const margin = 8;

export function nearbyObstacles(items: readonly Obstacle[], x: number, z: number, radius: number) {
  // The margin covers the camera, vehicles, landing checks and tree placement.
  // Oversized queries retain the original full scan.
  if (radius > margin) return items;
  let index = indexes.get(items);
  if (!index || index.count > items.length) {
    index = { count: 0, cells: new Map() };
    indexes.set(items, index);
  }
  // Index only new static objects, including furniture added after a GLB loads.
  for (; index.count < items.length; index.count++) {
    const b = items[index.count]!;
    // Leave an extra millimetre for rounding at exact grid boundaries.
    const w = b.w / 2 + margin + 0.001,
      d = b.d / 2 + margin + 0.001;
    for (let i = cell(b.x - w); i <= cell(b.x + w); i++)
      for (let j = cell(b.z - d); j <= cell(b.z + d); j++) {
        const id = key(i, j);
        const list = index.cells.get(id);
        if (list) list.push(b);
        else index.cells.set(id, [b]);
      }
  }
  return index.cells.get(key(cell(x), cell(z))) ?? empty;
}
