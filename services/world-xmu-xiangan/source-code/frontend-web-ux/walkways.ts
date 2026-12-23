import { distance, landmarks, spawn, type Point } from "./places";

// These lines follow the model's walkable approaches. Portals keep the
// player near the middle of narrow crossings (both shores, gate and track).
// Validate every segment against the built collision mesh in journeys.test.
const point = (x: number, z: number): Point => ({ x, z });
const [
  gate,
  steps,
  library,
  shore,
  bridge,
  aerospace,
  plaza,
  union,
  stadium,
  east,
  jinquan,
  xiping,
  gym,
  track,
  conference,
] = landmarks.map((site) => site.landing!);
const libraryEast = point(1, 158),
  lake = point(0, -10),
  south = point(50, -5),
  north = point(62.5, -198);
const west = point(-115, -198),
  fields = point(551.5, -158),
  junction = point(399, -158);
const ecology = point(220, 1);

export const corridors: Point[][] = [
  [
    spawn,
    gate,
    steps,
    library,
    libraryEast,
    lake,
    south,
    bridge,
    point(50, -139.5),
    north,
    west,
    aerospace,
  ],
  [gate, point(-53, 245), point(-36, 240), libraryEast],
  // Cut across the open footpath south of the lake before the bridge.
  [libraryEast, point(1, 30), south],
  [lake, shore],
  [north, plaza],
  [north, gym],
  [plaza, point(189, -284), point(189, -298), point(231, -298), point(327, -240), union],
  [south, ecology, point(435, 2.5), point(399, -80), junction, fields, east],
  [fields, point(551.5, -295), point(565, -295), point(586, -292), stadium],
  [ecology, jinquan],
  [
    libraryEast,
    point(97, 158),
    point(193, 162),
    point(289, 166),
    point(385, 166),
    point(481, 162),
    xiping,
  ],
  [spawn, conference],
  [
    west,
    point(-307, -198),
    point(-499, -222),
    point(-691, -278),
    point(-731, -278),
    point(-803, -318),
    point(-835, -318),
    point(-851, -324),
    point(-859, -324),
    track,
  ],
];
const graph = new Map<Point, Point[]>();
for (const path of corridors)
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      if (!graph.has(from)) graph.set(from, []);
      graph.get(from)!.push(to);
    }
  }

// Dijkstra on the small surveyed network. Only the connector from an
// arbitrary start needs a new terrain query. Non-landmarks use the free
// route search, as do trips where this network would cause a long detour.
export async function walkway(
  start: Point,
  end: Point,
  clear: (a: Point, b: Point) => Promise<boolean>,
) {
  const target = [...graph.keys()].find((v) => distance(end, v) < 0.01);
  if (!target) return;
  const near = [...graph.keys()]
    .filter((v) => distance(v, start) < 65)
    .sort((a, b) => distance(start, a) - distance(start, b));
  for (const first of near.slice(0, 3)) {
    if (!(await clear(start, first))) continue;
    const cost = new Map<Point, number>([[first, distance(start, first)]]);
    const unvisited = new Set([first]),
      previous = new Map<Point, Point>();
    while (unvisited.size) {
      const v = [...unvisited].reduce((a, b) => (cost.get(a)! < cost.get(b)! ? a : b));
      unvisited.delete(v);
      if (v === target) {
        if (cost.get(v)! > distance(start, end) * 1.7 + 60) break;
        const path = [target];
        while (previous.has(path[0])) path.unshift(previous.get(path[0])!);
        if (path.length > 1 && distance(path[0], start) < 1) path.shift();
        return path;
      }
      for (const n of graph.get(v)!) {
        const next = cost.get(v)! + distance(v, n);
        if ((cost.get(n) ?? Infinity) <= next) continue;
        previous.set(n, v);
        cost.set(n, next);
        unvisited.add(n);
      }
    }
  }
}
