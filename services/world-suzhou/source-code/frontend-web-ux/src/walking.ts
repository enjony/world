import {
  bank,
  bridges,
  clamp,
  closest,
  deck,
  dongbei,
  entryWay,
  houses,
  local,
  profile,
  transform,
  tea,
  worldBounds,
  type Lot,
  type Point,
  type Pose,
} from "./geography";

export interface Obstacle {
  x: number;
  z: number;
  radius: number;
}
export const radius = 0.24;
export const trees: Obstacle[] = [];
for (let i = 0, z = -1130; z < 340; i++, z += 21.75) {
  if (bridges.some((b) => Math.abs(z - b.z) < 7) || Math.abs(z + 76) < 12 || Math.abs(z + 208) < 16)
    continue;
  const { east, west } = bank(z);
  trees.push({ x: i % 3 === 0 ? west - 0.58 : east + 0.69, z, radius: 0.23 });
}
trees.push(
  { x: bank(-216.7).east + 1.56, z: -216.7, radius: 0.3 },
  { x: bank(-202).west - 0.64, z: -202, radius: 0.225 },
);
// Physical footprints are shared with street.ts and lanes.ts. Keep them
// independent of cell lifetime, so changing LOD cannot move a walker.
export const westWillow = {
  x: bank(-213.03).west - 0.622,
  z: -213.03,
  id: 279,
  size: 0.866,
  lean: 0.97,
  radius: 0.22,
};
export const approachTrees = bridges
  .filter((b) => !b.roof)
  .flatMap((b) => {
    const { road, west } = bank(b.z);
    return [-1, 1].map((side) => ({
      x: side > 0 ? road + 5.75 : west - 6.49,
      z: b.z + side * 3.1,
      id: b.id + side,
      bridgeZ: b.z,
      size: 1.355,
      lean: -side * 0.5,
      radius: 0.346,
    }));
  });
export function planterPoints(h: Lot): Point[] {
  if (h.id % 3 === 1) return [];
  return [-1, 1].map((side) =>
    transform(h.x, h.z, h.angle, side * (h.width / 2 - 0.44), h.depth / 2 + 0.316),
  );
}
export const terraceFrame = { x: -78.18, z: -231.79, angle: -1.386 };
export const furniture: Obstacle[] = [];
for (const u of [-3.13, 0, 3.13]) {
  for (const [v, r] of [
    [0.18, 0.59],
    [-0.64, 0.228],
    [1, 0.229],
  ] as const) {
    const [x, z] = transform(tea.x, tea.z, tea.angle, u, v);
    furniture.push({ x, z, radius: r });
  }
}
for (const u of [-4.94, -1.625, 1.625, 4.94]) {
  const [x, z] = transform(tea.x, tea.z, tea.angle, u, tea.depth / 2 - 0.209);
  furniture.push({ x, z, radius: 0.17 });
}
// One bucket per short section. Streaming a new façade cannot change
// collision and walking does not have to scan every planter on the canal.
const streetBins = new Map<number, Obstacle[]>();
const bin = (z: number) => Math.floor(z / 16);
for (const o of [
  ...trees,
  westWillow,
  ...approachTrees,
  ...houses.flatMap((h) => planterPoints(h).map(([x, z]) => ({ x, z, radius: 0.238 }))),
]) {
  const padding = o.radius + radius;
  for (let i = bin(o.z - padding); i <= bin(o.z + padding); i++) {
    const bucket = streetBins.get(i);
    if (bucket) bucket.push(o);
    else streetBins.set(i, [o]);
  }
}

export interface GardenWalk {
  floor(x: number, z: number): number;
  clear(x: number, z: number): boolean;
}
let garden: GardenWalk | undefined;
export function registerGarden(walk: GardenWalk) {
  garden = walk;
}
// The side pavements and their obstacles arrive with the Dongbei district.
type AvenueWalk = (x: number, z: number, clearance: number) => number | false | undefined;
let avenue: AvenueWalk | undefined;
let museum: AvenueWalk | undefined;
export function registerMuseum(walk: AvenueWalk) {
  museum = walk;
}
export function registerAvenue(walk: AvenueWalk) {
  avenue = walk;
}
// Match the two paved sections at the northern end of Pingjiang Road.
// The centerline of the eastern garden path reaches Dongbei at x=-249.6.
const junction: Point[] = [[profile[0]![3], -1149.7], [-214.2, -1164.4], dongbei.at(-1)!];
function inGardenDistrict(x: number, z: number) {
  return (z < -1150 && x < -242) || (z < -1100 && x < -315);
}
export function grade(x: number, z: number) {
  for (const b of bridges) {
    if (Math.abs(b.z - z) > 6) continue;
    const [u, v] = local(x, z, b, b.axis);
    if (Math.abs(u) <= b.length / 2 && Math.abs(v) <= b.width / 2) return deck(b, u) + 0.04;
  }
  if (z < -1100 && onRibbon(entryWay, x, z, 1.98)) return 0.051;
  if (z < -1050 && onRibbon(dongbei, x, z, 6.48)) return 0.042;
  const forecourt = museum?.(x, z, 0);
  if (forecourt) return forecourt;
  const pavement = z < -1050 ? avenue?.(x, z, 0) : undefined;
  if (inGardenDistrict(x, z) && garden) return Math.max(garden.floor(x, z), pavement || 0);
  if (pavement) return pavement;
  if (Math.abs(z - tea.z) < 7) {
    const [u, v] = local(x, z, tea, tea.angle);
    if (Math.abs(u) < tea.width / 2 && Math.abs(v) < tea.depth / 2) return 0.139;
  }
  if (z < -1149 && onRibbon(junction, x, z, 4)) return 0.037;
  const { west, road } = bank(z);
  return x >= west - 17 && x <= road + 6 ? 0.012 : 0;
}
function onRibbon(way: Point[], x: number, z: number, half: number) {
  // The ribbon has perpendicular end cuts. A rounded endpoint would
  // extend the walking area almost six metres into the empty meadow.
  const beyond = ([a, b]: Point, [u, v]: Point) => (x - a) * (u - a) + (z - b) * (v - b) < -0.0001;
  if (beyond(way[0]!, way[1]!) || beyond(way.at(-1)!, way.at(-2)!)) return false;
  return way.some((pt, i) => i && closest(x, z, way[i - 1]!, pt) < half);
}
export function walkable(x: number, z: number) {
  const { minX, maxX, minZ, maxZ } = worldBounds;
  if (!Number.isFinite(x) || !Number.isFinite(z) || z < minZ || z > maxZ || x < minX || x > maxX)
    return false;
  for (const b of bridges) {
    if (Math.abs(z - b.z) > 6) continue;
    const [u, v] = local(x, z, b, b.axis);
    const half = b.length / 2;
    const lateral = Math.abs(v);
    // Rounded rail ends keep the landing open while the deck stays
    // protected all the way past the last stone pier or timber foot.
    const inset = b.roof ? 0.092 : 0.127;
    const reach = half - (b.roof ? 0.16 : 0.3);
    const postRadius = b.roof ? 0.18 : 0.142;
    if (
      Math.hypot(Math.max(0, Math.abs(u) - reach), lateral - (b.width / 2 - inset)) <
      radius + postRadius
    )
      return false;
    if (Math.abs(u) <= half && lateral < b.width / 2) return true;
  }
  // The museum lights project into the edge of the road. Honour their
  // clearance even where the higher Dongbei paving supplies the floor.
  const forecourt = museum?.(x, z, radius);
  if (forecourt !== undefined) return forecourt !== false;
  if (z < -1050 && onRibbon(dongbei, x, z, 5.8)) return true;
  const pavement = z < -1050 ? avenue?.(x, z, radius) : undefined;
  if (pavement !== undefined) return pavement !== false;
  if (inGardenDistrict(x, z)) return garden?.clear(x, z) ?? false;
  if (z < -1150) return onRibbon(junction, x, z, 3.65);
  const { east, west, road } = bank(z);
  if (x < west - 18 || x > road + 15 || (x > west - radius - 0.092 && x < east + radius + 0.245))
    return false;
  for (const h of houses) {
    if (Math.abs(z - h.z) > 12) continue;
    const [u, v] = local(x, z, h, h.angle);
    if (Math.abs(u) < h.width / 2 + radius + 0.04 && Math.abs(v) < h.depth / 2 + radius + 0.158)
      return false;
  }
  if (streetBins.get(bin(z))?.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + radius))
    return false;
  if (Math.abs(z - terraceFrame.z) < 5) {
    const [u, v] = local(x, z, terraceFrame, terraceFrame.angle);
    // Closed parapet, solid side walls and the house at the back.
    if (Math.abs(u) < 3.64 + radius && v > -1.16 - radius && v < 1.68 + radius) return false;
  }
  if (Math.abs(z - tea.z) < 7) {
    const [u, v] = local(x, z, tea, tea.angle);
    if (Math.abs(u) < tea.width / 2 + radius && Math.abs(v) < tea.depth / 2 + radius) {
      if (v < -tea.depth / 2 + 0.76 || Math.abs(u) > tea.width / 2 - 0.49) return false;
      if (furniture.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + radius)) return false;
    }
  }
  return true;
}
export function move(p: Pose, forward: number, side: number, distance: number) {
  const length = Math.max(1, Math.hypot(forward, side));
  const steps = Math.max(1, Math.ceil(distance / 0.105));
  const dx = ((Math.sin(p.yaw) * forward + Math.cos(p.yaw) * side) * distance) / length / steps;
  const dz = ((-Math.cos(p.yaw) * forward + Math.sin(p.yaw) * side) * distance) / length / steps;
  for (let i = 0; i < steps; i++) {
    const h = grade(p.x, p.z);
    const check = (x: number, z: number) => walkable(x, z) && Math.abs(grade(x, z) - h) < 0.161;
    if (check(p.x + dx, p.z + dz)) {
      p.x += dx;
      p.z += dz;
    } else if (check(p.x + dx, p.z)) p.x += dx;
    else if (check(p.x, p.z + dz)) p.z += dz;
  }
}
export function aim(p: Pose, target: Point) {
  return Math.atan2(target[0] - p.x, p.z - target[1]);
}
export const look = (p: Pose, yaw: number, pitch: number) => {
  p.yaw = (p.yaw + yaw) % (2 * Math.PI);
  p.pitch = clamp(p.pitch + pitch, -1.36, 1.36);
};
