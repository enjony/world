import {
  bank,
  clamp,
  closest,
  coordinate,
  inside,
  islandLevel,
  local,
  nearLine,
  survey,
  worldBounds,
  type Point,
  type Pose,
} from "./geography";
import {
  apron,
  beds,
  bend,
  east,
  end,
  entry,
  fieldPiers,
  ground,
  head,
  hip,
  kiosks,
  outer,
  platform,
  porchPiers,
  side,
  west,
  wingEnd,
  wingHalf,
} from "./site";
import { planted, trees } from "./planting";
import { lamps, signals } from "./crossings";
import { clearance, bridgeBlocked, bridgeSurface } from "./bridge-plan";
export const radius = 0.256;
export function grade(x: number, z: number, under = false) {
  const h = under ? undefined : bridgeSurface(x, z);
  if (h !== undefined) return h;
  if (x < -198) return x < -950 ? 0 : islandLevel;
  if (Math.abs(z) < 32 && x < 19) return platform(x, z);
  if (
    x > 40 &&
    z < -568 &&
    (nearLine(x, z, survey.pozi, 5.2) || nearLine(x, z, survey.taiping, 3.9))
  )
    return 0.039;
  return ground;
}
export type Blocker = (x: number, z: number) => boolean;
const streets: Blocker[] = [];
export function addObstacle(test: Blocker) {
  streets.push(test);
}
const bins = new Map<number, typeof trees>();
for (const tree of trees) {
  for (let k = Math.floor((tree.z - 2) / 20); k <= Math.floor((tree.z + 2) / 20); k++) {
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k)!.push(tree);
  }
}
function stepsFree(x: number, z: number) {
  const v = Math.abs(z),
    d = radius + 0.124;
  const dx = x - head(z);
  if (apron(x, z)) {
    if (
      x < west + d ||
      (x > east - d && v > entry - d) ||
      (v > side - d && Math.abs(dx) > wingHalf - d)
    )
      return false;
    if (Math.abs(x) < 8.79 && v < 12.72) return false;
    return !porchPiers.some(([u, b]) => (x - u) ** 2 + (z - b) ** 2 < 0.69 ** 2);
  }
  if (v > side && v < wingEnd && Math.abs(dx) < wingHalf + d) {
    return Math.abs(dx) <= wingHalf - d;
  }
  if (x > east && x < outer + d && v < end + d) {
    if (x < hip) {
      if (v > entry - d && x < east + d) return false;
      if (x > hip - d && v < bend + d) return false;
      return v < end - d;
    }
    if ((v > entry - d && x > outer - d) || v > end - d || (x < hip + d && v < bend + d))
      return false;
    return true;
  }
  // No sideways step through the plinth or the end of a railing.
  if (x > west - radius && x < east + radius && v <= side + radius) return false;
  return true;
}
export function walkable(x: number, z: number, under = false) {
  const { minX, maxX, minZ, maxZ } = worldBounds;
  if (!Number.isFinite(x) || !Number.isFinite(z) || x < minX || x > maxX || z < minZ || z > maxZ)
    return false;
  if (under) {
    const ceiling = clearance(x, z);
    if (ceiling === undefined || ceiling - grade(x, z, true) < 2.04) return false;
  } else if (bridgeSurface(x, z) !== undefined) return true;
  if (bridgeBlocked(x, z, under)) return false;
  if (x < -950) {
    if (x >= coordinate(survey.west, z) - 0.52) return false;
  } else if (x < -198) {
    if (!inside(x, z, survey.island) || nearLine(x, z, survey.island, 0.5)) return false;
  } else if (x < bank(z) + 0.57 && !apron(x, z)) return false;
  if (x < 51 && Math.abs(z) < 84) {
    if (!stepsFree(x, z)) return false;
    if (
      beds.some((b) => Math.abs(b.x - x) < b.w / 2 + radius && Math.abs(b.z - z) < b.d / 2 + radius)
    )
      return false;
    if (fieldPiers.some(([u, b]) => (u - x) ** 2 + (b - z) ** 2 < 0.54 ** 2)) return false;
    for (const k of kiosks) {
      const [u, v] = local(x, z, k, k.a);
      if (Math.abs(u) < k.w / 2 + radius && Math.abs(v) < k.d / 2 + radius) return false;
    }
  }
  if (
    x > -9 &&
    x < 95 &&
    (signals.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 0.48 ** 2) ||
      lamps.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < 0.453 ** 2))
  )
    return false;
  if (
    bins
      .get(Math.floor(z / 20))
      ?.some((t) => (t.z - z) ** 2 + (t.x - x) ** 2 < (0.268 * t.size + radius) ** 2 && planted(t))
  )
    return false;
  return !streets.some((blocks) => blocks(x, z));
}
// Use the original wall rings for collision even where their detailed
// facades have been removed from the GPU by the visibility system.
export class Footprints {
  private bins = new Map<number, Point[][]>();
  add(path: Point[]) {
    const x = path.map((p) => p[0]),
      z = path.map((p) => p[1]);
    for (
      let i = Math.floor((Math.min(...x) - 1) / 24);
      i <= Math.floor((Math.max(...x) + 1) / 24);
      i++
    ) {
      for (
        let j = Math.floor((Math.min(...z) - 1) / 24);
        j <= Math.floor((Math.max(...z) + 1) / 24);
        j++
      ) {
        const key = i * 1000 + j;
        if (!this.bins.has(key)) this.bins.set(key, []);
        this.bins.get(key)!.push(path);
      }
    }
  }
  blocked = (x: number, z: number) => {
    const rings = this.bins.get(Math.floor(x / 24) * 1000 + Math.floor(z / 24));
    return (
      rings?.some(
        (ring) =>
          inside(x, z, ring) ||
          ring.some((a, i) => closest(x, z, a, ring[(i + 1) % ring.length]!) < radius + 0.15),
      ) ?? false
    );
  };
}
export function move(p: Pose, forward: number, side: number, distance: number) {
  const length = Math.max(1, Math.hypot(forward, side));
  const steps = Math.max(1, Math.ceil(distance / 0.105));
  const dx = ((Math.sin(p.yaw) * forward + Math.cos(p.yaw) * side) * distance) / length / steps;
  const dz = ((-Math.cos(p.yaw) * forward + Math.sin(p.yaw) * side) * distance) / length / steps;
  for (let i = 0; i < steps; i++) {
    const h = grade(p.x, p.z, p.under);
    function step(x: number, z: number) {
      // A step never snaps through a parapet or across a height gap.
      // Keep the ground path under a bridge distinct from the deck above.
      const next = grade(x, z);
      const underneath =
        (p.under || next - h > 0.16 || bridgeBlocked(x, z)) &&
        Math.abs(grade(x, z, true) - h) < 0.161 &&
        clearance(x, z) !== undefined;
      if (!underneath && Math.abs(next - h) >= 0.161) return false;
      if (!walkable(x, z, underneath)) return false;
      if (underneath) p.under = true;
      else delete p.under;
      p.x = x;
      p.z = z;
      return true;
    }
    if (!step(p.x + dx, p.z + dz) && !step(p.x + dx, p.z)) step(p.x, p.z + dz);
  }
}
export function aim(p: Pose, target: Point) {
  return Math.atan2(target[0] - p.x, p.z - target[1]);
}
export const look = (p: Pose, yaw: number, pitch: number) => {
  p.yaw = (p.yaw + yaw) % (2 * Math.PI);
  p.pitch = clamp(p.pitch + pitch, -1.36, 1.36);
};
