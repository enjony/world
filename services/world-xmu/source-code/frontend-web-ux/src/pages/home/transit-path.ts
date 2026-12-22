import { terrainHeight } from "./relief";
import { corridors, gap, type Position } from "./transit-roads";
import { lines, platforms, type Line, type PlatformId, type Journey } from "./transit-lines";

type Vertex = Position & { s: number; speed: number; raised: boolean };
export type Call = { id: PlatformId; s: number; to: string };
export type Route = {
  line: Line;
  destinations: { s: number; to: string }[];
  limit: number;
  points: Vertex[];
  calls: Call[];
  length: number;
  loop: boolean;
};
export type Kerb = Position & {
  id: PlatformId;
  dx: number;
  dz: number;
  flag: boolean;
  services: { line: Line; to: string }[];
};
type Roads = ReturnType<typeof corridors>;
export type Course = Position & { dx: number; dz: number; speed: number; raised: boolean };

const mix = (a: Position, b: Position, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
  y: a.y + (b.y - a.y) * t,
});
const floor = (p: Position) => terrainHeight(p.x, p.z) + 0.006;
const onDeck = (p: Position) => p.deck || Math.abs(p.y - floor(p)) > 0.08;
function route(line: Line, trips: Journey[], roads: Roads): Route {
  const path: Position[] = [],
    markers: { trip: Journey; index: number }[] = [];
  for (const t of trips) {
    markers.push({ trip: t, index: path.length });
    for (const segment of t.via) {
      let lane: Position[] = roads[segment];
      // OSM connects both turns through the opposite side of the
      // interchange. Clip each to its own half of the intersection.
      const end = path.at(-1);
      if (end && segment === "hospital") {
        path.pop();
        lane = [{ x: -1297, z: -125, y: terrainHeight(-1297, -125) + 0.006 }, ...lane.slice(1)];
      }
      if (end && segment === "danIn" && end.z <= -646) {
        path.splice(-2);
        lane = [{ x: -1035, z: -641, y: terrainHeight(-1035, -641) + 0.006 }, ...lane.slice(1)];
      }
      if (end && segment === "danIn" && end.z > -646) {
        path.pop();
        lane = [{ x: -1033, z: -640, y: terrainHeight(-1033, -640) + 0.006 }, ...lane.slice(1)];
      }
      if (end && segment === "clockOut" && end.x < -1036) {
        path.pop();
        lane = [{ x: -1023, z: -640, y: terrainHeight(-1023, -640) + 0.006 }, ...lane.slice(2)];
      }
      for (const p of lane) {
        // Consecutive OSM junctions have separate lane ends. Ignore duplicate
        // vertices while still retaining the vertical profiles on the ramps.
        const q = path.at(-1);
        if (!q || gap(p, q) > (onDeck(q) || p.deck ? 1 : 4.3)) path.push(p);
      }
    }
  }
  // The two bores of a tunnel and the two directions over the sea are
  // metres apart at the clipping boundary. They are not turning circles.
  const loop =
    (line.service === "校内" || line.number === "D520") && gap(path[0]!, path.at(-1)!) < 25;
  if (loop && gap(path[0]!, path.at(-1)!) < 3) path.pop();
  const points: Vertex[] = [];
  const distances: number[] = [];
  let length = 0;
  const v = line.service === "校内" ? 6.3 : 12.2;
  function append(p: Position, limit = v, raised = onDeck(p)) {
    const prev = points.at(-1);
    if (prev) {
      const d = gap(prev, p);
      if (d < 0.1) return;
      length += d;
    }
    points.push({ ...p, y: raised ? p.y : floor(p), s: length, speed: limit, raised });
  }
  for (let i = 0; i < path.length; i++) {
    const b = path[i]!,
      a = path[i - 1] ?? (loop ? path.at(-1) : undefined),
      c = path[i + 1] ?? (loop ? path[0] : undefined);
    if (!a || !c) append(b);
    else {
      const ab = gap(a, b),
        bc = gap(b, c);
      const bend = Math.acos(
        Math.max(
          -1,
          Math.min(1, ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / (ab * bc)),
        ),
      );
      if (bend < 0.045) append(b);
      else {
        // Quadratic arcs replace sharp vertices. A short segment can
        // contribute at most half its length to either adjacent turn.
        const r = Math.min(ab * 0.48, bc * 0.48, Math.max(4, 15 * Math.tan(bend * 0.5)));
        const u = mix(b, a, r / ab),
          w = mix(b, c, r / bc);
        const speed = Math.min(v, Math.max(2.15, Math.sqrt((1.7 * r) / Math.tan(bend * 0.5))));
        const high = onDeck(b);
        const steps = Math.ceil(bend * 5);
        for (let j = 0; j <= steps; j++) {
          const t = j / steps;
          append(mix(mix(u, b, t), mix(b, w, t), t), speed, high);
        }
      }
    }
    distances.push(length);
  }
  if (loop) append(points[0]!, points[0]!.speed, points[0]!.raised);
  // Limit the approach speed in advance of a tight corner, also across a
  // circuit's seam. Queues and stop braking are evaluated by the fleet.
  for (let k = 0; k < 2; k++) {
    if (loop) points.at(-1)!.speed = points[0]!.speed;
    for (let i = points.length - 2; i >= 0; i--) {
      const a = points[i]!,
        b = points[i + 1]!;
      a.speed = Math.min(a.speed, Math.sqrt(b.speed * b.speed + 3.2 * (b.s - a.s)));
    }
  }
  const calls: Call[] = [],
    destinations = [{ s: 0, to: trips[0]!.to }];
  for (const [i, { trip, index }] of markers.entries()) {
    const next = markers[i + 1];
    let change = next ? distances[next.index]! : length;
    const start = i ? distances[index]! - 14 : 0,
      end = next ? distances[next.index]! + 14 : length;
    for (const [k, id] of trip.calls.entries()) {
      const [, , x, z] = platforms[id];
      let best = Infinity,
        s = 0;
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1]!,
          b = points[j]!;
        if (b.s < start || a.s > end) continue;
        const t = Math.max(
          0,
          Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (b.s - a.s) ** 2),
        );
        const along = a.s + (b.s - a.s) * t;
        if (along < (calls.at(-1)?.s ?? -20) + 9) continue;
        const error = (x - a.x - (b.x - a.x) * t) ** 2 + (z - a.z - (b.z - a.z) * t) ** 2;
        if (error < best && (best > 64 || along < s + 25)) {
          best = error;
          s = along;
        }
      }
      if (!Number.isFinite(best)) throw Error("公交站序 " + line.number + " " + id);
      const terminal =
        k === trip.calls.length - 1 && ["south", "yard", "flats", "student"].includes(id);
      const to = terminal ? (next?.trip.to ?? (loop ? trips[0]!.to : trip.to)) : trip.to;
      calls.push({ s, id, to });
      if (terminal) change = s;
    }
    if (next) destinations.push({ s: change, to: next.trip.to });
    else if (loop && change < length) destinations.push({ s: change, to: trips[0]!.to });
  }
  return { line, points, calls, loop, length, destinations, limit: v };
}

export function sample(track: Route, s: number): Course {
  const { points, length, loop } = track;
  if (loop) s = ((s % length) + length) % length;
  else s = Math.max(0, Math.min(length, s));
  let lo = 0,
    hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid]!.s < s) lo = mid;
    else hi = mid;
  }
  const a = points[lo]!,
    b = points[hi]!,
    d = b.s - a.s,
    t = (s - a.s) / d;
  const p = mix(a, b, t);
  const raised = a.raised || b.raised;
  return {
    ...p,
    y: raised ? p.y : floor(p),
    dx: (b.x - a.x) / d,
    dz: (b.z - a.z) / d,
    raised,
    speed: Math.min(
      track.limit,
      Math.sqrt(b.speed * b.speed + 3.2 * (b.s - s)),
      Math.sqrt(a.speed * a.speed + 2.4 * (s - a.s)),
    ),
  };
}

// Stops, route samples and service tables do not carry simulation state.
// Reuse them when the directory and the running fleet are both open.
let shared: ReturnType<typeof network> | undefined;
export const transitNetwork = () => (shared ??= network());

export function network() {
  const roads = corridors();
  const routes: Route[] = [],
    stops = new Map<PlatformId, Kerb>();
  for (const line of lines) {
    // Join trips through local terminals. Distant return legs outside
    // the Siming map start a new run instead of drawing a line across town.
    let queue: Journey[] = [];
    for (const [i, trip] of line.trips.entries()) {
      queue.push(trip);
      const next = line.trips[i + 1];
      if (
        next &&
        trip.via.at(-1) !== "clockOut" &&
        gap(roads[trip.via.at(-1)!].at(-1)!, roads[next.via[0]!]![0]!) < 35
      )
        continue;
      const track = route(line, queue, roads);
      queue = [];
      routes.push(track);
      for (const { id, s, to } of track.calls) {
        if (!stops.has(id)) {
          const { x, z, dx, dz } = sample(track, s);
          const offset = platforms[id][4],
            r = Math.abs(offset);
          const p = { x: x - r * dz, z: z + r * dx, y: 0 };
          stops.set(id, { ...p, y: floor(p), dx, dz, id, flag: offset < 0, services: [] });
        }
        stops.get(id)!.services.push({ line, to });
      }
    }
  }
  return { routes, stops };
}
