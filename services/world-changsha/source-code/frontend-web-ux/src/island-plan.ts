import { routes, pond, pier, gallery, footprints } from "./park-paths";
export { routes, pond, pier, wood, gallery, footprints } from "./park-paths";
import park from "../../../data/survey/park.json" with { type: "json" };
import { inside, local, nearLine, survey, transform, type Point } from "./geography";
import { greenway } from "./planting";

type Ring = Point[];
export const [crossingId, crossingWidth, crossing] = routes.find(([id]) => id === 1561858763)!;
const westApproach = routes.find(([id]) => id === 1561858766)![2][1]!;
// Mitred joints at the bends. The handrails use the same edge coordinates
// as the planks, so the diagonal stretches cannot clip across a corner.
function edge(sign: number) {
  const normal = (a: Point, b: Point) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      d = Math.hypot(dx, dz);
    return [-dz / d, dx / d] as const;
  };
  return crossing.map((p, i): Point => {
    const a = normal(i === 0 ? westApproach : crossing[i - 1]!, p);
    const c = normal(
      crossing[Math.min(i, crossing.length - 2)]!,
      crossing[Math.min(i + 1, crossing.length - 1)]!,
    );
    const offset = (sign * (crossingWidth / 2 - 0.065)) / (1 + a[0] * c[0] + a[1] * c[1]);
    return [p[0] + (a[0] + c[0]) * offset, p[1] + (a[1] + c[1]) * offset];
  });
}
export const rails = [edge(1), edge(-1)] as const;

export type Frame = { x: number; z: number; angle: number; width: number; depth: number };
export function rectangle(line: Ring, start = 0, end = 1): Frame {
  const a = line[start]!,
    b = line[end]!;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const q = line.map(([x, z]) => transform(0, 0, -angle, x - a[0], z - a[1]));
  const us = q.map((p) => p[0]),
    vs = q.map((p) => p[1]);
  const u = Math.min(...us),
    v = Math.min(...vs),
    width = Math.max(...us) - u,
    depth = Math.max(...vs) - v;
  const [x, z] = transform(a[0], a[1], angle, u + width / 2, v + depth / 2);
  return { x, z, angle, width, depth };
}

// Retain the T-shaped footprint beside the landing as two adjoining wings.
// The customs house has its arcaded principal elevation on the east.
export const houses = footprints.flatMap(([id, h, ring]) => {
  const house = (plan: Frame, wing = false) => ({ ...plan, id, height: h || 8.1, wing });
  if (id === 1025997508) {
    const pick = (...indices: number[]) => indices.map((i) => ring[i]!);
    return [house(rectangle(pick(0, 1, 2, 7))), house(rectangle(pick(6, 3, 4, 5)), true)];
  }
  return [house(id === 1025997507 ? rectangle(ring, 2, 1) : rectangle(ring))];
});

export const gate = rectangle(park.gate as Ring, 0, 4);
export const gazebos = (park.gazebos as [number, Ring][]).map(([, ring]) => rectangle(ring));
export const galleryPosts = [...gallery];
const supports: Point[] = [...galleryPosts];
export function pillars(q: Frame) {
  const u = q.width / 2 - 0.24,
    v = q.depth / 2 - 0.24;
  const out: Point[] = [];
  for (const x of q === gate ? [-u, -3.98, 3.98, u] : [-u, u]) {
    for (const z of [-v, v]) out.push(transform(q.x, q.z, q.angle, x, z));
  }
  return out;
}
for (const frame of [gate, ...gazebos]) supports.push(...pillars(frame));

// Furnishings and planting layouts are inferred, not additional survey data.
// Positions are measured along and to the side of the pedestrian avenue.
function alongside(
  point: Point,
  angle: number,
  distance: number,
  offset: number,
  width: number,
  depth: number,
): Frame {
  const [x, z] = transform(...point, angle, distance, offset);
  return { x, z, angle: angle + (offset > 0 ? Math.PI : 0), width, depth };
}
const [rampX, rampZ] = survey.islandRamp[0]!;
const bend = greenway.findIndex(([x, z]) => Math.hypot(x - rampX, z - rampZ) < 5);
const landing = greenway[bend]!;
const heading = ([x, z]: Point) => Math.atan2(z - landing[1], x - landing[0]);
const up = heading(greenway[bend - 1]!);
const down = heading(greenway[bend + 1]!);
const place = (angle: number, d: number, s: number, w: number, h: number) =>
  alongside(landing, angle, d, s, w, h);
export const beds = [
  place(up, 9.8, -4.75, 6.4, 2.18),
  place(up, 13.4, 4.62, 8.2, 2.1),
  place(up, 21.6, -4.73, 5.6, 2.08),
  place(down, 20, 4.85, 10.1, 2.65),
  place(down, 34.8, 4.69, 5.7, 2.01),
  alongside([-641.1, -784.2], 1.767, 13, -4.63, 7.1, 2.31),
  alongside([-641.1, -784.2], 1.767, 13, 4.78, 7.1, 2.31),
];
export const seats = [
  place(up, 6.7, 4.18, 1.94, 0.66),
  place(up, 15.8, -4.15, 1.94, 0.66),
  place(down, 11.9, 4.32, 1.94, 0.66),
  place(down, 29.3, 4.23, 1.94, 0.66),
  alongside([-641.1, -784.2], 1.767, 20, 4.28, 1.94, 0.66),
];
export const lanterns = [
  place(up, 18.9, 4.35, 0.48, 0.48),
  place(up, 5.9, -4.55, 0.48, 0.48),
  place(down, 9.4, 4.5, 0.48, 0.48),
  place(down, 38.7, 4.25, 0.48, 0.48),
  alongside([-641.1, -784.2], 1.767, -9, 4.1, 0.48, 0.48),
  alongside([-641.1, -784.2], 1.767, -9, -4.1, 0.48, 0.48),
];
export const orchard: Point[] = [
  [-620, -858],
  [-615.7, -854.7],
  [-613.3, -860],
  [-610, -854],
  [-607.7, -861],
  [-657, -853.8],
  [-651.9, -848.8],
  [-653.2, -840.4],
  [-650.1, -844],
  [-657.3, -845.7],
];
const furniture = [...seats, ...beds, ...lanterns];
function nearby(x: number, z: number, q: Frame, pad: number) {
  const [u, v] = local(x, z, q, q.angle);
  return Math.abs(u) < q.width / 2 + pad && Math.abs(v) < q.depth / 2 + pad;
}
function outskirts(x: number, z: number) {
  return x < -790 || x > -500 || z < -1090 || z > -670;
}
export function islandBlocked(x: number, z: number) {
  if (outskirts(x, z)) return false;
  if (houses.some((h) => nearby(x, z, h, 0.32))) return true;
  if (supports.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 0.22)) return true;
  if (orchard.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 0.195)) return true;
  if (furniture.some((q) => nearby(x, z, q, 0.266))) return true;
  if (rails.some((line) => nearLine(x, z, line, 0.334))) return true;
  return inside(x, z, pond) && !inside(x, z, pier) && !nearLine(x, z, crossing, 0.96);
}
export function reserveIsland(x: number, z: number) {
  if (outskirts(x, z)) return false;
  if (houses.some((h) => nearby(x, z, h, 3.2))) return true;
  if ([gate, ...gazebos].some((q) => nearby(x, z, q, 2.7))) return true;
  if (furniture.some((q) => nearby(x, z, q, 1.19))) return true;
  if (orchard.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 9)) return true;
  if (
    inside(x, z, pond) ||
    inside(x, z, pier) ||
    inside(x, z, gallery) ||
    nearLine(x, z, gallery, 1.5)
  )
    return true;
  return routes.some(([, width, line]) => nearLine(x, z, line, width / 2 + 0.86));
}
