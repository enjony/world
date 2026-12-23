import { distance, inside, type Point, type Ground } from "./places";
import { walkway } from "./walkways";
import { elevation } from "./elevation";

// Consult the same indexed mesh as walking. Keep the expensive search out
// of free roam, yield to input, and re-check shortcuts at footstep spacing.
export async function plan(start: Point, goal: Point, ground: Ground, stillCurrent: () => boolean) {
  const heights = new Map<string, number | null>();
  const floor = (p: Point) => {
    const k = p.x + "," + p.z;
    if (!heights.has(k)) {
      const h = inside(p.x, p.z) ? ground(p.x, p.z) : null;
      heights.set(k, h != null && Math.abs(h - elevation(p.x, p.z)) < 1.65 ? h : null);
    }
    return heights.get(k)!;
  };
  let until = performance.now() + 9;
  async function breathe() {
    if (performance.now() >= until) {
      await new Promise((r) => setTimeout(r, 0));
      until = performance.now() + 9;
    }
    return stillCurrent();
  }
  async function clear(a: Point, b: Point) {
    const n = Math.ceil(distance(a, b) / 0.42);
    let h = floor(a);
    if (h == null) return false;
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      const next = ground(x, z);
      if (next == null || Math.abs(next - h) > 1.04) return false;
      h = next;
      if (i % 64 === 0 && !(await breathe())) return false;
    }
    return true;
  }
  if (!stillCurrent()) return [];
  if (distance(start, goal) < 240 && (await clear(start, goal))) return [goal];
  const lane = await walkway(start, goal, clear);
  if (!stillCurrent()) return [];
  if (lane) return lane;
  if (distance(start, goal) >= 240 && (await clear(start, goal))) return [goal];
  type Node = Point & { g: number; f: number; from?: Node };
  const heap: Node[] = [];
  const costs = new Map<string, number>();
  function add(p: Node) {
    let i = heap.length;
    while (i) {
      const parent = (i - 1) >> 1;
      if (heap[parent].f <= p.f) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = p;
  }
  function pop() {
    const best = heap[0],
      last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let child = i * 2 + 1;
        if (child + 1 < heap.length && heap[child + 1].f < heap[child].f) child++;
        if (heap[child].f >= last.f) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
    }
    return best;
  }
  const step = distance(start, goal) > 600 ? 8 : 4;
  add({ x: start.x, z: start.z, g: 0, f: 0 });
  costs.set(start.x + "," + start.z, 0);
  const key = (p: Point) => p.x + "," + p.z;
  for (let count = 0; heap.length && count < 6500; count++) {
    if (!(await breathe())) return [];
    const at = pop();
    if (at.g !== costs.get(key(at))) continue;
    if (distance(at, goal) < step * 2 && (await clear(at, goal))) {
      const raw: Point[] = [goal];
      for (let node: Node | undefined = at; node; node = node.from) raw.unshift(node);
      const route: Point[] = [];
      let i = 0;
      while (i < raw.length - 1) {
        let j = Math.min(raw.length - 1, i + 24);
        while (j > i && !(await clear(raw[i], raw[j]))) {
          j = i + Math.floor((j - i) / 2);
        }
        if (j === i || !stillCurrent()) return [];
        route.push({ x: raw[j].x, z: raw[j].z });
        i = j;
      }
      return route;
    }
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const x = at.x + dx * step,
          z = at.z + dz * step,
          k = x + "," + z;
        const g = at.g + Math.hypot(dx, dz) * step;
        if ((costs.get(k) ?? Infinity) <= g || floor({ x, z }) == null) continue;
        if (floor({ x: x - (dx * step) / 2, z: z - (dz * step) / 2 }) == null) continue;
        if (dx && dz && (floor({ x: at.x, z }) == null || floor({ x, z: at.z }) == null)) continue;
        costs.set(k, g);
        add({ x, z, g, f: g + 1.23 * distance({ x, z }, goal), from: at });
      }
  }
  return [];
}
