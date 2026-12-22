import { avenue, lerp, nearLine, survey, transform, type Point } from "./geography";
import { Batch, distance, frame } from "./mesh";
import { Rock } from "./finishes";

// The mapped centre of Xihu Road extends past the junction to the footpath.
// Leave the recorded line untouched. Paving and paint end at different points.
export function roadbed(path: Point[]) {
  return path === survey.xihu || path === survey.jiefang ? path.slice(1) : path;
}

// Distance along each road, excluding stop lines, junctions and crossings.
export function paintedRuns(path: Point[]) {
  const road = roadbed(path);
  const cuts: [number, number][] = [];
  let length = 0;
  const points = road.map((p, i) => {
    if (i) length += distance(p, road[i - 1]!);
    if (p === survey.xihu[1] || p === survey.jiefang[1]) cuts.push([length - 19.4, length + 19.4]);
    if (
      path === survey.avenue &&
      streets.some((street) => p[0] === street[1]![0] && p[1] === street[1]![1])
    )
      cuts.push([length - 18.3, length + 18.3]);
    if (path === survey.wuyi && p[0] === 318.7) cuts.push([length - 5.5, length + 5.5]);
    return length;
  });
  function pointAt(s: number): Point {
    if (s <= 0) return road[0]!;
    if (s >= length) return road.at(-1)!;
    const i = points.findIndex((t) => t >= s);
    const u = (s - points[i - 1]!) / (points[i]! - points[i - 1]!);
    const a = road[i - 1]!,
      b = road[i]!;
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  }
  const paths: Point[][] = [];
  let start = 0;
  for (const [end, next] of [...cuts, [length, length] as const]) {
    if (end > start)
      paths.push([
        pointAt(start),
        ...road.filter((_, i) => points[i]! > start && points[i]! < end),
        pointAt(end),
      ]);
    start = Math.max(start, next);
  }
  return paths;
}

const streets = [survey.xihu, survey.jiefang];
export const crossings = streets.flatMap((path) => {
  const [x, z] = path[1]!,
    [u, v] = path[2]!;
  const a = Math.atan2(v - z, u - x);
  const [e, s] = transform(x, z, a, 16.2, 0);
  const northSouth = [-14.6, 14.6].map((delta) => ({
    x: avenue(z + delta),
    z: z + delta,
    angle: Math.atan2(2, avenue(z + delta + 1) - avenue(z + delta - 1)),
    width: 19.5,
  }));
  return [...northSouth, { x: e, z: s, angle: a, width: path === survey.xihu ? 12 : 14.2 }];
});
export const signals = crossings.flatMap(({ x, z, angle, width }) =>
  [-1, 1].map((dir) => {
    const [u, v] = transform(x, z, angle, dir * 2.8, dir * (width / 2 + 1.08));
    return { x: u, z: v, angle: angle + (dir > 0 ? Math.PI : 0) };
  }),
);
export function markings(b: Batch) {
  const ivory = 0xede9d8;
  b.surface = 0;
  for (const { x, z, angle, width } of crossings) {
    const { box } = frame(b, x, z, angle);
    const n = Math.floor((width - 0.82) / 0.89);
    for (let i = 0; i < n; i++) box(0, 0.033, (i - (n - 1) / 2) * 0.89, 4.62, 0.012, 0.455, ivory);
    for (const k of [-1, 1])
      box(-k * 3.45, 0.033, k * width * 0.25, 0.327, 0.012, width * 0.462, ivory);
  }
  for (const { x, z, angle } of signals) {
    const { box } = frame(b, x, z, angle);
    b.surface = Rock;
    b.pole(x, 0.01, z, 0.228, 0.4, 0x918f86, 8, 0.206);
    b.surface = 0;
    b.pole(x, 0.4, z, 0.078, 2.79, 0x414948, 8, 0.062);
    box(0, 2.69, 0.127, 0.418, 1.044, 0.263, 0x303537);
    for (const side of [-1, 1]) box(side * 0.181, 2.75, 0.283, 0.038, 0.916, 0.205, 0x222621);
    for (const k of [-1, 1]) {
      const y = 2.69 + 0.225 * k;
      box(0, y + 0.192, 0.311, 0.346, 0.049, 0.229, 0x363833);
      const tint = k === 1 ? 0x522620 : 0x74c592;
      box(0, y + 0.079, 0.268, 0.057, 0.064, 0.046, tint);
      box(0, y - 0.004, 0.269, 0.076, 0.105, 0.046, tint);
      for (const j of [-1, 1]) box(j * 0.051, y - 0.105, 0.268, 0.031, 0.109, 0.043, tint);
    }
  }
}

// Street lights and narrow curb returns terminate at paths and junctions.
export const lamps: Point[] = [];
for (let z = -968; z < 348; z += 32.5) {
  for (const s of [-1, 1]) {
    const x = avenue(z) + s * 10.41;
    if (streets.some((path) => nearLine(x, z, path, 21)) || nearLine(x, z, survey.pozi, 13))
      continue;
    if (Math.abs(z) < 32 || (s < 0 && z < -750)) continue;
    lamps.push([x, z]);
  }
}
export function lighting(b: Batch) {
  for (const [x, z] of lamps) {
    const dir = x < avenue(z) ? 1 : -1;
    b.surface = 0;
    b.pole(x, 0.009, z, 0.206, 0.72, 0x484c46, 8, 0.158);
    b.pole(x, 0.717, z, 0.102, 7.68, 0x586465, 7, 0.066);
    b.beam([x, 7.48, z], [x + dir * 1.05, 8.47, z], 0.077, 0.077, 0x5a686b);
    b.beam([x, 8.37, z], [x + dir * 2.16, 8.62, z], 0.122, 0.115, 0x5a686b);
    b.box(x + dir * 2.43, 8.619, z, 0.996, 0.144, 0.398, 0x4b5150);
    b.box(x + dir * 2.43, 8.535, z, 0.868, 0.046, 0.312, 0xffe9ba);
  }
}
