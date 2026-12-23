import { spline } from "./landform";
import {
  along,
  checkpoint,
  distance,
  gate,
  local,
  offset,
  pose,
  type Point,
  type Pose,
} from "./survey";

// South drive. The gate is below the academic terrace. These stations
// include the projection change due to that drop, as do the rail returns.
const drive = spline(
  [
    [-150, 100.3],
    [-123, 107.86],
    [-102, 112.53],
    [-80, 115.97],
    [-62, 117.12],
    [-46, 117.21],
    [-34, 115.56],
    [-23, 112.68],
    [-11, 110.8],
    [0, 110.68],
    [12, 110.97],
    [21, 112.28],
    [30, 116.62],
    [40, 121.94],
    [50, 126.15],
    [60, 129.13],
    [77, 132.38],
    [106, 137.03],
    [137, 142.02],
    [150, 144.36],
  ].map(([x, z]) => pose(x!, z!)),
  false,
  2,
);

export function entranceDrive(original: Point[]) {
  return [...original.filter((p) => p.x < -151), ...drive, ...original.filter((p) => p.x > 151)];
}

function at(x: number): Pose {
  const i = drive.findIndex((q) => q.x >= x);
  const a = drive[i - 1]!,
    b = drive[i]!;
  return pose(x, a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x), along(a, b).yaw);
}

function stations(from: number, to: number) {
  return [at(from), ...drive.filter((q) => q.x > from && q.x < to).map((p) => at(p.x)), at(to)];
}

export const innerWalk = stations(-144, 144).map((f) => local(f, 0, -5.26));
// The short return at the west booth and the longer eastern row
// share the driveway curb. Use its actual tangent for each stall.
function row(from: number, to: number, spaces: number, occupied: number[]) {
  const limits = Array.from({ length: spaces + 1 }, (_, i) =>
    at(from + ((to - from) * i) / spaces),
  );
  const path = stations(from, to);
  const near = path.map((p) => local(p, 0, 3.54));
  const back = path.map((p) => local(p, 0, 8.77));
  const dividers = limits.map((f) => [local(f, 0, 3.64), local(f, 0, 8.71)]);
  const bays = limits.slice(1).map((p, i) => offset(at((p.x + limits[i]!.x) * 0.5), 0, 6.13));
  const cars = occupied.map((i) => offset(bays[i]!, 0, 0, i % 4 === 1 ? 0 : Math.PI));
  return { near, back, dividers, bays, cars };
}

export const gateRows = [
  row(-41.84, -23.23, 7, [0, 3, 6]),
  row(32.18, 61.24, 12, [0, 2, 4, 7, 11]),
  row(62.49, 100.96, 15, [0, 6, 9, 13]),
  row(102.26, 142.66, 16, [1, 4, 8, 14]),
];
export const gateCars = gateRows.flatMap((r) => r.cars);
export const railLines = [
  [
    pose(-checkpoint.wallEnd, gate.z),
    pose(-21.84, 131.28),
    pose(-44.81, 128.51),
    pose(-65.19, 125.28),
    pose(-91.21, 120.75),
    pose(-115.34, 115.09),
    pose(-144, 107.62),
  ],
  [
    pose(checkpoint.wallEnd, gate.z),
    pose(27.22, 135.54),
    pose(52.4, 139.42),
    pose(76.57, 143.22),
    pose(104, 147.83),
    pose(144, 154.36),
  ],
];
export const railSpans = railLines.flatMap((line) =>
  line.slice(1).map((end, i) => ({
    frame: along(line[i]!, end),
    length: distance(line[i]!, end),
  })),
);

// Remove only the old estimated planting inside this surveyed strip.
export function inDrive(p: Point) {
  if (p.x < -144 || p.x > 144) return false;
  const low = at(p.x).z;
  return p.z > low - 9.73 && p.z < low + (p.x > -41 ? 10.37 : 6.23);
}
export const drivePalms = [
  ...Array.from({ length: 20 }, (_, i) => local(at(-142 + 6.12 * i), 0, -7.88)),
  ...Array.from({ length: 20 }, (_, i) => local(at(20.5 + 6.36 * i), 0, -7.88)),
  ...Array.from({ length: 17 }, (_, i) => local(at(-141.46 + 6.09 * i), 0, 4.13)),
  ...Array.from({ length: 3 }, (_, i) => local(at(-38.9 + 6.56 * i), 0, 9.59)),
  ...Array.from({ length: 18 }, (_, i) => local(at(31.55 + 6.46 * i), 0, 9.52)),
];
