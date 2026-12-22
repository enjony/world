import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { roofMap } from "../src/pages/home/blender-buildings";

test("window detail follows the nearest edge, camera zoom and render height immediately", () => {
  const camera = new T.PerspectiveCamera(60);
  const roofs = roofMap();
  const source = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const mesh = new T.InstancedMesh(source, new T.MeshLambertMaterial(), 2);
  mesh.userData.kind = "window";
  mesh.setMatrixAt(0, new T.Matrix4().makeScale(3, 2, 0.2).setPosition(0, 10, -300));
  mesh.setMatrixAt(1, new T.Matrix4().makeRotationY(0.7).setPosition(400, 10, -300));
  roofs.index(mesh);
  camera.position.set(0, 10, 0);
  roofs.updateDetail(camera, 720, false);
  const distant = mesh.geometry;
  expect(distant).not.toBe(source);
  expect(roofs.surfaces.height(400, -300)).toBeUndefined();

  // Even with the batch centre far away, this window is within 100 metres.
  const district = new T.InstancedMesh(source, mesh.material, 1);
  district.userData.kind = "window";
  district.setMatrixAt(0, new T.Matrix4().makeTranslation(0, 10, -900));
  roofs.index(district);
  camera.position.z = -200;
  roofs.updateDetail(camera, 720, false);
  expect(mesh.geometry).toBe(source);
  expect(district.geometry).toBe(distant);
  camera.position.z = 0;
  roofs.updateDetail(camera, 720, false);
  expect(mesh.geometry).toBe(distant);
  roofs.updateDetail(camera, 3000, false);
  expect(mesh.geometry).toBe(source);
  camera.fov = 15;
  camera.updateProjectionMatrix();
  roofs.updateDetail(camera, 720, false);
  expect(mesh.geometry).toBe(source);
});

test("Siming render bounds, rooftop clearance and original photo geometry survive window swaps", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  const roofs = roofMap();
  const identity = new T.Matrix4();
  const windows = new Map<T.InstancedMesh, T.BufferGeometry>();
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!(node instanceof T.InstancedMesh)) return;
    const bounds = roofs.index(node);
    if (!bounds) return;
    // The camera and shadow passes both test these boxes in world coordinates.
    expect(node.matrixWorld.equals(identity)).toBe(true);
    const indexed = bounds.clone();
    node.computeBoundingBox();
    expect(indexed.equals(node.boundingBox!)).toBe(true);
    if (node.userData.kind === "window") windows.set(node, node.geometry);
  });
  expect(windows.size).toBeGreaterThan(0);
  const rooftop = () => [
    roofs.height(-757, -337),
    roofs.surfaces.height(-757, -337),
    roofs.surfaces.height(-757, -337, true),
  ];
  const tower = rooftop();
  expect(tower[1]).toBeGreaterThan(80);
  expect(tower[2]).toBeUndefined();

  const camera = new T.PerspectiveCamera(60);
  camera.position.set(0, 3000, 0);
  roofs.updateDetail(camera, 720, false);
  const shapes = new Set([...windows.keys()].map((mesh) => mesh.geometry));
  expect(shapes.size).toBe(1);
  for (const [mesh, original] of windows) {
    expect(mesh.geometry).not.toBe(original);
    expect(mesh.geometry.getAttribute("color").itemSize).toBe(
      original.getAttribute("color").itemSize,
    );
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.equals(original.boundingBox!)).toBe(true);
  }
  expect(rooftop()).toEqual(tower);
  roofs.updateDetail(camera, 720, true);
  for (const [mesh, original] of windows) expect(mesh.geometry).toBe(original);
  expect(rooftop()).toEqual(tower);
});
