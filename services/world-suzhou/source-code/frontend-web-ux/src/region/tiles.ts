import index from "virtual:suzhou-survey-blocks";
import { Resources } from "@libraries/city-runtime/resources";
import { unpack, range, type Cell } from "./survey";

const files = new Map(index.flatMap(([ids, file]) => ids.map((id) => [id, file] as const)));
const requests = new Resources();
const recent = new Map<number, Cell>();
const warmed = new Set<string>();

export const cellsNear = (x: number, z: number, r: number, depth = r) =>
  range(x, z, r, depth).filter((id) => files.has(id));
export function tileIds(x: number, z: number, r: number) {
  return cellsNear(x, z, r).slice(0, 36);
}
export async function readCell(id: number, signal?: AbortSignal) {
  const hit = recent.get(id);
  if (hit) {
    recent.delete(id);
    recent.set(id, hit);
    return hit;
  }
  const raw = await requests.read([files.get(id)!], false, signal);
  const cell = recent.get(id) ?? unpack(raw, id);
  recent.set(id, cell);
  if (recent.size > 70) recent.delete(recent.keys().next().value!);
  return cell;
}
export function warm(x: number, z: number, visible: Set<number>) {
  const chosen = new Map<string, [string, number]>();
  const loaded = new Set([...visible].map((id) => files.get(id)?.[0]));
  for (const id of cellsNear(x, z, 2400)) {
    const file = files.get(id)!;
    if (!loaded.has(file[0])) chosen.set(file[0], file);
    if (chosen.size === 2) break;
  }
  requests.prefetchOnly([...chosen.values()].map((file) => [file]));
  // Queue even while paused. Resources resumes the current neighbourhood on
  // network or visibility changes and never dispatches disabled prefetches.
  for (const file of chosen.values()) {
    if (warmed.has(file[0])) continue;
    warmed.add(file[0]);
    void requests.read([file], true).catch(() => warmed.delete(file[0]));
  }
}
export function pauseWarm() {
  requests.prefetchOnly([]);
}
