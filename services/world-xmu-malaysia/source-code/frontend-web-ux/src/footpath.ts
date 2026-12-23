import { distance, local, type Point } from "./survey";
import { support } from "./landform";
import { arms } from "./perimeter";
import { onCampus, type Navigation } from "./navigation";

// A walkable node does not imply a walkable edge. Sample the whole stride
// through thin fences, the waterline, steps and railings, including diagonals.
export function canFollow(
  nav: Navigation,
  a: Point,
  b: Point,
  space = 0.72,
  start = space,
  end = space,
) {
  const length = distance(a, b);
  const n = Math.ceil(length / 0.3);
  let y = support(a.x, a.z);
  // Inertia can leave the front wheel touching a fence tip. Probe the
  // first few centimetres before the regular samples can skip that corner.
  const probe = start <= 0.46 && length > 0.04;
  for (let i = probe ? 0 : 1; i <= n; i++) {
    const t = i === 0 ? 0.04 / length : i / n;
    const x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t;
    const h = support(x, z);
    // The actual player can be beside a bollard (notably at the gate).
    // Recover the preferred clearance as soon as we leave that position.
    const clearance = Math.min(space, start + length * t * 0.4, end + length * (1 - t) * 0.4);
    if (Math.abs(y - h) >= 0.56 || !nav.walk(x, z, clearance)) return false;
    y = h;
  }
  return true;
}

export function lengthOf(points: readonly Point[]) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1]!, points[i]!);
  return length;
}

type Node = Point & { key: number; cost: number; rank: number; parent?: Node };
function push(heap: Node[], node: Node) {
  let i = heap.length;
  while (i > 0) {
    const j = (i - 1) >> 1;
    if (heap[j]!.rank <= node.rank) break;
    heap[i] = heap[j]!;
    i = j;
  }
  heap[i] = node;
}
function pop(heap: Node[]) {
  const first = heap[0]!,
    last = heap.pop()!;
  if (heap.length) {
    let i = 0;
    for (;;) {
      let j = 2 * i + 1;
      if (j >= heap.length) break;
      if (j + 1 < heap.length && heap[j + 1]!.rank < heap[j]!.rank) j++;
      if (heap[j]!.rank >= last.rank) break;
      heap[i] = heap[j]!;
      i = j;
    }
    heap[i] = last;
  }
  return first;
}

// Short segments through corners retain a generous clearance. Test the
// replacement chord, never just the two ends, when simplifying the route.
function simplify(nav: Navigation, last: Node, end: Point, space: number, body: number) {
  const points = [end];
  for (let n: Node | undefined = last; n; n = n.parent) points.push({ x: n.x, z: n.z });
  points.reverse();
  const result = [points[0]!];
  let i = 0;
  while (i < points.length - 1) {
    let next = i + 1;
    for (let j = i + 2; j < points.length; j++) {
      if (
        !canFollow(
          nav,
          points[i]!,
          points[j]!,
          space,
          i === 0 ? body : space,
          j === points.length - 1 ? body : space,
        )
      )
        break;
      next = j;
      if (distance(points[i]!, points[j]!) > 48) break;
    }
    result.push(points[next]!);
    i = next;
  }
  return result;
}

const directions = Array.from({ length: 8 }, (_, i) => {
  const dx = Math.round(Math.cos((i * Math.PI) / 4)),
    dz = Math.round(Math.sin((i * Math.PI) / 4));
  return { dx, dz, delta: dx + dz * 4096, weight: Math.hypot(dx, dz) };
});
// Weighted A* works on a grid anchored at the exact player position. The
// two-metre spacing fits the footbridge. An optional finer pass handles the
// narrow gaps next to a stair or a tree. No search is run on first paint.
export async function footpath(
  nav: Navigation,
  from: Point,
  to: Point,
  signal?: AbortSignal,
  bike = false,
) {
  const start = { x: from.x, z: from.z },
    end = { x: to.x, z: to.z };
  const body = bike ? 0.46 : 0.34;
  if (!nav.walk(start.x, start.z, body) || !nav.walk(end.x, end.z, body)) return;
  const acrossTown =
    distance(start, end) > 460 && (!onCampus(start.x, start.z) || !onCampus(end.x, end.z));
  // Long trips sometimes hit a cul-de-sac between the lake and the
  // residence courts. Before trying finer grids, split the search at
  // the outer footway of a ring road junction. Both legs still use the
  // same collision and grade probes as a short walk.
  if (acrossTown) {
    const clearance = bike ? 1.32 : 0.85;
    const direct = await search(start, end, 3, clearance, 9500);
    if (direct || signal?.aborted) return direct;
    const cost = (p: Point) => distance(start, p) + distance(p, end);
    const junctions = arms
      .slice(0, 4)
      .flatMap((arm) =>
        [arm.from + 12, arm.to - 12].map((at) =>
          local(arm.pointAt(at), 0, arm.verge(at, 1).walk - 0.66),
        ),
      )
      .filter(
        (p) => nav.walk(p.x, p.z, clearance) && Math.min(distance(p, start), distance(p, end)) > 45,
      )
      .sort((a, b) => cost(a) - cost(b));
    for (const pivot of junctions.slice(0, 4)) {
      if (signal?.aborted) return;
      const first = await search(start, pivot, 3, clearance, 10400);
      if (!first) continue;
      const next = await search(pivot, end, 3, clearance, 10400);
      if (next) return first.concat(next.slice(1));
    }
  }
  for (const [step, space, budget] of [
    [2, bike ? 1.45 : 0.94, 18000],
    [1.2, bike ? 0.74 : 0.56, 45000],
    [1, body, 18000],
  ] as const) {
    const line = await search(start, end, step, space, budget);
    if (line || signal?.aborted) return line;
  }
  async function search(start: Point, end: Point, step: number, space: number, budget: number) {
    if (signal?.aborted) return;
    if (canFollow(nav, start, end, space, body, body)) return [start, end];
    const open: Node[] = [{ ...start, key: 0, cost: 0, rank: 0 }];
    const seen = new Map<number, number>([[0, 0]]);
    let limit = performance.now() + 3.5;
    for (let count = 0; open.length && count < budget; count++) {
      if (!(count % 16) && performance.now() >= limit) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
        if (signal?.aborted) return;
        limit = performance.now() + 3.5;
      }
      const here = pop(open);
      if (seen.get(here.key)! < here.cost) continue;
      seen.set(here.key, -1);
      const departure = here.parent ? space : body;
      if (distance(here, end) <= step * 2.3 && canFollow(nav, here, end, space, departure, body))
        return simplify(nav, here, end, space, body);
      for (const { dx, dz, delta, weight } of directions) {
        const key = here.key + delta,
          previous = seen.get(key) ?? Infinity;
        const cost = here.cost + step * weight;
        if (previous <= cost) continue;
        const x = here.x + step * dx,
          z = here.z + step * dz;
        if (previous === Infinity && !nav.walk(x, z, space)) {
          seen.set(key, -1);
          continue;
        }
        const h = Math.hypot(x - end.x, z - end.z);
        const next = { x, z, key, cost, rank: cost + 1.25 * h, parent: here };
        if (!canFollow(nav, here, next, space, departure)) continue;
        seen.set(key, cost);
        push(open, next);
      }
    }
  }
}

export type Directions = { points: Point[]; remaining: number; next: Point };

// Keep the live leg aimed at the farthest reachable bend. A change of
// direction need not trigger a new search. Losing sight of every nearby
// waypoint does. Rechecking a bounded set keeps this off the render path.
export function advanceRoute(
  nav: Navigation,
  at: Point,
  points: Point[],
  bike: boolean,
): Directions | undefined {
  const body = bike ? 0.46 : 0.34;
  const gap = distance(at, points[1]!);
  const reserve = bike ? 1.32 : 0.85;
  let visible = 0;
  for (let i = 1; i < Math.min(5, points.length); i++) {
    const next = points[i]!;
    if (i > 1 && distance(at, next) > 55) break;
    // Keep steering towards the outside of a bend until the momentum from
    // the previous leg has room to dissipate, especially when cycling.
    const space =
      i === 1
        ? body
        : i === 2
          ? Math.min(reserve, body + Math.max(0, gap - (bike ? 0.8 : 0.35)) * 0.52)
          : reserve;
    if (canFollow(nav, at, next, space, body, i === points.length - 1 ? body : space)) visible = i;
  }
  if (!visible) return;
  const current = [{ x: at.x, z: at.z }, ...points.slice(visible)];
  return { points: current, remaining: lengthOf(current), next: current[1]! };
}
