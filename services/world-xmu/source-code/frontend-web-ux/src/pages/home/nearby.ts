import { furongHouses } from "./furong-plan";
import type { Camera, PerspectiveCamera, Scene } from "three";
import { detailInRange } from "./siming-range";
import { library } from "./library-steps";
import { hall } from "./shangxian";
import { terrainHeight } from "./relief";
import { edgeDistance, furong, lakeLevel, reservoir, map } from "./geography";
import { dockHeight, dockOrigin, nearBoatYard } from "./training-dock";
import { dockFile, modelBytes, warmNearby } from "./model-transfer";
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
export const chenCenter = { x: -986.0569786, z: -230.6110563 };
export function monumentSites() {
  return [
    { name: "chen-jiageng", ...chenCenter, yaw: -0.437, retryAt: 0 },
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

// Load only the visible district's optional details. A failed download
// leaves the canvas lettering or roof trim intact until the next approach.
export function landmarkVisits(scene: Scene, canvas: HTMLCanvasElement, camera: PerspectiveCamera) {
  const pending = new Set([
    { name: "library-letters", centers: [[library.x, library.z]], range: 82, radius: 12 },
    { name: "jiannan-letters", centers: [[hall.x, hall.z]], range: 135, radius: 35 },
    { name: "haiyun-gables", centers: [[944, -318]], range: 235, radius: 150 },
    { name: "jiannan-eaves", centers: [[hall.x, hall.z]], range: 144, radius: 30, height: 25 },
    { name: "qunxian-carvings", centers: [[-977, -250]], range: 110, radius: 15 },
    { name: "songen-bays", centers: [[-757, -337]], range: 164, radius: 38, height: 43 },
    // One file for three distinct approaches to the historic arcades.
    {
      name: "furong-arcade",
      centers: furongHouses.slice(0, 3).map(([x, z]) => [x, z] as const),
      range: 112,
      radius: 64,
    },
  ] as const);
  const failed = new Set<string>();
  return (
    x: number,
    z: number,
    inFrame?: (x: number, y: number, z: number, radius: number) => boolean,
  ) => {
    if (!pending.size || document.hidden || navigator.onLine === false) return;
    let approach: string | undefined;
    let nearest = Infinity;
    for (const site of pending) {
      const { name, range, radius } = site;
      let distance = Infinity;
      let visible = false;
      for (const [sx, sz] of site.centers) {
        const d = Math.hypot(sx - x, sz - z);
        if (d > range || !detailInRange(camera, name, sx, sz)) continue;
        distance = Math.min(distance, d);
        if (!inFrame || inFrame(sx, terrainHeight(sx, sz) + (site.height ?? 14), sz, radius))
          visible = true;
      }
      if (distance > range) failed.delete(name);
      if (!visible || failed.has(name)) continue;
      const file = name + ".glb";
      // An approach must never hide an explicit visit in an overlapping band.
      if (!inFrame && distance > range * 0.75) {
        const untilVisit = distance - range * 0.75;
        if (untilVisit < nearest) {
          nearest = untilVisit;
          approach = file;
        }
        continue;
      }
      pending.delete(site);
      canvas.setAttribute("data-" + name, "loading");
      void Promise.all([import("./landmark-models"), modelBytes(file)])
        .then(([{ installLandmark }, bytes]) => installLandmark(scene, name, bytes))
        .then(() => canvas.setAttribute("data-" + name, "ready"))
        .catch((error) => {
          pending.add(site);
          failed.add(name);
          canvas.setAttribute("data-" + name, "error");
          console.warn("Landmark detail unavailable", error);
        });
    }
    return approach;
  };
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
  function warm(
    now: number,
    x: number,
    z: number,
    dock: Dock,
    visit: number,
    walking: boolean,
    landmark?: string,
  ) {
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
    const file = landmark ?? nextModel(x, z, dock, sites);
    if (!file) return pause();
    if (!landmark && file !== dockFile) prepareModules("monuments", "low");
    warming = true;
    warmNearby(file);
  }
  return { warm, pause };
}
