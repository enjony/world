import { distance, groundLevel, type Game, type Point } from "./game";
import type { Floor, Support } from "./walk-surfaces";

export type WalkPoint = Point & { floor?: Floor };

// A shortcut across a stairwell must land on the right storey and leave
// room for the walker. Mirror the substeps used by manual movement.
export function traceSteps(plan: Game, from: WalkPoint, to: Point, starting = false) {
  const length = distance(from, to),
    n = Math.max(1, Math.ceil(length / 0.12));
  let support = plan.walks!.sample(from.x, from.z, from.floor);
  if ((support?.floor ?? 0) !== (from.floor ?? 0)) return null;
  let y = support?.y ?? plan.kerbHeight?.(from.x, from.z) ?? groundLevel(from.x, from.z);
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      x = from.x + t * (to.x - from.x),
      z = from.z + t * (to.z - from.z);
    const r = starting ? Math.min(0.42, 0.34 + length * t * 0.18) : 0.42;
    if (plan.solid(x, z, r) || plan.touchesCar(x, z, r - 0.34)) return null;
    const next = plan.stepSupport(x, z, support, y, r);
    if (next === null) return null;
    y = next?.y ?? plan.kerbHeight?.(x, z) ?? groundLevel(x, z);
    support = next;
  }
  return support;
}

type Tile = WalkPoint & { floor: Floor; u: number; v: number; parent?: Tile };

// A search is confined to connected room slabs. Align it with the room,
// including the landings on a switchback. Once outside, use campus roads.
export function* exitPath(
  plan: Game,
  origin: Point,
  here: Support,
): Generator<void, WalkPoint[] | undefined> {
  const { c, s } = here.deck;
  // Leave room for a sample even between both rails of the 1.9m flights.
  const pitch = 0.46;
  const key = (u: number, v: number, floor: Floor) => floor * 1e6 + u * 1000 + v;
  const start: Tile = { x: origin.x, z: origin.z, floor: here.floor, u: 0, v: 0 };
  const seen = new Set([key(0, 0, here.floor)]);
  const queue: Tile[] = [start];
  const axes = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  // A spawn hard against two barriers may need a diagonal first step.
  const exits = [...axes, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  for (let i = 0; i < queue.length; i++) {
    if (i % 8 === 0) yield;
    const p = queue[i]!;
    for (const [du, dv] of i === 0 ? exits : axes) {
      const u = p.u + du,
        v = p.v + dv;
      const to = { x: start.x + pitch * (u * c + v * s), z: start.z + pitch * (v * c - u * s) };
      const next = traceSteps(plan, p, to, i === 0);
      if (next === null) continue;
      // Floor zero can still be a porch step. Join the road graph only
      // after stepping off the last tread, so the first turn is on level ground.
      if (!next) {
        const result: WalkPoint[] = [to];
        for (let q: Tile = p; q.parent; q = q.parent) {
          result.push({ x: q.x, z: q.z, floor: q.floor });
        }
        return result.reverse();
      }
      // Determine the destination floor *before* testing a visit. The same
      // XZ column can carry three successive turns of the same staircase.
      const floor = next.floor;
      const id = key(u, v, floor);
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push({ ...to, u, v, floor, parent: p });
    }
  }
}
