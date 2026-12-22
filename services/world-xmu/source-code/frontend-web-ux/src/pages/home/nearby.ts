import type { Camera } from "three";
import { edgeDistance, furong, lakeLevel, reservoir, map } from "./geography";
import { dockHeight, dockOrigin, nearBoatYard } from "./training-dock";
import { dockFile, warmNearby } from "./model-transfer";
import { canWarm, prepareModules } from "../../shared/warm";

export const dockRange = 680;
type Dock = boolean | "behind";

export function needsDeck(x: number, z: number, margin: number) {
  return nearBoatYard(x, z, margin) || dockHeight(x, z) !== undefined;
}

// Beyond 500 m the lake reflection is out of range. Check the camera-space
// depth after drawing. Positive Z is behind the camera. Allow for the full
// pier and, on high quality, its shadow at the lowest sun angle.
export function dockBehind(camera: Camera, high: boolean) {
  const m = camera.matrixWorldInverse.elements;
  const z = m[2] * dockOrigin.x + m[6] * lakeLevel + m[10] * dockOrigin.z + m[14];
  return z > (high ? 410 : 70);
}

export const monumentRange = 240;
export function monumentSites() {
  return [
    { name: "chen-jiageng", x: -986.0569786, z: -230.6110563, yaw: -0.437, retryAt: 0 },
    { name: "luxun", x: -752, z: -71, yaw: -3.04, retryAt: 0 },
  ];
}
export type Monument = ReturnType<typeof monumentSites>[number];

// At either plaza the other sculpture is inside its speculative band.
// Let the current view finish without assuming a visit to the other one.
export function nextModel(x: number, z: number, dock: Dock, sites: readonly Monument[]) {
  // A distant pier behind a stationary walker can use the same two
  // low-priority slots as an approach. Turning or moving claims the bytes.
  let gap =
    dock === "behind"
      ? 0
      : dock
        ? Math.hypot(x - dockOrigin.x, z - dockOrigin.z) - dockRange
        : Infinity;
  let file = dockFile;
  for (const site of sites) {
    const distance = Math.hypot(x - site.x, z - site.z) - monumentRange;
    if (distance <= 0) return;
    if (!site.retryAt && distance < gap) {
      gap = distance;
      file = site.name + ".glb";
    }
  }
  if (gap >= 0 && gap <= 100) return file;
}

export function nearby(sites: readonly Monument[]) {
  let nextCheck = 0,
    lastVisit = -1,
    warming = false,
    shorePrepared = false;
  function pause() {
    if (warming) warmNearby();
    warming = false;
  }
  function warm(now: number, x: number, z: number, dock: Dock, visit: number, walking: boolean) {
    // A teleport invalidates the previous approach immediately.
    if (visit === lastVisit && now < nextCheck) return;
    // A connection change can wake a parked transfer before the next frame.
    // Drop its selection now, even if the new approach cannot start yet.
    if (!canWarm()) return pause();
    lastVisit = visit;
    nextCheck = now + 300;
    // The board activates automatically when a walker crosses a shore.
    if (
      walking &&
      !shorePrepared &&
      [furong, reservoir, map.land].some((ring) => edgeDistance(ring, x, z) < 20)
    ) {
      prepareModules("surf", "low");
      shorePrepared = true;
    }
    const file = nextModel(x, z, dock, sites);
    if (!file) return pause();
    if (file !== dockFile) prepareModules("monuments", "low");
    warming = true;
    warmNearby(file);
  }
  return { warm, pause };
}
