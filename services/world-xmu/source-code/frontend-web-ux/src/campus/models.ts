import { gild } from "../shared/inscription";
import { parseSite } from "./site-loader";
import { backgroundLoader } from "../shared/background-model";
import * as T from "three";
import { modelBytes } from "../pages/home/model-transfer";
import { districtTransfer, simingTransfer } from "../pages/home/siming-transfer";
import { buildingPreview, landscapePreview } from "./overview";
import { yieldForInput } from "../shared/download";
import { loadModel } from "../shared/load-model";
import type { ModelParts, PartProgress } from "../shared/parts";
import { canWarm } from "../shared/warm";
import { readModel } from "../shared/read-model";

declare const __SITE_PARTS__: ModelParts;

function prepareSite(site: T.Group) {
  const mountains: T.Object3D[] = [];
  const vegetation: { mesh: T.InstancedMesh; total: number; flat: number }[] = [];
  const groups = new Map<string, T.Mesh[]>();
  site.updateMatrixWorld(true);
  site.traverse((node) => {
    if (/山体|五老峰/.test(node.name)) mountains.push(node);
    if (!(node instanceof T.Mesh)) return;
    node.receiveShadow = true;
    if (node.material instanceof T.MeshStandardMaterial && node.material.name === "Letters")
      gild(node.material);
    if (!/^(canopy|tree)[-_]/i.test(node.name)) return;
    node.castShadow = true;
    if (node instanceof T.InstancedMesh) {
      vegetation.push({ mesh: node, total: node.count, flat: node.userData.flat ?? node.count });
      return;
    }
    // Linked trees share one vertex-coloured mesh and material per species.
    const key = node.geometry.uuid + "/" + node.material.uuid;
    const group = groups.get(key) ?? [];
    group.push(node);
    groups.set(key, group);
  });
  const inverse = site.matrixWorld.clone().invert();
  const matrix = new T.Matrix4();
  for (const group of groups.values()) {
    const first = group[0]!;
    const mesh = new T.InstancedMesh(first.geometry, first.material, group.length);
    mesh.name = "canopy-" + vegetation.length;
    mesh.castShadow = mesh.receiveShadow = true;
    // Place trees rooted on the plain first. A cutaway can then remove the
    // suspended hillside trees by changing the draw count, without rebatching.
    let flat = 0,
      hill = group.length;
    for (const tree of group) {
      // Shangxian's crowns start at the top of trunks fixed to the stand,
      // which stays in place when the mountain terrain is cut away.
      const onHill =
        !tree.name.startsWith("tree-shangxian-palm-") && tree.matrixWorld.elements[13] > 0.5;
      const index = onHill ? --hill : flat++;
      mesh.setMatrixAt(index, matrix.multiplyMatrices(inverse, tree.matrixWorld));
      tree.removeFromParent();
    }
    // Include all trees in the bounds even if the first render is a cutaway.
    mesh.computeBoundingSphere();
    site.add(mesh);
    vegetation.push({ mesh, total: group.length, flat });
  }
  return { mountains, vegetation };
}

const footprint = (node: T.Object3D): node is T.Mesh =>
  node instanceof T.Mesh && node.name.startsWith("osm-") && node.userData.osm_id != null;

export async function campusModels(scene: T.Scene) {
  let whiteSite: T.Group | undefined;
  let overview: T.Group;
  try {
    overview = (await loadModel("campus-overview")).scene;
  } catch (error) {
    // Retain the original model path if the lightweight derivative is unavailable.
    console.warn("校园概览载入失败，正在载入白模", error);
    whiteSite = overview = (await loadModel("campus-white")).scene;
  }

  // Keep the original OSM meshes for raycasting across all levels of detail.
  const white = new T.Group();
  const buildings = overview.children.filter(footprint);
  if (!buildings.length) throw Error("白模没有可选的 OSM 建筑");
  const bounds = new T.Box3();
  const clay = new T.MeshLambertMaterial({ color: 0xfffdf5 });
  for (const node of buildings) {
    node.material = clay;
    node.castShadow = node.receiveShadow = true;
    white.add(node);
    bounds.expandByObject(node);
  }
  const blocks = buildingPreview(overview, buildings);
  if (!whiteSite) landscapePreview(overview);
  const baseLayers = prepareSite(overview);
  const walls: T.Mesh[] = [];
  let architecture: T.Group | undefined;
  let site: T.Group | undefined;
  let terrainBytes: Promise<ArrayBuffer> | undefined;
  let layers: ReturnType<typeof prepareSite> | undefined;
  scene.add(white, blocks, overview);

  function stage(color: boolean) {
    if (color && architecture && !site) return "buildings";
    return (color ? site : whiteSite) ? "ready" : "overview";
  }

  async function loadNext(
    color: boolean,
    awaitSelection: () => Promise<void>,
    progress: PartProgress,
  ) {
    // A switch can land during worker decode or between GLTF batches.
    // Keep the bytes and parser until this layer is selected again.
    async function betweenBatches() {
      // The sandbox only draws on input or layer changes. Give queued
      // interactions a chance to run without a full frame wait per batch.
      if (!document.hidden) {
        const tasks = (window as Window & { scheduler?: { yield?(): Promise<void> } }).scheduler;
        if (tasks?.yield) await tasks.yield();
        else await new Promise<void>((resume) => setTimeout(resume, 0));
      }
      await awaitSelection();
    }
    async function parse(bytes: ArrayBuffer, terrain = false) {
      await yieldForInput();
      await awaitSelection();
      const { scene: model } = terrain
        ? await parseSite(bytes, betweenBatches)
        : await backgroundLoader(betweenBatches).parseAsync(bytes, "/assets/");
      await awaitSelection();
      return model;
    }
    function terrainTransfer() {
      return readModel(__SITE_PARTS__, "site", {
        background: true,
        awaitSelection,
        progress: (done, total) => {
          if (architecture) return progress(done, total);
        },
      });
    }
    const bytes = (file: string) => modelBytes(file, color, { awaitSelection });
    async function architectureModel() {
      if (!import.meta.env.PROD) return parse(await bytes("siming.glb"));
      const [first, rest] = await Promise.all([bytes(simingTransfer), bytes(districtTransfer)]);
      await awaitSelection();
      // The network is free while Three builds the two layers. Overlap
      // that work with the selected terrain, never with a missing layer.
      if (!terrainBytes && canWarm()) {
        terrainBytes = terrainTransfer();
        // A retired terrain URL must still allow the buildings to appear.
        // Surface the failure in the terrain step, after the handover.
        void terrainBytes.catch(() => {});
      }
      const [gate, district] = await Promise.all([parse(first), parse(rest)]);
      return gate.add(district);
    }

    if (!color) {
      const ground = await parse(await bytes("campus-white.glb"));
      // The overview's identical OSM meshes already own selection state.
      ground.remove(...ground.children.filter(footprint));
      ground.traverse((node) => {
        if (node instanceof T.Mesh) node.receiveShadow = true;
      });
      whiteSite = ground;
      ground.visible = false;
      scene.add(ground);
    } else if (!architecture) {
      const model = await architectureModel();
      // Siming stores instance paint without material definitions. The
      // default metallic material needs an environment map.
      const plain = new T.MeshLambertMaterial();
      const painted = new T.MeshLambertMaterial({ vertexColors: true });
      model.traverse((node) => {
        if (!(node instanceof T.Mesh)) return;
        if (node.userData.finish === "perimeter") walls.push(node);
        node.material = node.geometry.hasAttribute("color") ? painted : plain;
        node.castShadow = node.userData.kind !== "disk";
        node.receiveShadow = true;
      });
      architecture = model;
      model.visible = false;
      scene.add(model);
    } else {
      const download = import.meta.env.PROD
        ? (terrainBytes ?? terrainTransfer())
        : bytes("campus-site.glb");
      terrainBytes = undefined;
      const terrain = await parse(await download, true);
      layers = prepareSite(terrain);
      site = terrain;
      site.visible = false;
      scene.add(site);
    }
  }

  function show(color: boolean, cut: boolean, trees: boolean, perimeter: boolean) {
    white.visible = !color;
    blocks.visible = color && !architecture;
    overview.visible = color ? !site : !whiteSite;
    if (architecture) architecture.visible = color;
    if (site) site.visible = color;
    if (whiteSite) whiteSite.visible = !color || (overview === whiteSite && !site);
    const current = (color && layers) || baseLayers;
    for (const mountain of current.mountains) mountain.visible = !color || !cut;
    for (const { mesh, total, flat } of current.vegetation) {
      mesh.visible = color && trees;
      mesh.count = cut ? flat : total;
    }
    for (const wall of walls) wall.visible = perimeter;
  }

  function stats() {
    return {
      ...(architecture && { perimeterBatches: String(walls.length) }),
      ...(layers && {
        treeInstances: String(layers.vegetation.reduce((sum, batch) => sum + batch.total, 0)),
        treeBatches: String(layers.vegetation.length),
        mountainNodes: String(layers.mountains.length),
      }),
    };
  }

  return {
    buildings,
    bounds,
    clay,
    stage,
    loadNext,
    show,
    walls,
    stats,
    get layers() {
      return layers ?? baseLayers;
    },
  };
}
