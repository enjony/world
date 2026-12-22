import { clamp, local, survey, transform, type Point } from "./geography";
import { gate } from "./site";

export const gatePosts = [-6.04, -3.1, 3.1, 6.04];
export const footing = { width: 1.02, depth: 1.94 };
// Only the north stone gate has a surveyed footprint. The matching southern
// arch in the Jiefang West Road photograph is an inferred reconstruction,
// set 6.6 m inside the last mapped pedestrian point, square to that segment.
// The resulting apron clears the parallel 7 m carriageway on the north side.
const [endX, endZ] = survey.taiping.at(-1)!,
  [prevX, prevZ] = survey.taiping.at(-2)!;
const angle = Math.atan2(prevX - endX, endZ - prevZ);
const [x, z] = transform(endX, endZ, angle, 0, -6.6);
export const gates = [gate, { x, z, angle }];

export type Front = {
  x: number;
  z: number;
  angle: number;
  width: number;
  height: number;
  projection: number;
};

const fronts = new Map<string, Front>();
export const shopFronts = () => fronts.values();

// The north entrance opens into a wide forecourt. Past the first side lane the
// front row narrows, sometimes to under two metres from the mapped centreline.
// Restrict the search to that row so rear courtyard walls keep their windows.
function frontageDepth(x: number, z: number) {
  if (z > -710) return 10.7;
  if (z < -1042) return 10.2;
  if (x > 313.8 && (z < -1012 || z > -858)) return 8.6;
  return 5.75;
}

// Called once per arriving survey ring. Retain the actual building as the rear
// of the shop. Only the low houses replace the full street elevation. Taller
// commercial blocks keep their upper windows above the ground-floor arcade.
export function registerShop(path: Point[], height: number) {
  if (
    height > 33 ||
    !path.some(
      ([x, z]) =>
        (x > 286 && x < 340 && z > -1130 && z < -749) ||
        (x > 42 && x < 320 && z > -670 && z < -592),
    )
  )
    return false;
  let pick: Front | undefined;
  for (let i = 0; i < path.length; i++) {
    const [a, b] = path[i]!,
      [c, d] = path[(i + 1) % path.length]!;
    const x = (a + c) / 2,
      z = (b + d) / 2;
    const width = Math.hypot(c - a, d - b);
    if (width < (height > 11 ? 13 : 2.2) || (pick && width <= pick.width)) continue;
    const road = z > -710 ? survey.pozi : survey.taiping;
    let limit = frontageDepth(x, z),
      normal = 0;
    for (let j = 1; j < road.length; j++) {
      const [u, v] = road[j - 1]!,
        [m, n] = road[j]!;
      const du = m - u,
        dv = n - v;
      const t = clamp(((x - u) * du + (z - v) * dv) / (du * du + dv * dv), 0, 1);
      const dx = u + t * du - x,
        dz = v + t * dv - z;
      const gap = Math.hypot(dx, dz);
      if (gap < limit) {
        limit = gap;
        // Survey rings wind clockwise on the map. Point the local +Z out.
        normal = ((d - b) * dx - (c - a) * dz) / width;
      }
    }
    if (normal <= 0.93 * limit) continue;
    pick = {
      x,
      z,
      width,
      height,
      angle: Math.atan2(b - d, a - c),
      projection: clamp((limit - 1) * 0.14, 0.16, 0.56),
    };
  }
  if (!pick) return false;
  fronts.set(pick.x + "," + pick.z, pick);
  return height <= 11;
}

// Freestanding lanterns occupy only the generous parts of the two pavements.
// The tighter stretch of Taiping uses wall-mounted lanterns instead.
export const lamps: { x: number; z: number; angle: number }[] = [];
function verge(line: Point[], first: number, last: number, spacing: number, offset: number) {
  let at = first,
    station = 0;
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1]!,
      [u, v] = line[i]!;
    const length = Math.hypot(u - x, v - z),
      angle = Math.atan2(v - z, u - x);
    while (at < station + length && at < last) {
      for (const side of [-1, 1]) {
        const [a, b] = transform(x, z, angle, at - station, offset * side);
        lamps.push({ x: a, z: b, angle: side > 0 ? angle + Math.PI : angle });
      }
      at += spacing;
    }
    station += length;
  }
}
verge(survey.taiping, 37, 126, 20.9, 3.02);
verge(survey.pozi, 18, 245, 23.9, 4.08);

const radius = 0.256;
export function marketBlocked(x: number, z: number) {
  if (x < 30 || x > 342 || z < -1154 || z > -583) return false;
  for (const gate of gates)
    if (Math.abs(z - gate.z) < 2) {
      const [u, v] = local(x, z, gate, gate.angle);
      if (
        Math.abs(v) < footing.depth / 2 + radius &&
        gatePosts.some((p) => Math.abs(u - p) < footing.width / 2 + radius)
      )
        return true;
    }
  if (lamps.some((l) => (l.x - x) ** 2 + (l.z - z) ** 2 < (0.23 + radius) ** 2)) return true;
  for (const f of fronts.values()) {
    const reach = f.width / 2 + 1;
    if (Math.abs(z - f.z) > reach || Math.abs(x - f.x) > reach) continue;
    const [u, v] = local(x, z, f, f.angle);
    if (Math.abs(u) <= f.width / 2 + radius && v >= -radius && v < f.projection + radius)
      return true;
  }
  return false;
}
