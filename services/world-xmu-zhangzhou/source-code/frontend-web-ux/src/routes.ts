import { crossings, crossingLevel } from "./crossings";
import { Surface, type Land } from "./land";
import type { Navigation } from "./navigation";
import { distance, local, firstTread, stairHeight, type Point } from "./survey";
import type { Journey } from "./journey";

type Step = Point & { y: number };
type Node = Step & { id: number; previous?: Node; cost: number; estimate: number };
export type Route = Step[];
const neighbours = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

// A compact priority queue. Stale candidates are discarded when popped.
class Frontier {
  private heap: Node[] = [];
  get size() {
    return this.heap.length;
  }
  push(node: Node) {
    const h = this.heap;
    let index = h.length;
    while (index) {
      const parent = (index - 1) >> 1;
      if (h[parent]!.estimate <= node.estimate) break;
      h[index] = h[parent]!;
      index = parent;
    }
    h[index] = node;
  }
  pop() {
    const h = this.heap,
      first = h[0]!,
      last = h.pop()!;
    if (h.length) {
      let i = 0;
      while (i * 2 + 1 < h.length) {
        let child = i * 2 + 1;
        if (child + 1 < h.length && h[child + 1]!.estimate < h[child]!.estimate) child++;
        if (h[child]!.estimate >= last.estimate) break;
        h[i] = h[child]!;
        i = child;
      }
      h[i] = last;
    }
    return first;
  }
}

function rate(land: Land, x: number, z: number) {
  switch (land.at(x, z)) {
    case Surface.Forest:
      return 3.2;
    case Surface.Grass:
      return 1.34;
    case Surface.Sand:
      return 1.72;
    case Surface.Pitch:
    case Surface.Court:
      return 1.2;
    default:
      return 1;
  }
}

// Check the whole segment against the same feet, steps and obstacles as
// Journey, including the first and last partial cells. A mere line drawn
// between walkable endpoints could cut through a fence, water or a pillar.
export function crossing(nav: Navigation, from: Step, to: Point, bike = false) {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  const count = Math.max(1, Math.ceil(length / 0.245));
  let y = from.y;
  for (let i = 1; i <= count; i++) {
    const x = from.x + dx * (i / count),
      z = from.z + dz * (i / count);
    const next = nav.support(x, z, y);
    if (next === null || (bike && next > nav.land.ground(x, z) + 0.19)) return null;
    y = next;
  }
  return y;
}

function simplify(nav: Navigation, end: Node, target: Step, bike: boolean) {
  const line = [target];
  for (let p: Node | undefined = end; p; p = p.previous) line.push({ x: p.x, z: p.z, y: p.y });
  line.reverse();
  const route = [line[0]!];
  for (let i = 0; i < line.length - 1; ) {
    const from = line[i]!;
    let next = i + 1;
    for (let k = i + 2; k <= Math.min(i + 24, line.length - 1); k++) {
      const to = line[k]!;
      if (crossing(nav, from, to, bike) === null) break;
      // A visible shortcut should still prefer the plaza to a long detour
      // across a lawn or through the woods.
      let cost = 0;
      for (let j = 1; j < 6; j++)
        cost += rate(
          nav.land,
          from.x + ((to.x - from.x) * j) / 6,
          from.z + ((to.z - from.z) * j) / 6,
        );
      if (cost <= 6.18 || k <= i + 4) next = k;
    }
    i = next;
    if (distance(from, line[i]!) > 0.0001) route.push(line[i]!);
  }
  return route;
}

// A coarse search lattice can miss the whole clear width of a bridge.
// Give the two approaches their own nodes, outside the regular grid IDs.
// Approaches are on dry land so the first turn clears the end posts.
const approachId = 100_000_000;
const approaches = crossings.flatMap((p) =>
  [-1, 1].map((sign) => local(p, sign * (p.length / 2 + 1.22), 0)),
);

// Weighted A* over a world-space lattice. Pause between small batches so the
// browser can continue drawing the walk and handling a change of destination.
export function* planRoute(
  nav: Navigation,
  start: Step,
  target: Point,
  bike = false,
  step = 2.5,
): Generator<void, Route | undefined> {
  const queue = new Frontier();
  const max = 50000;
  const first: Node = { x: start.x, y: start.y, z: start.z, cost: 0, estimate: 0, id: 0 };
  queue.push(first);
  const best = new Map<number, number>([[0, 0]]);
  const done = new Set<number>();
  const startsOnSpan = crossingLevel(start.x, start.z) !== undefined;
  const endsOnSpan = crossingLevel(target.x, target.z) !== undefined;
  function offer(from: Node, id: number, x: number, z: number, length: number) {
    if (done.has(id)) return;
    const cost = from.cost + length * rate(nav.land, x, z);
    if ((best.get(id) ?? Infinity) <= cost) return;
    const y = crossing(nav, from, { x, z }, bike);
    if (y === null) return;
    best.set(id, cost);
    queue.push({
      id,
      x,
      y,
      z,
      previous: from,
      cost,
      estimate: cost + 1.18 * Math.hypot(target.x - x, target.z - z),
    });
  }
  while (queue.size && done.size < max) {
    const from = queue.pop();
    if (done.has(from.id)) continue;
    done.add(from.id);
    if (done.size % 80 === 0) yield;
    const approach = from.id >= approachId;
    const range = distance(from, target);
    if (
      range < step * 2 ||
      (endsOnSpan && (approach || (startsOnSpan && from === first)) && range < 70)
    ) {
      const y = crossing(nav, from, target, bike);
      if (y !== null) return simplify(nav, from, { x: target.x, z: target.z, y }, bike);
    }
    if (approach) {
      const opposite = (from.id - approachId) ^ 1;
      const exit = approaches[opposite]!;
      offer(from, approachId + opposite, exit.x, exit.z, distance(from, exit));
      const a = Math.round((from.x - start.x) / step),
        b = Math.round((from.z - start.z) / step);
      for (let i = a - 1; i <= a + 1; i++)
        for (let j = b - 1; j <= b + 1; j++) {
          const x = start.x + i * step,
            z = start.z + j * step;
          offer(from, i + 8192 * j, x, z, Math.hypot(x - from.x, z - from.z));
        }
      continue;
    }
    if (from.z < -260 && from.z > -422 && from.x > -239 && from.x < 32) {
      const reach = from === first && startsOnSpan ? 70 : step * 1.9;
      for (let k = 0; k < approaches.length; k++) {
        const p = approaches[k]!;
        if (Math.abs(p.x - from.x) > reach || Math.abs(p.z - from.z) > reach) continue;
        offer(from, approachId + k, p.x, p.z, distance(from, p));
      }
    }
    for (const [i, j] of neighbours) {
      offer(
        from,
        from.id + i + 8192 * j,
        from.x + i * step,
        from.z + j * step,
        step * (i * j ? Math.SQRT2 : 1),
      );
    }
  }
}

// Return a point on the current leg, the remaining ground distance, and
// the polyline to project on the map. No position is ever changed here.
export class Directions {
  private target?: Point;
  private mode = "";
  private path?: Route;
  private request?: ReturnType<typeof planRoute>;
  private start?: Step;
  private checked?: Step;
  private dest?: Point;
  private dismount = false;
  private leg = 1;
  private tail = 0;
  private attempt = 0;
  private begin(j: Journey, target: Point) {
    const bike = j.mode === "bike";
    this.target = target;
    this.mode = j.mode;
    this.start = this.checked = { x: j.eye.x, z: j.eye.z, y: j.feet };
    this.dismount = bike && j.nav.land.elevation(target.x, target.z) === stairHeight;
    this.dest = this.dismount ? { x: target.x, z: firstTread + 2 } : target;
    this.leg = 1;
    this.path = undefined;
    this.attempt = distance(j.eye, target) > 255 ? 4 : 2.5;
    this.request = planRoute(j.nav, this.start, this.dest, bike, this.attempt);
  }
  clear() {
    this.request = undefined;
    this.path = undefined;
    this.target = undefined;
    this.start = this.checked = this.dest = undefined;
  }
  get pending() {
    return this.request !== undefined;
  }
  private compute(nav: Navigation) {
    const deadline = performance.now() + 3;
    while (this.request && performance.now() < deadline) {
      const reply = this.request.next();
      if (!reply.done) continue;
      this.request = undefined;
      if (!reply.value && this.attempt > 2 && this.start && this.dest) {
        this.attempt = 1.75;
        this.request = planRoute(nav, this.start, this.dest, this.mode === "bike", this.attempt);
        continue;
      }
      this.path = reply.value;
      this.remaining();
    }
  }
  private remaining() {
    this.tail = 0;
    const path = this.path;
    if (path)
      for (let k = this.leg + 1; k < path.length; k++)
        this.tail += distance(path[k - 1]!, path[k]!);
  }
  update(j: Journey) {
    const target = j.next;
    if (!target || j.inAir) {
      this.clear();
      return;
    }
    if (target !== this.target || j.mode !== this.mode) this.begin(j, target);
    this.compute(j.nav);
    const point = { x: j.eye.x, z: j.eye.z, y: j.feet };
    const path = this.path;
    if (!path) {
      if (!this.request && this.start && distance(point, this.start) > 9) this.begin(j, target);
      return {
        point: target,
        distance: distance(point, target),
        label: this.request ? "规划中" : "直线",
        line: undefined,
      };
    }
    const next = path[this.leg];
    if (
      this.checked &&
      (distance(point, this.checked) > 0.52 || (next && distance(point, next) < 0.6))
    ) {
      this.checked = point;
      if (next) {
        const last = path[this.leg - 1]!;
        const length = distance(next, last) || 1;
        const offset =
          Math.abs(
            (point.x - last.x) * (next.z - last.z) - (point.z - last.z) * (next.x - last.x),
          ) / length;
        const bike = this.mode === "bike";
        // Turn only when the next leg is unobstructed. Standing a metre short
        // of a corner must not send the player into the wall on the other side.
        if (
          path[this.leg + 1] &&
          distance(point, next) < 4.5 &&
          (distance(point, next) < 0.16 ||
            crossing(j.nav, point, path[this.leg + 1]!, bike) !== null)
        ) {
          this.leg++;
          this.remaining();
        } else if (
          offset > 9 ||
          crossing(j.nav, point, next, bike) === null ||
          distance(next, point) > length + 9
        ) {
          this.begin(j, target);
          return;
        }
      }
    }
    const to = path[this.leg] ?? this.dest!;
    const left = distance(point, to) + this.tail;
    return {
      point: to,
      distance: left,
      label: this.dismount && left < 9 ? "请下车" : "",
      line: path.slice(this.leg),
    };
  }
}
