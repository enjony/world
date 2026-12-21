import * as T from "three";
import { Game } from "./game";
import { buildGate, nearGate } from "./opening";
import { loadGround } from "./heightmap";
import { loadBuildings, roofMap } from "./blender-buildings";
import { directView, MissingTransfer, warmDistrict } from "./model-transfer";
import { districtTransfer, simingTransfer } from "./siming-transfer";
import type { SaveData } from "../../../../backend-service/save";

export function needsDistrict(state: SaveData) {
  return (
    state.rooftop || state.flightY !== undefined || !nearGate(state.player) || !nearGate(state.car)
  );
}

async function assemble(scene: T.Scene, game: Game, high: boolean, background: boolean) {
  // College cameras and landscaping read heights at module evaluation.
  // Install the full grid before the browser evaluates those modules.
  await loadGround();
  const { worldSections } = await import("./scenery");
  let last = performance.now();
  for (const _ of worldSections(scene, game, high)) {
    if (background && performance.now() - last > 5) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      last = performance.now();
    }
  }
}

function releaseGate(objects: T.Object3D[]) {
  for (const object of objects) {
    object.removeFromParent();
    if (object instanceof T.InstancedMesh) object.dispose();
    else if (object instanceof T.Mesh) {
      object.geometry.dispose();
      object.material.map?.dispose();
      object.material.dispose();
    }
  }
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
  const gateScene = new T.Scene();
  const first = async () => {
    let fallback = false;
    if (staged) {
      buildGate(gateScene, game, high);
      try {
        const gate = await loadBuildings(gateScene, simingTransfer, roofs);
        const opening = gateScene.children.slice();
        scene.add(...opening, gate.scene);
        scene.userData.streamingGate = true;
        canvas.dataset.buildings = "gate";
        canvas.dataset.buildingParts = String(gate.count);
        return { ...gate, temporary: opening, gateObstacles: game.obstacles.length };
      } catch (error) {
        if (!(error instanceof MissingTransfer)) throw error;
        fallback = true;
        game.obstacles = [];
        releaseGate(gateScene.children.slice());
      }
    }
    if (import.meta.env.PROD && !fallback) warmDistrict();
    await assemble(scene, game, high, false);
    const campus = await loadBuildings(
      scene,
      import.meta.env.PROD && !fallback ? simingTransfer : "siming.glb",
      roofs,
    );
    scene.add(campus.scene);
    let count = campus.count;
    if (import.meta.env.PROD && !fallback) {
      const rest = await loadBuildings(scene, districtTransfer, roofs);
      scene.add(rest.scene);
      count += rest.count;
    }
    canvas.dataset.buildingParts = String(count);
    canvas.dataset.buildings = "ready";
    return { ...campus, temporary: [] as T.Object3D[], gateObstacles: 0 };
  };
  const buildings = first();
  let pending: Promise<void> | undefined;
  async function complete() {
    const campus = await buildings;
    if (!campus.temporary.length) return;
    const stagedScene = new T.Scene();
    const collision = new Game();
    warmDistrict();
    await assemble(stagedScene, collision, high, true);
    const rest = await loadBuildings(stagedScene, districtTransfer, roofs, canvas);
    stagedScene.add(rest.scene);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    scene.userData.completeGrass?.(stagedScene);
    scene.userData.lightAddedMeshes?.(stagedScene);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    releaseGate(campus.temporary);
    campus.temporary.length = 0;
    // The tram and its stations are created after the first frame's
    // collision model. Keep them when replacing the gate-only obstacles.
    collision.obstacles.push(...game.obstacles.slice(campus.gateObstacles));
    game.obstacles = collision.obstacles;
    scene.add(...stagedScene.children.slice());
    delete scene.userData.streamingGate;
    delete scene.userData.completeGrass;
    canvas.dataset.buildingParts = String(campus.count + rest.count);
    canvas.dataset.buildings = "ready";
    canvas.dispatchEvent(new Event("districtready"));
  }
  function ready() {
    return (pending ??= complete().catch((error) => {
      pending = undefined;
      canvas.dataset.buildings = "error";
      throw error;
    }));
  }
  return { buildings, ready, staged };
}
