import { stepsAtDam } from "./reservoir-path";
import { isFootpath, surfaceRoads } from "./paving";
import { perimeterLines } from "./perimeter-lines";
import { elevation, inside, type Outline } from "./geography";
import { steppedPaths } from "./heightmap";
import { terrainHeight } from "./relief";

export type Station = { x: number; z: number; y: number; s: number };
export type Slope = {
  part: number;
  id: number;
  steps: boolean;
  walkOnly: boolean;
  area: string;
  points: Station[];
  grades: number[];
  rise: number;
  length: number;
  peak: number;
  small: boolean;
};

// The mesh spacing is 4 m. A roughly 10 m moving direction reveals short
// grades without treating the diagonal of a single triangle as a new hill.
// Keep both ends and spread the remainder instead of creating a tiny final bin.
export function sampleRoad(path: Outline, upperWalk = false) {
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i]!,
      [u, v] = path[i - 1]!;
    lengths.push(lengths[i - 1]! + Math.hypot(x - u, z - v));
  }
  const length = lengths.at(-1)!;
  if (!length) return [];
  const n = Math.max(1, Math.round(length / 10));
  const points: Station[] = [];
  let edge = 1;
  for (let i = 0; i <= n; i++) {
    const s = length * (i / n);
    while (edge < path.length - 1 && (lengths[edge]! < s || lengths[edge] === lengths[edge - 1]))
      edge++;
    const [x, z] = path[edge - 1]!,
      [u, v] = path[edge]!;
    const segment = lengths[edge]! - lengths[edge - 1]!;
    const t = segment ? (s - lengths[edge - 1]!) / segment : 0;
    const px = x + t * (u - x),
      pz = z + t * (v - z);
    const land = terrainHeight(px, pz);
    // The walkway passes above the soil behind the stands.
    points.push({ s, x: px, z: pz, y: upperWalk ? land + elevation(px, pz, land) : land });
  }
  return points;
}

export function grade(a: Station, b: Station) {
  return (100 * (b.y - a.y)) / (b.s - a.s);
}

function direction(percent: number) {
  return Math.abs(percent) < 3 ? 0 : Math.sign(percent);
}

// Close the short gate gaps in the scene boundary for statistics only.
// Keep the terrain estimate outside campus visible without counting city
// streets as campus slopes. This is a game boundary, not a property survey.
const chain = (i: number) => perimeterLines[i]!.points;
const regions: [string, Outline][] = [
  ["思明", [...chain(0), ...chain(1)]],
  ["海滨", [...chain(2), ...chain(3)]],
  ["海韵", [...chain(4), ...chain(5)]],
  [
    "学生公寓",
    [...chain(6), ...chain(7), ...chain(8), ...chain(10).slice().reverse(), ...chain(9).slice(19)],
  ],
  ["教工区", chain(9)],
];
function region(points: Station[]) {
  const mid = (points.length - 1) * 0.5;
  const a = points[Math.floor(mid)]!,
    b = points[Math.ceil(mid)]!;
  return (
    regions.find(([, ring]) => inside(ring, (a.x + b.x) * 0.5, (a.z + b.z) * 0.5))?.[0] ?? "周边"
  );
}

// Preserve separate road parts, even where OSM splits a way at a crossing.
// Bridges and the lower tunnel have their own decks. Sampling the terrain
// beneath/above them would create fictitious ramps.
export function surveySlopes() {
  const slopes: Slope[] = [];
  surfaceRoads.forEach(([id, width, bridge, path], part) => {
    if (bridge || id === 151338217) return;
    const samples = sampleRoad(path, id === 425103825);
    // The last part of the west shore walk climbs the eight modelled
    // dam treads. Its OSM footway tag applies to the entire lakeside path.
    const stairSection = (p: Station, q: Station) =>
      steppedPaths.has(id) ||
      (id === 152570609 &&
        Math.hypot((p.x + q.x) / 2 - stepsAtDam.x, (p.z + q.z) / 2 - stepsAtDam.z) <
          stepsAtDam.first + stepsAtDam.count * stepsAtDam.run);
    let first = 0;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1]!,
        b = samples[i]!,
        c = samples[i + 1];
      const steps = stairSection(a, b);
      if (c && steps === stairSection(b, c) && direction(grade(a, b)) === direction(grade(b, c)))
        continue;
      const points = samples.slice(first, i + 1);
      const grades = points.slice(1).map((p, j) => grade(points[j]!, p));
      const peak = Math.max(...grades.map(Math.abs));
      const rise = b.y - points[0]!.y;
      const length = b.s - points[0]!.s;
      const small = !steps && peak >= 3 && Math.abs(rise) >= 0.5 && Math.abs(rise) < 5;
      slopes.push({
        id,
        part,
        steps,
        walkOnly: steps || isFootpath(id, width),
        area: region(points),
        points,
        grades,
        peak,
        rise,
        length,
        small,
      });
      first = i;
    }
  });
  return slopes;
}

// Each profile reads from the low end. Roads may have been digitized in
// either direction. The heading at the foot follows the first bend.
export function uphill(slope: Slope) {
  const points = slope.rise < 0 ? slope.points.slice().reverse() : slope.points;
  const [a, b] = points as [Station, Station, ...Station[]];
  const yaw = Math.atan2(b.x - a.x, a.z - b.z);
  return { points, yaw, foot: a, top: points.at(-1)! };
}
