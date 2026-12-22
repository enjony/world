import type { Point, Pose } from "./geography";
import { streetPlan } from "./street-plan";
import { resources } from "@libraries/city-runtime/resources";
import files from "virtual:changsha-models";

export type Block = [number, number, "tag" | "levels" | "type", number[]];
export type Street = [number, number, Point[]];
export type Strip = 0 | 1 | 2 | 3 | 4 | 5 | 6;
// These bounds include projecting parts whose first vertex is in another
// band. Survey tests fail when edited polygons outgrow the envelope.
export const footprints: [number, number, number][] = [
  [-3, -1640, -1255],
  [-7, -1332, -927],
  [34, -964, -560],
  [19, -652, -282],
  [103, -336, 42],
  [-14, -18, 367],
  [71, 317, 481],
];
export function range(i: number, p: Pick<Pose, "x" | "z">) {
  const [x, start, end] = footprints[i]!;
  return Math.hypot(Math.max(0, x - p.x), Math.max(0, start - p.z, p.z - end));
}
export const arrivalRadius = 42;
export function districts(p: Pick<Pose, "x" | "z">, distance: number) {
  // The nearest western parcel reaches x=-1135.7 m. Load it before
  // stepping off the last bridge arch, even when prefetch is disabled.
  if (p.x < -170) return p.x < -1135 + distance ? [8] : [];
  const indexes = footprints.map((_, i) => i).filter((i) => range(i, p) < distance);
  if (p.x + distance > 100) indexes.push(7);
  return indexes;
}
export function districtFile(i: number) {
  return i === 8 ? files.west : i === 7 ? files.streets : files[`blocks_${i as Strip}`];
}
// Fetch just the collision data needed to enter the current view. The
// renderer later reads the same verified bytes from the shared queue.
export function landingData(p: Pose) {
  return Promise.all(districts(p, arrivalRadius).map((i) => resources.read(districtFile(i))));
}

export const strip = (z: number) => Math.min(6, Math.max(0, Math.floor((z + 1600) / 320))) as Strip;
async function rows<T>(
  key: "streets" | `blocks_${Strip}`,
  background: boolean,
  signal?: AbortSignal,
) {
  const bytes = await resources.read(files[key], background, signal);
  return new TextDecoder()
    .decode(bytes)
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as T);
}
export const streetData = (background = false, signal?: AbortSignal) =>
  rows<Street>("streets", background, signal).then(streetPlan);
export async function westData(background = false, signal?: AbortSignal) {
  const bytes = await resources.read(files.west, background, signal);
  return JSON.parse(new TextDecoder().decode(bytes)) as Block[];
}
export const blockData = (id: Strip, background = false, signal?: AbortSignal) =>
  rows<Block>(`blocks_${id}`, background, signal);
