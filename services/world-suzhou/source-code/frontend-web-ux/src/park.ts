import park from "../../../data/survey/garden.json" with { type: "json" };
import { bridges, closest, inside, transform, type Point, type Lot } from "./geography";
export const ponds = park.ponds as Point[][][];
type Path = [number, number, Point[]];
const measured = park.paths as Path[];
export const outline = park.outline as Point[];
// The surveyed centre of 别有洞天 sits across the north–south path. Place
// its opening at the last point of the west approach in both map and scene.
const door = measured.find(([id]) => id === 508113023)![2].at(-1)!;
export const halls: Lot[] = (
  park.halls as [string, number, number, number, number, number, number][]
).map(([name, id, x, z, width, depth, angle]) => ({
  name,
  id,
  x: id === 508113065 ? door[0] : x,
  z: id === 508113065 ? door[1] : z,
  width,
  depth,
  angle,
  height: width > 11 ? 4.1 : 3.25,
}));

// Preserve the survey and its junctions. Short local approaches line the
// paving up with the built doors and rail ends. The atlas, mesh, planting
// and collision surface all consume this same set of adjusted paths.
function hallPoint(id: number, u: number, v = 0, turn = 0) {
  const h = halls.find((h) => h.id === id)!;
  return transform(h.x, h.z, h.angle + turn, u, v);
}
const westFork: Point = [-625.15, -1227.4];
function approach(id: number, line: Point[]): Point[] {
  switch (id) {
    case 508112980: {
      // Turn outside Xiaofeihong's west parapet, then enter along its axis.
      const b = bridges.find((b) => b.id === 485084818)!;
      const foot = (out: number, side = 0) =>
        transform(b.x, b.z, b.axis, -b.length / 2 - out, side);
      return [...line.slice(0, 3), foot(1.3, -2), foot(0.78, -0.6), foot(0.5), line.at(-1)!];
    }
    // The two square pavilions have open sides between alternating screens.
    case 508112908:
    case 508112991: {
      const through = id === 508112908;
      const gate = (r: number) =>
        hallPoint(through ? 508112940 : 485084799, r, 0, (3 * Math.PI) / 4);
      return through
        ? [line[0]!, gate(2.7), gate(-2.7), ...line.slice(2)]
        : [gate(1.5), gate(3.35), ...line.slice(1)];
    }
    case 508112978: // 倚虹亭 eastern corner
      return [...line.slice(0, 4), [-467.48, -1276.62], ...line.slice(5)];
    // Approach the paired halls through their open bays. The two western
    // paths meet inside, past the solid posts between the buildings.
    case 508113023:
      return [line[0]!, hallPoint(508113068, -6.7), hallPoint(508113068, -9.3), ...line.slice(1)];
    case 508113024:
      return [westFork, hallPoint(508113027, 9.68), hallPoint(508113027, 6.6), line.at(-1)!];
    case 508113025:
      return [line[0]!, hallPoint(508113068, 9.18), hallPoint(508113068, 6.43), line.at(-1)!];
    case 508113026:
      return [...line.slice(0, 2), westFork, ...line.slice(3)];
    case 508113032: // Skirt both southern corner posts of 浮翠阁.
      return [
        ...line.slice(0, 14),
        [-628.74, -1269.65],
        [-630.18, -1268.76],
        line[15]!,
        [-634.5, -1267.6],
        [-636.89, -1267.53],
        ...line.slice(17),
      ];
    case 839253762: // Land between the two easternmost pillars of 见山阁.
      return [hallPoint(485084793, -4.59, 3.08), hallPoint(485084793, -4.59, 4.94), line.at(-1)!];
    default:
      return line;
  }
}
export const paths: Path[] = measured.map(([id, bridge, line]) => [id, bridge, approach(id, line)]);
export function inPond(x: number, z: number) {
  return ponds.some(
    ([hull, ...holes]) => inside(x, z, hull!) && !holes.some((h) => inside(x, z, h)),
  );
}

// A small static segment index is shared by planting, water edges and
// foot support. Query the cells touched by the radius, even at corners.
const bucket = (x: number, z: number) => x + z * 1024;
const trails = new Map<number, [Point, Point][]>();
const cell = (x: number) => Math.floor(x / 8);
for (const [, , line] of paths)
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!,
      b = line[i]!;
    for (let u = cell(Math.min(a[0], b[0])); u <= cell(Math.max(a[0], b[0])); u++)
      for (let v = cell(Math.min(a[1], b[1])); v <= cell(Math.max(a[1], b[1])); v++) {
        const key = bucket(u, v);
        if (!trails.has(key)) trails.set(key, []);
        trails.get(key)!.push([a, b]);
      }
  }
export function onPath(x: number, z: number, r: number) {
  for (let u = cell(x - r); u <= cell(x + r); u++)
    for (let v = cell(z - r); v <= cell(z + r); v++) {
      const near = trails.get(bucket(u, v));
      if (near?.some(([a, b]) => closest(x, z, a, b) < r)) return true;
    }
  return false;
}
