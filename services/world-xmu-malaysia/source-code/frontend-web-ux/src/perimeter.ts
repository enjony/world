import { ground, distance, local, inverse, smooth, type Point, type UV } from "./survey";
import { land, spline } from "./landform";

// Median centrelines at the ground datum. The southern carriageway falls
// 3.15 m below the academic terrace. Its controls include this correction.
// Each line runs from one roundabout centre to the next in survey order.
const roads: UV[][] = [
  [
    [340.7, 758.1],
    [341.6, 834],
    [346, 907.6],
    [350.1, 982.3],
    [362.8, 1051.1],
    [384.1, 1124.9],
    [415.6, 1196.4],
    [468.2, 1264.7],
    [531.2, 1329.6],
    [600.8, 1391.1],
    [670.1, 1448.4],
    [743.9, 1508.6],
    [817.5, 1569],
    [891.2, 1629.1],
    [965.8, 1690.7],
    [1041.1, 1748],
    [1121.5, 1807],
    [1192.4, 1863.8],
    [1271.4, 1920.5],
    [1358.4, 1975.9],
    [1446.7, 2030],
    [1533.6, 2082.3],
    [1621.7, 2136.3],
    [1709.5, 2190.4],
    [1790.6, 2241.5],
    [1879.8, 2295.3],
    [1960.8, 2351.6],
    [2044.8, 2407.3],
    [2134, 2461.2],
    [2221.2, 2514.7],
    [2304.1, 2565.6],
    [2391.7, 2619.3],
    [2479.3, 2673.1],
    [2563.5, 2728.5],
  ],
  [
    [2563.5, 2728.5],
    [2642.1, 2668.8],
    [2720.8, 2610.5],
    [2796.3, 2556],
    [2878.4, 2498.9],
    [2962, 2443.3],
    [3047.7, 2387.9],
    [3131, 2337.7],
    [3216, 2281.8],
    [3302, 2227.6],
    [3392, 2174.2],
    [3479.8, 2120.7],
    [3563.5, 2070.1],
    [3653.4, 2017.8],
    [3751.5, 1969.3],
    [3844.3, 1919.1],
    [3933.8, 1871.7],
    [4027.4, 1821.4],
    [4121.9, 1771.3],
    [4217.2, 1722],
    [4308.2, 1675.7],
    [4406.6, 1628.6],
    [4508.1, 1579.5],
  ],
  [
    [4508.1, 1579.5],
    [4352.7, 1486.2],
    [4199.6, 1394.6],
    [4048, 1304.1],
    [3892.8, 1211.3],
    [3741.7, 1121.2],
    [3586.2, 1028.3],
    [3435.4, 938.1],
    [3280, 845.2],
    [3129.1, 755.3],
    [2978.5, 665.1],
    [2822.9, 572.4],
    [2672.8, 481.7],
    [2520, 387.4],
    [2371.8, 295.8],
    [2219.5, 202.1],
    [2080, 111.9],
  ],
  [
    [2080, 111.9],
    [1878.6, 164.1],
    [1683.1, 211.5],
    [1489.7, 258.9],
    [1291.2, 307.4],
    [1099.7, 354.1],
    [909.7, 405.1],
    [732.1, 476.9],
    [590.9, 560.5],
    [461.5, 662.3],
    [340.7, 758.1],
  ],
];
export const ring = roads.map((line) =>
  spline(
    line.map(([u, v]) => ground(u, v)),
    false,
    4,
  ),
);
export const islands = [13.46, 25.44, 19.65, 19.65] as const;

// An outward normal points to the right of each road in the X,Z plane.
// Store distances once so the painted line, kerb and verge plants meet
// at curved approaches even when the spline sampling density changes.
function station(points: Point[]) {
  let at = 0;
  return points.map(({ x, z }, i) => {
    const a = points[Math.max(0, i - 1)]!,
      b = points[Math.min(points.length - 1, i + 1)]!;
    if (i) at += distance(a, points[i]!);
    return { x, z, at, yaw: Math.atan2(a.z - b.z, b.x - a.x) };
  });
}

export const mainCrossing = 652.25,
  eastCrossing = 353.05;
export const arms = [
  ...ring.map((points, i) => ({ start: i, end: (i + 1) % 4, points })),
  // Five feeders continue beyond the boundary. Their outer ends point
  // toward the corresponding road on the distant terrain.
  ...(
    [
      [0, 114, 627],
      [1, 2263, 2937],
      [1, 2881, 2952],
      [2, 4827, 1453],
      [3, 2224, -26],
    ] as const
  ).map(([start, u, v]) => ({ start, end: -1, points: [ring[start]![0]!, ground(u, v)] })),
].map(({ start, end, points }, i) => {
  const path = station(points),
    length = path.at(-1)!.at;
  const from = islands[start]! + 8.85,
    to = length - (end < 0 ? 0 : islands[end]! + 8.85);
  // The planted strip narrows to 1.5 m on both approaches to a gate.
  const crossing = i === 0 ? mainCrossing : i === 1 ? eastCrossing : undefined;
  const gap = i === 0 ? 11.94 : 9.36;
  // At the east entrance the outer lane opens into a third lane and
  // the inner kerb sweeps in to meet the two triangular islands.
  const flare = (s: number) => (i === 1 ? smooth(228, 281, s) * (1 - smooth(400, 448, s)) : 0);
  const half = (s: number) =>
    crossing === undefined
      ? 1.25
      : 0.75 + 0.5 * smooth(i === 0 ? 66 : 87, i === 0 ? 84 : 99, Math.abs(s - crossing));
  function verge(s: number, side: number) {
    const bend = flare(s);
    const road = 8 + (side > 0 ? 2.11 : -1.31) * bend;
    const walk = road + (side > 0 ? 3.04 + 1.22 * bend : 2.98 - 0.84 * bend);
    const bed = (road + walk) / 2;
    return { road, walk, bed };
  }
  function pointAt(s: number) {
    const j = path.findIndex((p) => p.at >= s);
    if (j <= 0) return j === 0 ? path[0]! : path.at(-1)!;
    const a = path[j - 1]!,
      b = path[j]!,
      k = (s - a.at) / (b.at - a.at);
    return {
      x: a.x + (b.x - a.x) * k,
      z: a.z + (b.z - a.z) * k,
      at: s,
      yaw: Math.atan2(a.z - b.z, b.x - a.x),
    };
  }
  function segment(a: number, b: number) {
    return [pointAt(a), ...path.filter((p) => p.at > a && p.at < b), pointAt(b)];
  }
  const sections =
    crossing === undefined
      ? [segment(from, to)]
      : [segment(from, crossing - gap), segment(crossing + gap, to)];
  return { start, end, path, length, from, to, crossing, half, verge, flare, sections, pointAt };
});

// The gate apron is square to the granite walk, while the divided road
// crosses it on a bias. Intersect each side with its own stretch of kerb.
// The two rounded returns do not have the same length (tour 0, chart 19).
export const crossing = arms[0]!.pointAt(mainCrossing);
export const apron = { half: 17.74, end: 135.46, nose: 137.1, radius: 4.85 };
export const kerbReturns = [-1, 1].map((side) => {
  const x = side * apron.half;
  const edge = local(crossing, 0, -8);
  const z = edge.z - (x - edge.x) * Math.tan(crossing.yaw);
  const from = inverse(crossing, { x, z }).x;
  const end = local(crossing, from + 4.05 * side, -8);
  const curve = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return { x: x + (end.x - x) * t * t, z: z - 3.38 * (1 - t) ** 2 + (end.z - z) * t * t };
  });
  return [{ x, z: 125.49 }, ...curve];
});

// Lower tip of the name-stone island. Number the points in the direction
// of increasing azimuth, shared by the paving plan and bevelled coping.
export const nose = [
  { x: apron.radius, z: apron.end },
  ...Array.from({ length: 33 }, (_, i) => ({
    x: apron.radius * Math.cos((i * Math.PI) / 32),
    z: apron.nose + apron.radius * Math.sin((i * Math.PI) / 32),
  })),
  { x: -apron.radius, z: apron.end },
];
export const medianEnds = arms[0]!.sections.map((points, i) => {
  const base = i === 0 ? points.at(-1)! : points[0]!;
  const radius = arms[0]!.half(base.at),
    side = i === 0 ? 1 : -1;
  const arc = Array.from({ length: 13 }, (_, k) => {
    const a = Math.PI * (k / 12 - 0.5);
    return local(base, side * radius * (Math.cos(a) - 1), side * radius * Math.sin(a));
  });
  const approach = [1.8, 4, 7, 11, 16, 22, 29, 36].map((d) => arms[0]!.pointAt(base.at - side * d));
  const lip = (s: number) => approach.map((p) => local(p, 0, s * side * radius));
  return { base, side, line: [...lip(-1).reverse(), ...arc, ...lip(1)] };
});

// The directional pair at each median nose is visible in tour 0. Use
// the same pitch on the other stretches, distributing spare length before
// a roundabout. Preserve each gap across the full width of the crossing.
export const lampReach = 2.44,
  lampHeight = 10.46;
export const medianLights = arms.slice(0, 4).flatMap((arm) =>
  arm.sections.flatMap((line) => {
    const start = line[0]!.at + (line[0]!.at === arm.from ? 6.75 : 1.81);
    const end = line.at(-1)!.at - (line.at(-1)!.at === arm.to ? 6.75 : 1.81);
    const n = Math.max(1, Math.round((end - start) / 33.7));
    return Array.from({ length: n + 1 }, (_, i) => {
      const f = arm.pointAt(start + ((end - start) * i) / n);
      return { ...f, floor: land(f.x, f.z) };
    });
  }),
);
