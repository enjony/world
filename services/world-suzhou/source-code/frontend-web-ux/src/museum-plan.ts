import survey from "../../../data/survey/museum.json" with { type: "json" };
import { inside, local, museumGate, transform, type Point } from "./geography";

export const museumBuildings = survey.buildings as [number, Point[]][];
export const courtyard = survey.court as Point[];
export const pool = survey.pool as Point[];

export const gardenPines: Point[] = [
  [-10.4, -19.56],
  [10.36, -6.91],
];
export const streetPots = [-48, -32, -22, -13, 18.9, 30, 40.5];
export const streetLights = [-39, -23.9, -8.4, 15.6, 29, 42.5];
export const courtLights: Point[] = [
  [-3.73, -18.94],
  [3.79, -18.94],
];
export const lightBase = { width: 0.395, depth: 0.432 };
export const rearPlinth = { v: -28.241, depth: 0.416 };
export const doorRunner = { v: 4.326, width: 7.614, depth: 1.662, top: 0.0675 };
export function museumPoint(u: number, v: number) {
  return transform(museumGate.x, museumGate.z, museumGate.angle, u, v);
}

// The walk ends at the glass doors. The four diagonal facets of the hall,
// planted stone bowls and the open entrance share the local gate axes.
export function museumFloor(x: number, z: number, r: number) {
  if (x > -542 || z > -1060 || z < -1135) return;
  const [u, v] = local(x, z, museumGate, museumGate.angle);
  const w = Math.abs(u);
  if (v > 8.9 || v < -28.64 || u < -56 || u > 51.4) return;
  const onRunner =
    w <= doorRunner.width / 2 && Math.abs(Math.abs(v) - doorRunner.v) <= doorRunner.depth / 2;
  if (v > 3.9 + r) {
    if (streetPots.some((at) => Math.hypot(u - at, v - 5.46) < 0.893 + r)) return false;
    if (streetLights.some((at) => Math.hypot(u - at, v - 6.19) < 0.146 + r)) return false;
    return onRunner ? doorRunner.top : 0.034;
  }
  if (v > -3.12 - r && w > 3.85 - r) return false;
  if (w > 15.28 - r || v < rearPlinth.v + rearPlinth.depth / 2 + r) return false;
  if (v < -22.82 + r && (w < 4.58 + r || (w < 8.7 + r && w + v < -18.57 + 1.415 * r))) return false;
  if (gardenPines.some(([a, b]) => Math.hypot(u - a, v - b) < 2.02 + r)) return false;
  for (const [a, b] of courtLights) {
    const dx = Math.max(0, Math.abs(u - a) - lightBase.width / 2);
    const dz = Math.max(0, Math.abs(v - b) - lightBase.depth / 2);
    if (dx * dx + dz * dz <= r * r) return false;
  }
  if (onRunner) return doorRunner.top;
  return inside(x, z, courtyard) ? 0.065 : 0.056;
}
