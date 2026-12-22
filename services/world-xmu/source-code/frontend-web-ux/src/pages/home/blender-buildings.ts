import { backgroundLoader } from "../../shared/background-model";
import { staticBounds } from "./static-batches";
import { windowDetail } from "./window-detail";
import { gradeBuildings } from "./building-grades";
import { roofSurfaces } from "./roof-surfaces";
import mooring from "./mooring.json" with { type: "json" };
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { masonry } from "./atmosphere";
import { enamel } from "./details";
import { gateFinish } from "./gate-stone";
import { campusFile, dockFile, modelBytes } from "./model-transfer";
import { simingTransfer } from "./siming-transfer";
import { lakeLevel } from "./geography";

export async function loadWaterTraining(world: T.Scene, campus: ReturnType<typeof loadBuildings>) {
  // Fetch and parse independently. Only the shelter collision index needs the campus.
  const [{ scene }, { surfaces }] = await Promise.all([
    modelBytes(dockFile).then((bytes) => new GLTFLoader().parseAsync(bytes, "/assets/")),
    campus,
  ]);
  scene.position.y = lakeLevel + 0.018 - mooring.blenderLake;
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.castShadow = node.receiveShadow = true;
    const box = new T.Box3().setFromObject(node);
    // Keep the umbrella and racks out of the roof index.
    if (node.name.includes("折檐船屋")) surfaces.add(node, 0, box);
  });
  world.userData.lightAddedMeshes?.(scene);
  world.add(scene);
}

export async function loadBuildings(
  world: T.Scene,
  file = campusFile,
  roofs = roofMap(),
  stream = false,
) {
  const bytes = await modelBytes(file, stream);
  const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const loader = stream ? backgroundLoader() : new GLTFLoader();
  const { scene } = await loader.parseAsync(bytes, "/assets/");
  if (stream) await nextFrame();
  gradeBuildings(scene, file.endsWith(".bin"));
  // Runtime additions share draw batches with paths and plants. Only opt in
  // the roof pieces so foliage and pavement never catch a parachute.
  // The first layer is the permanent gate GLB. Temporary gate vegetation
  // and the full runtime structures are replaced/indexed with the district.
  if (file !== simingTransfer)
    world.traverse((child) => {
      if (child instanceof T.InstancedMesh && child.userData.roofs)
        roofs.index(child, child.userData.roofs);
    });
  const materials = new Map<string, T.MeshLambertMaterial | T.MeshPhongMaterial>();
  let count = 0;
  const tunnel: T.Mesh[] = [];
  const batches: T.InstancedMesh[] = [];
  scene.traverse((child) => {
    if (child instanceof T.InstancedMesh) batches.push(child);
  });
  let start = performance.now();
  for (const child of batches) {
    if (stream && performance.now() - start > 5) {
      await nextFrame();
      start = performance.now();
    }
    if (!child.count) {
      child.visible = false;
      continue;
    }
    roofs.index(child);
    const finish = child.userData.finish || "";
    const custom = world.userData.tunnelFinishes?.[finish];
    if (custom) {
      const geometry = child.geometry;
      if (finish.endsWith("-portal")) {
        const points = geometry.attributes.position!;
        const uv = new T.BufferAttribute(new Float32Array(points.count * 2), 2);
        for (let i = 0; i < points.count; i++) uv.setXY(i, points.getX(i), points.getY(i));
        geometry.setAttribute("uv", uv);
      }
      const part = new T.Mesh(geometry, custom);
      child.getMatrixAt(0, part.matrix);
      part.matrix.decompose(part.position, part.quaternion, part.scale);
      part.castShadow = part.receiveShadow = finish !== "vault";
      tunnel.push(part);
      child.visible = false;
      count++;
      continue;
    }
    const colors = !!child.geometry.getAttribute("color");
    const key = finish + ":" + colors;
    let material = materials.get(key);
    if (!material) {
      if (finish === "vehicle" || finish === "bus-glass") {
        material = new T.MeshPhongMaterial();
        enamel(material, finish === "bus-glass");
      } else if (finish === "bus-platform") material = new T.MeshLambertMaterial();
      else material = finish.startsWith("gate") ? gateFinish(Number(finish.slice(4))) : masonry();
      if (finish === "arts") material.userData.surface = "plaster";
      material.vertexColors = colors;
      materials.set(key, material);
    }
    child.material = material;
    child.castShadow = child.userData.kind !== "disk";
    child.receiveShadow = true;
    count += child.count;
  }
  if (tunnel.length) scene.add(...tunnel);
  if (file !== simingTransfer && tunnel.length !== 5) throw new Error("芙蓉隧道模型不完整");
  if (!count) throw new Error("校园模型没有可加载的建筑");
  return { scene, count, roofs, roofHeight: roofs.height, surfaces: roofs.surfaces };
}

// The ground map records walkable gate openings and building walls. For flight,
// also consider overhanging cornices, tall roofs, arcades and sloped canopies.
export function roofMap() {
  const surfaces = roofSurfaces();
  const windows = windowDetail();
  const grid = new Map<number, number>();
  const key = (u: number, v: number) => u * 8192 + v;
  const bounds = new T.Box3();
  const mat = new T.Matrix4();
  function index(mesh: T.InstancedMesh, selected?: readonly number[]) {
    const { kind, finish } = mesh.userData;
    if (finish === "vault") return;
    const footprint = kind?.startsWith("OSM ");
    const structure =
      kind !== "window" &&
      kind !== "post" &&
      finish !== "vehicle" &&
      finish !== "bus-glass" &&
      !finish?.endsWith("-portal") &&
      !finish?.endsWith("-trim");
    // Only the complete, world-space Blender batches can use this box for
    // rendering. Runtime meshes supply just their roof instance indices.
    const batch = selected ? undefined : new T.Box3();
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    for (let k = 0; k < (selected?.length ?? mesh.count); k++) {
      const i = selected?.[k] ?? k;
      mesh.getMatrixAt(i, mat);
      bounds.copy(geo.boundingBox!).applyMatrix4(mat);
      batch?.union(bounds);
      const { min, max } = bounds;
      if (structure) surfaces.add(mesh, i, bounds);
      const post = kind === "post" && max.y > 2 && max.y - min.y > 0.4;
      if (post) surfaces.addPost(bounds);
      if (footprint || max.y < 4 || (!post && (max.x - min.x < 0.58 || max.z - min.z < 0.58)))
        continue;
      for (let u = Math.floor((min.x - 0.6) / 2); u <= Math.floor((max.x + 0.6) / 2); u++)
        for (let v = Math.floor((min.z - 0.6) / 2); v <= Math.floor((max.z + 0.6) / 2); v++) {
          const cell = key(u, v);
          if ((grid.get(cell) ?? 0) < max.y) grid.set(cell, max.y);
        }
    }
    if (batch && mesh.count) {
      staticBounds(mesh, batch);
      if (kind === "window") windows.add(mesh, batch);
    }
    return batch;
  }
  return {
    index,
    surfaces,
    updateDetail: windows.update,
    height: (x: number, z: number) => grid.get(key(Math.floor(x / 2), Math.floor(z / 2))) ?? 0,
  };
}
