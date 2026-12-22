import { approachGround } from "./baicheng-portals";
import type { Point } from "./game";
import { terrainHeight } from "./relief";
import { waterHeight, type Outline } from "./geography";
import { openRampRail } from "./baicheng-ramps";

type Vertex = [number, number, number];
type Span = {
  id: number;
  name: string;
  ux: number;
  uz: number;
  grade: number;
  entry: boolean;
  left: number;
  right: number;
  a: Vertex;
  b: Vertex;
  c: Vertex;
  d: Vertex;
};
// The curved Baicheng stair has its own tread sampler and no straight span.
export type BridgeContact = { id: number; y: number; span?: Span };
const tile = (x: number, z: number) => Math.floor(x / 24) * 1024 + Math.floor(z / 24);
const width = (a: Vertex, b: Vertex) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// Test the same two triangles used for a strip of pavement. The two long
// edges need a foot/rail margin, but a joint between strips has no gap.
function triangle(x: number, z: number, a: Vertex, b: Vertex, c: Vertex, lo: number, hi: number) {
  const u = b[0] - a[0],
    v = b[2] - a[2],
    m = c[0] - a[0],
    n = c[2] - a[2];
  const det = u * n - v * m;
  if (Math.abs(det) < 1e-8) return;
  const side = ((x - a[0]) * n - (z - a[2]) * m) / det;
  if (side < lo - 1e-7 || side > 1 - hi + 1e-7) return;
  const along = ((z - a[2]) * u - (x - a[0]) * v) / det;
  if (along < -1e-7 || along + side > 1.0000001) return;
  return a[1] + (b[1] - a[1]) * side + (c[1] - a[1]) * along;
}

function height(s: Span, x: number, z: number, margin: boolean) {
  const l = margin ? s.left : 0,
    r = margin ? s.right : 0;
  return triangle(x, z, s.a, s.b, s.c, l, r) ?? triangle(x, z, s.d, s.c, s.b, r, l);
}

export class BridgeDecks {
  private cells = new Map<number, Span[]>();

  add(
    id: number,
    name: string,
    a: Vertex,
    b: Vertex,
    c: Vertex,
    d: Vertex,
    entry = false,
    left = 0.52,
    right = 0.52,
  ) {
    const dx = c[0] + d[0] - a[0] - b[0],
      dz = c[2] + d[2] - a[2] - b[2];
    const len = Math.hypot(dx, dz);
    const w = (width(a, b) + width(c, d)) / 2;
    if (len < 0.001 || w < 0.001) return;
    const span = {
      id,
      name,
      a,
      b,
      c,
      d,
      entry,
      left: left / w,
      right: right / w,
      ux: dx / len,
      uz: dz / len,
      grade: (c[1] + d[1] - a[1] - b[1]) / len,
    };
    const x0 = Math.min(a[0], b[0], c[0], d[0]),
      z0 = Math.min(a[2], b[2], c[2], d[2]);
    const x1 = Math.max(a[0], b[0], c[0], d[0]),
      z1 = Math.max(a[2], b[2], c[2], d[2]);
    for (let x = x0; x <= x1 + 24; x += 24)
      for (let z = z0; z <= z1 + 24; z += 24) {
        const key = tile(x, z);
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, (list = []));
        list.push(span);
      }
  }

  flat(id: number, w: number, points: Outline, y: number, name: string) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1]!,
        [u, v] = points[i]!;
      const length = Math.hypot(u - x, v - z),
        tx = (u - x) / length,
        tz = (v - z) / length;
      const at = (t: number, side: number): Vertex => [
        x + tx * t - (tz * side * w) / 2,
        y,
        z + tz * t + (tx * side * w) / 2,
      ];
      const margin = (side: number) => (openRampRail(id, side, (x + u) / 2) ? 0 : 0.52);
      // Each box extends one metre past the node. Overlap at corners and
      // forks, but keep the last half metre clear at an exposed end.
      const start = -0.5,
        end = length + 0.5;
      this.add(
        id,
        name,
        at(start, -1),
        at(start, 1),
        at(end, -1),
        at(end, 1),
        false,
        margin(-1),
        margin(1),
      );
    }
  }

  // A vertical approach hits the topmost span, including its barrier.
  // Walking and loading a save keep the current level at a crossing.
  sample(x: number, z: number, current?: number, id?: number): BridgeContact | undefined {
    const spans = this.cells.get(tile(x, z));
    if (!spans) return;
    let best: Span | undefined,
      top = -Infinity;
    for (const span of spans) {
      if (id !== undefined && id !== span.id) continue;
      const y = height(span, x, z, true);
      if (y === undefined || y <= top || (current !== undefined && Math.abs(y - current) > 0.25))
        continue;
      if (y < this.ground(x, z) - 0.09) continue;
      best = span;
      top = y;
    }
    if (!best) return;
    if (current === undefined && id === undefined && this.blocked(x, z, top + 0.08)) return;
    return { id: best.id, y: top, span: best };
  }

  ground(x: number, z: number) {
    return approachGround(x, z, terrainHeight(x, z));
  }

  blocked(x: number, z: number, min: number, max = Infinity) {
    const spans = this.cells.get(tile(x, z));
    if (!spans) return false;
    for (const span of spans) {
      const y = height(span, x, z, false);
      if (y !== undefined && y > min && y < max) return true;
    }
    return false;
  }

  step(p: Point, dx: number, dz: number, current?: BridgeContact) {
    const x = p.x + dx,
      z = p.z + dz;
    if (!current) {
      if (!this.cells.has(tile(x, z))) return;
      const deck = this.sample(x, z, terrainHeight(x, z));
      if (deck?.span?.entry && waterHeight(x, z) === undefined) return { x, z, deck };
      return;
    }
    const deck = this.sample(x, z, current.y);
    if (deck) return { x, z, deck };
    const s = current.span!;
    if (
      s.entry &&
      Math.abs(current.y - terrainHeight(x, z)) < 0.25 &&
      waterHeight(x, z) === undefined
    )
      return { x, z, deck: undefined };
    // Slide tangentially along a rail rather than falling through to the sea.
    const along = s.ux * dx + s.uz * dz;
    const u = p.x + s.ux * along,
      v = p.z + s.uz * along;
    const slide = this.sample(u, v, current.y);
    if (slide) return { x: u, z: v, deck: slide };
    return { x: p.x, z: p.z, deck: current };
  }
}
