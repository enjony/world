import { clamp, closest, inside, type Point } from "../geography";
import type { Landmark } from "./landmark";
import {
  contains,
  districtAt,
  elevation,
  near,
  slot,
  type Building,
  type Cell,
  type Shape,
  type Way,
} from "./survey";

export function hiddenBuilding(b: Building, landmarks: Landmark[]) {
  return landmarks.some(
    (l) =>
      Math.abs(l.x - b.x) < l.radius + 200 &&
      Math.abs(l.z - b.z) < l.radius + 200 &&
      (l.exclude.some((r) => inside(b.x, b.z, r)) ||
        (b.estimated && l.openSpace?.some((r) => inside(b.x, b.z, r)))),
  );
}

export function rise(way: Way, along: number) {
  if (!way.span) return 0;
  const edge = Math.min(along, way.span - along);
  if (way.name === "宝带桥") {
    const landing = clamp(edge / 15, 0, 1);
    const crown = clamp(1 - Math.abs(along - way.span / 2) / 31, 0, 1);
    return 1.48 * landing + crown * 1.32;
  }
  const top = Math.min(way.kind <= 21 ? 1.45 : 4.8, way.span * 0.036);
  return clamp(edge * 0.078, 0, top);
}

export function roadLevel(way: Way) {
  return way.kind < 20 ? 0.038 : way.kind === 26 ? 0.092 : 0.058 + (way.kind - 20) * 0.007;
}

export type Link = { a: Point; b: Point; start: number; length: number; way: Way };
export function links(way: Way) {
  const out: Link[] = [];
  let start = way.start;
  for (let i = 1; i < way.path.length; i++) {
    const a = way.path[i - 1]!,
      b = way.path[i]!;
    const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (length) out.push({ a, b, length, way, start });
    start += length;
  }
  return out;
}

function onSegment(edge: Link, x: number, z: number) {
  const { a, b, length } = edge;
  const t = clamp(
    ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (length * length),
    0,
    1,
  );
  const distance = Math.hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1]));
  return { distance, along: edge.start + t * length };
}

const hit = (ring: Point[], x: number, z: number, pad: number) => {
  if (inside(x, z, ring)) return true;
  return ring.some((v, i) => closest(x, z, v, ring[(i + 1) % ring.length]!) < pad);
};

type Bucket = {
  buildings: Building[];
  water: Shape[];
  paths: Link[];
  solids: { owner: Landmark; ring: Point[] }[];
};
const key = (x: number, z: number) => Math.floor(z / 64) * 4096 + Math.floor(x / 64);
const empty: Bucket = { buildings: [], water: [], paths: [], solids: [] };

export class Surface {
  private tunnels: Landmark[];
  private bins = new Map<number, Bucket>();
  readonly cells: Map<number, Cell>;
  constructor(
    cells: Cell[],
    readonly landmarks: Landmark[],
  ) {
    this.tunnels = landmarks.filter((l) => l.passage);
    this.cells = new Map(cells.map((c) => [c.id, c]));
    const add = (x: number, z: number, w: number, d: number, place: (b: Bucket) => void) => {
      for (let a = Math.floor((x - w) / 64); a <= Math.floor((x + w) / 64); a++)
        for (let b = Math.floor((z - d) / 64); b <= Math.floor((z + d) / 64); b++) {
          const id = b * 4096 + a;
          let bucket = this.bins.get(id);
          if (!bucket)
            this.bins.set(id, (bucket = { buildings: [], water: [], paths: [], solids: [] }));
          place(bucket);
        }
    };
    // A street-level landmark can now have dozens of discrete feet, lamps
    // and planters. Index the actual obstacles, never the full site radius.
    for (const owner of landmarks)
      for (const ring of owner.solid) {
        const xs = ring.map((p) => p[0]),
          zs = ring.map((p) => p[1]);
        const l = Math.min(...xs),
          r = Math.max(...xs),
          a = Math.min(...zs),
          d = Math.max(...zs);
        add((l + r) / 2, (a + d) / 2, (r - l) / 2 + 0.27, (d - a) / 2 + 0.27, (bucket) =>
          bucket.solids.push({ owner, ring }),
        );
      }
    for (const cell of cells) {
      for (const b of cell.buildings)
        if (!hiddenBuilding(b, landmarks))
          add(b.x, b.z, b.w + 1, b.d + 1, (bucket) => bucket.buildings.push(b));
      for (const s of cell.ground)
        if (s.kind === 1) add(s.x, s.z, s.w, s.d, (bucket) => bucket.water.push(s));
      for (const way of cell.ways)
        for (const link of links(way)) {
          const { a, b } = link,
            pad = way.width / 2 + 1;
          add(
            (a[0] + b[0]) / 2,
            (a[1] + b[1]) / 2,
            Math.abs(a[0] - b[0]) / 2 + pad,
            Math.abs(a[1] - b[1]) / 2 + pad,
            (bucket) => bucket.paths.push(link),
          );
        }
    }
  }
  district(x: number, z: number) {
    const cell = this.cells.get(slot(x, z));
    return cell && districtAt(cell, x, z);
  }
  ground(x: number, z: number) {
    const c = this.cells.get(slot(x, z));
    return c ? elevation(c, x, z) : 0;
  }
  sample(x: number, z: number, under = false) {
    // Only an exposed trench can initiate a descent. At the covered lip
    // advance() retains the under flag until the car reaches the far ramp.
    // A person on the surface above the tunnel still sees ordinary terrain.
    for (const tunnel of this.tunnels) {
      const p = tunnel.passage!(x, z);
      if (p && (under || !p.covered))
        return {
          height: p.height,
          clear: p.clear,
          name: tunnel.name,
          wet: false,
          pier: false,
          building: undefined,
          landmark: p.clear ? undefined : tunnel,
        };
    }
    const bin = this.bins.get(key(x, z)) ?? empty;
    const ground = this.ground(x, z);
    let floor = 0,
      water = false,
      railing = false,
      pier = false,
      name = "";
    for (const edge of bin.paths) {
      const { way } = edge;
      const { distance, along } = onSegment(edge, x, z);
      const side = way.width / 2 - distance;
      if (side < 0) continue;
      if (way.kind < 20) {
        water = true;
        continue;
      }
      const riseHere = rise(way, along);
      if (under && riseHere > 2.12) {
        // The viaduct and its solid supports use the same chainage across cells.
        const stop = Math.round(along / 28) * 28;
        if (
          stop > 0.2 &&
          stop < way.span - 1 &&
          Math.abs(along - stop) < 1.18 &&
          distance < way.width * 0.43 + 0.26
        )
          pier = true;
        continue;
      }
      const h = roadLevel(way) + riseHere;
      // At a bend the round end of one link overlaps the middle of the
      // next one. Use the union of the clear deck at the winning height.
      const rim = riseHere > 0.24 && side < 0.42;
      if (h < floor - 0.001) continue;
      if (Math.abs(h - floor) < 0.001) {
        railing &&= rim;
        continue;
      }
      floor = h;
      railing = rim;
      name = way.name;
    }
    const building = bin.buildings.find(
      (b) =>
        near(b, x, z, 0.26) && hit(b.path, x, z, 0.26) && !b.holes.some((h) => inside(x, z, h)),
    );
    const landmark = bin.solids.find(({ ring }) => hit(ring, x, z, 0.26))?.owner;
    const wet = !floor && (water || bin.water.some((s) => contains(s, x, z)));
    return {
      height: ground + floor,
      name,
      clear: !wet && !pier && !railing && !building && !landmark,
      pier,
      wet,
      building,
      landmark,
    };
  }
  walkable(x: number, z: number, under = false) {
    return !!this.district(x, z) && this.sample(x, z, under).clear;
  }
  grade(x: number, z: number, under = false) {
    return this.sample(x, z, under).height;
  }
  nearestLand(x: number, z: number, maxRadius = 320) {
    if (this.walkable(x, z)) return [x, z] as Point;
    // An arbitrary map selection may be on a roof. Move to open ground,
    // preferring a footway over an equally distant unmapped verge.
    for (let r = 2; r <= maxRadius; r += Math.max(2, r * 0.1)) {
      let best: Point | undefined;
      for (let i = 0; i < 40; i++) {
        const a = (i * Math.PI) / 20,
          u = x + Math.cos(a) * r,
          v = z + Math.sin(a) * r;
        if (!this.walkable(u, v)) continue;
        if (this.sample(u, v).name) return [u, v] as Point;
        best ??= [u, v];
      }
      if (best) return best;
    }
  }
}
