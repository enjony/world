import { sepangGrade } from "./sepang-grade";
import { standFloor } from "./athletics";
import {
  diningFloor,
  distance,
  ground,
  inverse,
  along,
  local,
  clamp,
  smooth,
  slope,
  stairFloor,
  stairEdge,
  stairStation,
  upper,
  lower,
  type Point,
  type UV,
} from "./survey";

export const lakeLevel = -1.12;
// Walk the outline clockwise, including both concave bays at the bridge.
const wet: UV[] = [
  [2240, 1312],
  [2265, 1280],
  [2330, 1270],
  [2362, 1280],
  [2412, 1326],
  [2466, 1352],
  [2556, 1373],
  [2624, 1394],
  [2666, 1444],
  [2665, 1518],
  [2688, 1567],
  [2724, 1604],
  [2809, 1660],
  [2827, 1698],
  [2799, 1757],
  [2771, 1797],
  [2754, 1879],
  [2724, 1928],
  [2677, 1948],
  [2637, 1925],
  [2603, 1871],
  [2536, 1842],
  [2472, 1803],
  [2424, 1751],
  [2357, 1712],
  [2293, 1667],
  [2266, 1611],
  [2284, 1574],
  [2328, 1555],
  [2397, 1556],
  [2440, 1571],
  [2499, 1591],
  [2544, 1590],
  [2571, 1573],
  [2566, 1540],
  [2501, 1500],
  [2416, 1473],
  [2379, 1462],
  [2329, 1436],
  [2306, 1398],
  [2266, 1380],
  [2244, 1357],
];
export function spline(points: Point[], loop: boolean, step = 2) {
  const path: Point[] = [];
  const n = points.length;
  const at = (i: number) => points[loop ? (i + n) % n : clamp(i, 0, n - 1)]!;
  for (let i = 0; i < n - (loop ? 0 : 1); i++) {
    const a = at(i - 1),
      b = at(i),
      c = at(i + 1),
      d = at(i + 2);
    const k = Math.max(2, Math.ceil(distance(b, c) / step));
    for (let j = 0; j < k; j++) {
      const u = j / k;
      const interp = (key: "x" | "z") =>
        b[key] +
        0.5 *
          u *
          (c[key] -
            a[key] +
            u *
              (2 * a[key] -
                5 * b[key] +
                4 * c[key] -
                d[key] +
                u * (3 * (b[key] - c[key]) + d[key] - a[key])));
      path.push({ x: interp("x"), z: interp("z") });
    }
  }
  if (!loop) path.push(at(n - 1));
  return path;
}
export const shore = spline(
  wet.map(([u, v]) => ground(u, v, lakeLevel)),
  true,
  1.2,
);
export const bridge = along(ground(2541, 1551), ground(2702, 1551));
export const bridgeLength = 40.25,
  bridgeWidth = 4.9;
export const island = along(ground(2267, 1321), ground(2323, 1281));
// Tour 171 looks across an unbroken curved lip towards the central stair.
// The public walk enters from the left. The short rear landing in 169 ends
// at the glazed service doors. Measure both in the stage's local frame.
export const stageRadius = 11.9;
export const islandPromenade = { inner: 16.88, outer: 20, angle: 1.16, height: 0.135 };
export const islandAccess = {
  start: -23.5,
  end: -9.85,
  z: -3.95,
  half: 1.6,
  approach: 9,
  shoulder: 2.08,
};
// The forward fan stands across the walk from the rear spring.
export const islandSpring = { x: 12.3, z: -6.5 };
export const islandPier = { start: 10.82, end: 16.25, half: 1.85 };
export const islandRails = [-1, 1].flatMap((s) => {
  const z = islandAccess.z + s * (islandAccess.half - 0.07),
    x = s * (islandPier.half - 0.07);
  const rim = -Math.sqrt(stageRadius ** 2 - z * z);
  return [
    { x: (islandAccess.start + rim) / 2, z, w: rim - islandAccess.start, d: 0, count: 5 },
    {
      x,
      z: (islandPier.start + islandPier.end) / 2,
      w: 0,
      d: islandPier.end - islandPier.start,
      count: 2,
    },
  ];
});
const minX = Math.floor(Math.min(...shore.map((p) => p.x))) - 16;
const minZ = Math.floor(Math.min(...shore.map((p) => p.z))) - 16;
const width = Math.ceil(Math.max(...shore.map((p) => p.x))) - minX + 17;
const depth = Math.ceil(Math.max(...shore.map((p) => p.z))) - minZ + 17;

// Signed distance to the original sampled shoreline in metres. Rasterise
// once rather than testing every segment for each planting and mesh node.
function distanceField() {
  const field = new Float32Array(width * depth).fill(12);
  // Project onto the spline segments. Measuring only to the samples
  // leaves scallops in the interpolated zero crossing at the waterline.
  for (const [n, p] of shore.entries()) {
    const q = shore[(n + 1) % shore.length]!;
    const u = p.x - minX,
      v = p.z - minZ,
      dx = q.x - p.x,
      dz = q.z - p.z;
    const scale = 1 / (dx * dx + dz * dz);
    for (let i = Math.floor(v) - 12; i <= v + 12; i++)
      for (let j = Math.floor(u) - 12; j <= u + 12; j++) {
        const k = i * width + j;
        const t = clamp(((j - u) * dx + (i - v) * dz) * scale, 0, 1);
        field[k] = Math.min(field[k]!, Math.sqrt((j - u - t * dx) ** 2 + (i - v - t * dz) ** 2));
      }
  }
  for (let zi = 0; zi < depth; zi++) {
    const z = zi + minZ,
      edges: number[] = [];
    for (let i = 0; i < shore.length; i++) {
      const a = shore[i]!,
        b = shore[(i + 1) % shore.length]!;
      if (a.z > z !== b.z > z) edges.push(((z - a.z) / (b.z - a.z)) * (b.x - a.x) + a.x - minX);
    }
    edges.sort((a, b) => a - b);
    for (let i = 0; i < edges.length; i += 2)
      for (let j = Math.ceil(edges[i]!); j < edges[i + 1]!; j++) field[zi * width + j]! *= -1;
  }
  return field;
}
const field = distanceField();
export function shoreDistance(x: number, z: number) {
  const u = x - minX,
    v = z - minZ;
  if (u < 0 || v < 0 || u >= width - 1 || v >= depth - 1) return 12;
  const j = Math.floor(u),
    i = Math.floor(v),
    k = i * width + j,
    t = u - j,
    s = v - i;
  return (
    (field[k]! * (1 - t) + field[k + 1]! * t) * (1 - s) +
    (field[k + width]! * (1 - t) + field[k + width + 1]! * t) * s
  );
}

// The chart's sampling stations also set out the established tree rows.
// Cut the circular recess under the retaining wall without moving those
// stations. Terrain, the lake shader and navigation use the same union.
export function lakeDistance(x: number, z: number) {
  const bank = shoreDistance(x, z);
  const dx = x - island.x,
    dz = z - island.z;
  if (dx * dx + dz * dz > 900) return bank;
  const r = Math.hypot(dx, dz);
  return Math.min(bank, r - islandPromenade.inner - 0.36);
}

export function land(x: number, z: number) {
  if (x < -530 || x > 465 || z < -610 || z > 225) return sepangGrade(x, z, 0);
  const d = lakeDistance(x, z);
  if (d <= 0) return lakeLevel + Math.max(-4, d * 0.64);
  const gallery = inverse(island, { x, z });
  const r = Math.hypot(gallery.x, gallery.z);
  // The level walk has a masonry retaining wall. Raise the earthen
  // tiers from its outer edge, meeting the unchanged upper lawn.
  const front = -gallery.z / Math.max(0.1, r);
  const seating = smooth(0.25, 0.39, front);
  const base = r < 29 ? 18 + 1.62 * seating : 18;
  const grade = ((r - base) / (29 - base)) * (11 / 15.84);
  const fan = 2.74 * smooth(0, 0.17, front) * clamp(grade, 0, 1) * (1 - smooth(34, 49, r));
  // Cut the approach into the sloping bank just under the wooden sill.
  // Feather the sides and the lake end, leaving the surveyed waterline.
  let landing = 0,
    gradeY = 0.19;
  if (gallery.x < -13 && gallery.x > islandAccess.start - islandAccess.approach) {
    const across = Math.abs(gallery.z - islandAccess.z) - islandAccess.half;
    const along = islandAccess.start - gallery.x;
    // The brick path joins diagonally. Ease its grade over the last
    // nine metres while keeping the planting strip beside it intact.
    const upper = gallery.z < islandAccess.z;
    const apron = upper ? smooth(4.2, 2.12, across) : smooth(islandAccess.shoulder, 0.32, across);
    const link = smooth(-4.8, -6.6, gallery.z) * smooth(-21, -18.8, gallery.x);
    gradeY -= 0.08 * link;
    landing = smooth(0, 2.4 - link, d) * apron * smooth(islandAccess.approach, 1.35, along);
  }
  // The fan reaches the shore on both flanks. Join its actual height,
  // keeping the signed waterline and the submerged bed in agreement.
  // Continue the bed tangent above the waterline so terrain triangles
  // straddling it intersect the lake smoothly on both mesh densities.
  if (d < 5) {
    const length = 5 - 2.58 * seating * smooth(25, 23, r);
    const bank =
      lakeLevel +
      smooth(0, length, d) * (fan - lakeLevel) +
      0.64 * d * Math.max(0, 1 - d / 2.45) ** 2;
    return bank + landing * (gradeY - bank);
  }
  const hill = (cx: number, cz: number, w: number, h: number) =>
    smooth(1, 0, ((x - cx) / w) ** 2 + ((z - cz) / h) ** 2);
  const terrain = hill(-250, -152, 113, 99) * 12 + hill(-325, -221, 145, 102) * 10;
  // Lower the earthen core slightly under the stair treads.
  const q = stairStation(x, z);
  const cut =
    Math.abs(x) <= stairEdge
      ? smooth(upper - 0.62, upper + 0.4, q) * (1 - smooth(lower - 0.08, lower + 0.73, q))
      : 0;
  const y = sepangGrade(x, z, slope(x, z, q)) + terrain + fan - cut * 0.24;
  return y + landing * (gradeY - y);
}

export function spanHeight(x: number) {
  return 0.08 + 1.48 * Math.cos((Math.PI * x) / bridgeLength);
}
export function deckAt(q: Point) {
  const p = inverse(bridge, q);
  return Math.abs(p.z) < bridgeWidth / 2 && Math.abs(p.x) <= bridgeLength / 2
    ? spanHeight(p.x)
    : undefined;
}
export function islandFloor(q: Point, margin = 0) {
  if (Math.abs(q.x - island.x) > 25 || Math.abs(q.z - island.z) > 25) return;
  const p = inverse(island, q),
    r = Math.hypot(p.x, p.z);
  if (
    r < stageRadius - margin ||
    (p.x > islandAccess.start &&
      p.x < islandAccess.end &&
      Math.abs(p.z - islandAccess.z) < islandAccess.half - margin) ||
    (p.z > islandPier.start &&
      p.z < islandPier.end - margin &&
      Math.abs(p.x) < islandPier.half - margin)
  )
    return 0.23;
  const { inner, outer, angle, height } = islandPromenade;
  if (r >= inner + margin && r < outer && -p.z > r * Math.cos(angle)) return height;
}
export function support(x: number, z: number) {
  const steps = stairFloor(x, z);
  if (steps !== undefined) return steps;
  const deck = deckAt({ x, z });
  if (deck !== undefined) return deck;
  const stage = islandFloor({ x, z });
  if (stage !== undefined) return stage;
  const terrace = standFloor({ x, z });
  if (terrace) return terrace;
  const dining = diningFloor({ x, z });
  if (dining) return dining;
  return land(x, z);
}
export function bridgePoint(x: number, z = 0) {
  return local(bridge, x, z);
}
