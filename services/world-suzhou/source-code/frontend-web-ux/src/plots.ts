import roofs from "../../../data/survey/roofs.json" with { type: "json" };
import { bank, local, sample, transform, type Point, type Lot } from "./geography";

const cache = new Map<number, Lot[]>();
export const span = 64;
const surveyed: Lot[] = (roofs as [number, number, number, number, number, number][]).map(
  ([id, x, z, width, depth, angle]) => ({
    id,
    x,
    z,
    width,
    depth,
    angle,
    height: 3.5 + (id % 3) * 2.4,
  }),
);
const ground = (h: Lot, dx: number, dz: number) =>
  transform(h.x, h.z, h.angle, dx * h.width * 0.5, dz * h.depth * 0.5);
const corners = (h: Lot) => [
  ground(h, -1, -1),
  ground(h, -1, 1),
  ground(h, 1, -1),
  ground(h, 1, 1),
];
function behindLane([x, z]: Point) {
  const { west, road } = bank(z);
  return (x < west - 32 || x > road + 30) && z > -1151;
}
function outside(a: Lot, b: Lot) {
  const [dx, dz] = local(b.x, b.z, a, a.angle),
    t = a.angle - b.angle;
  return (
    2 * Math.abs(dx) >
      a.width + Math.abs(Math.cos(t)) * b.width + Math.abs(Math.sin(t)) * b.depth + 1 ||
    2 * Math.abs(dz) >
      a.depth + Math.abs(Math.cos(t)) * b.depth + Math.abs(Math.sin(t)) * b.width + 1
  );
}
export function plots(i: number) {
  let cached = cache.get(i);
  if (cached) return cached;
  const z0 = i * span;
  const close = surveyed.filter((h) => Math.abs(h.z - z0 - 32) < 86);
  const lots = close.filter((h) => h.z >= z0 && h.z < z0 + span && corners(h).every(behindLane));
  // Missing footprints in OSM are frequent east of the river. Infill
  // follows local lane axes and never replaces or overlaps a recorded lot.
  for (const side of [-1, 1])
    for (let j = 0; j < 5; j++) {
      const z = z0 + 6 + j * 12.68,
        x0 = bank(z).center;
      for (let k = 0; k < 9; k++) {
        const id = 90000 + ((i + 22) * 2 + side) * 1000 + j * 30 + k;
        if (sample(id + 35) < 0.188) continue;
        const dx = (46 + k * 16.8) * side;
        const x = x0 + dx + sample(id + 74) * 2;
        const h = {
          id,
          x,
          z: z + sample(id + 881) * 2 - 1,
          width: 9 + sample(id + 22) * 5.86,
          depth: 5.6 + sample(id + 13) * 2.32,
          angle: -0.088 - 0.076 * sample(id + 954),
          height: 3.17 + Math.floor(sample(id + 208) * 2.26) * 2.8 + sample(id + 702) * 0.547,
        };
        if (corners(h).some((c) => !behindLane(c))) continue;
        if (close.some((b) => !outside(h, b) && !outside(b, h))) continue;
        if (lots.some((b) => !outside(h, b) && !outside(b, h))) continue;
        lots.push(h);
      }
    }
  cache.set(i, lots);
  return lots;
}
