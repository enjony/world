import { canWarm, prepareModules } from "../../shared/warm";
import * as T from "three";
import { Game } from "./game";
import { buildGate, nearGate } from "./opening";
import type { FoliageMaterials } from "./campus";
import { groundMap } from "./grades";
import { loadGround } from "./heightmap";
import { loadBuildings, roofMap } from "./blender-buildings";
import { directView, MissingTransfer, warmDistrict } from "./model-transfer";
import { districtTransfer, simingTransfer } from "./siming-transfer";
import type { SaveData } from "../../../../backend-service/save";

export function needsDistrict(state: SaveData) {
  return (
    state.walkLevel !== undefined ||
    state.rooftop ||
    state.bridgeId !== undefined ||
    state.flightY !== undefined ||
    !nearGate(state.player) ||
    !nearGate(state.car)
  );
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function assemble(
  scene: T.Scene,
  game: Game,
  high: boolean,
  opening?: Opening,
  awaitSelection?: () => void | Promise<void>,
) {
  // College cameras and landscaping read heights at module evaluation.
  // Install the full grid before the browser evaluates those modules.
  prepareModules("district", opening ? "low" : "auto");
  await loadGround();
  if (awaitSelection) await awaitSelection();
  const { worldSections } = await import("./scenery");
  if (awaitSelection) await awaitSelection();
  let last = performance.now();
  for (const _ of worldSections(scene, game, high, opening?.roadMap, opening?.foliage)) {
    if (opening && performance.now() - last > 5) {
      await nextFrame();
      if (awaitSelection) await awaitSelection();
      last = performance.now();
    }
  }
}

type Opening = { objects: T.Object3D[]; roadMap: T.CanvasTexture; foliage?: FoliageMaterials };

export function releaseGate({ objects, roadMap, foliage }: Opening, reason: "failed" | "replaced") {
  const materials = new Set<T.Material>();
  // A build failure can occur before the first tile is attached.
  const textures = new Set<T.Texture>([roadMap]);
  for (const object of objects) {
    object.removeFromParent();
    if (!(object instanceof T.Mesh)) continue;
    // Instance shapes are shared by the gate and the full district.
    if (object instanceof T.InstancedMesh) object.dispose();
    else object.geometry.dispose();
    const list: T.Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) materials.add(material);
  }
  if (foliage) {
    for (const material of foliage.values()) {
      if (reason === "replaced") materials.delete(material);
      else materials.add(material);
    }
  }
  // A tile or a row of windows can share one material with its neighbours.
  for (const material of materials) {
    if ("map" in material && material.map instanceof T.Texture && material.map.image)
      textures.add(material.map);
    material.dispose();
  }
  if (reason === "replaced") textures.delete(roadMap);
  for (const texture of textures) texture.dispose();
}

export function streamCampus(
  scene: T.Scene,
  game: Game,
  high: boolean,
  canvas: HTMLCanvasElement,
  state?: SaveData | null,
) {
  const roofs = roofMap();
  game.roofHeight = roofs.height;
  game.roofSurface = roofs.surfaces.height;
  const staged = import.meta.env.PROD && !directView() && !(state && needsDistrict(state));
  let opening: Opening | undefined;
  const first = async () => {
    if (staged) {
      const gateScene = new T.Scene();
      // The full survey changes tile heights, but the road paint and
      // its UV footprint are identical through staging and retries.
      const roadMap = groundMap(high);
      const foliage: FoliageMaterials = new Map();
      try {
        buildGate(gateScene, game, high, roadMap, foliage);
        const gate = await loadBuildings(gateScene, simingTransfer, roofs);
        opening = { objects: gateScene.children.slice(), roadMap, foliage };
        scene.add(...opening.objects, gate.scene);
        scene.userData.streamingGate = true;
        canvas.dataset.buildings = "gate";
        canvas.dataset.buildingParts = String(gate.count);
        return gate;
      } catch (error) {
        releaseGate(opening ?? { objects: gateScene.children.slice(), roadMap, foliage }, "failed");
        opening = undefined;
        throw error;
      }
    }
    if (import.meta.env.PROD) warmDistrict(false);
    await assemble(scene, game, high);
    const campus = await loadBuildings(
      scene,
      import.meta.env.PROD ? simingTransfer : "siming.glb",
      roofs,
    );
    scene.add(campus.scene);
    let count = campus.count;
    if (import.meta.env.PROD) {
      const rest = await loadBuildings(scene, districtTransfer, roofs);
      scene.add(rest.scene);
      count += rest.count;
    }
    canvas.dataset.buildingParts = String(count);
    canvas.dataset.buildings = "ready";
    return campus;
  };
  const buildings = first();
  let pending: Promise<void> | undefined;
  let required = false;
  let paused: Promise<void> | undefined;
  let resume: (() => void) | undefined;
  // Park the remaining requests, retries and decoder together, retaining
  // successful parts until the player returns or chooses to travel.
  function awaitSelection() {
    if (!required && !canWarm())
      return (paused ??= new Promise<void>((resolve) => {
        resume = resolve;
      }));
  }
  async function complete() {
    const campus = await buildings;
    if (!opening) return;
    const prepare = scene.userData.loadDistrictShaders?.();
    const stagedScene = new T.Scene();
    const collision = new Game();
    // Let low-priority desktop textures overlap decoding and the remaining
    // scene work, once all the district model bytes have arrived.
    warmDistrict(!required, {
      progress(done, total) {
        if (done === total) canvas.dispatchEvent(new Event("districtdownload"));
      },
      awaitSelection,
    });
    await assemble(stagedScene, collision, high, opening, awaitSelection);
    const rest = await loadBuildings(stagedScene, districtTransfer, roofs, true);
    stagedScene.add(rest.scene);
    await nextFrame();
    scene.userData.completeGrass?.(stagedScene);
    scene.userData.clearGrass = stagedScene.userData.clearGrass;
    scene.userData.lightAddedMeshes?.(stagedScene);
    // The gate remains playable during shader linking and texture uploads.
    try {
      await prepare?.(stagedScene);
    } catch (error) {
      // A failed warm-up must not turn a successful download into a retry.
      console.warn("District shaders will compile on demand", error);
    }
    await nextFrame();
    releaseGate(opening, "replaced");
    opening = undefined;
    game.obstacles = collision.obstacles;
    game.areas = collision.areas;
    game.footbridge = collision.footbridge;
    game.bridges = collision.bridges;
    game.walks = collision.walks;
    scene.add(...stagedScene.children.slice());
    delete scene.userData.streamingGate;
    delete scene.userData.completeGrass;
    delete scene.userData.loadDistrictShaders;
    canvas.dataset.buildingParts = String(campus.count + rest.count);
    canvas.dataset.buildings = "ready";
    canvas.dispatchEvent(new Event("districtready"));
  }
  function start() {
    resume?.();
    resume = paused = undefined;
    return (pending ??= complete().catch((error) => {
      // A retired URL cannot be retried against a newer set of collision
      // groups. Wait for a page refresh to request a consistent pair.
      if (!(error instanceof MissingTransfer)) pending = undefined;
      canvas.dataset.buildings = "error";
      throw error;
    }));
  }
  function ready() {
    required = true;
    return start();
  }
  return { buildings, ready, warm: start, staged, updateDetail: roofs.updateDetail };
}
