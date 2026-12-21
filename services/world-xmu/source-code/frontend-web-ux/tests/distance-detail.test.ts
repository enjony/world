import { expect, test } from "bun:test";
import * as T from "three";
import { distanceDetail } from "../src/pages/home/distance-detail";
import { fineLeaf } from "../src/pages/home/plants";

test("distant sashes keep their tint and transforms, then recover on approach and zoom", () => {
  const detail = distanceDetail();
  const full = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const mesh = new T.InstancedMesh(full, new T.MeshLambertMaterial(), 2);
  mesh.userData.kind = "window";
  mesh.castShadow = true;
  mesh.setColorAt(0, new T.Color("#769bad"));
  mesh.position.z = -300;
  const colors = mesh.instanceColor,
    matrix = mesh.instanceMatrix;
  const camera = new T.PerspectiveCamera(60, 1, 0.2, 2200);
  detail.add(mesh);
  detail.update(camera, 900);
  const far = mesh.geometry;
  expect(far.index!.count).toBe(36);
  expect(far.getAttribute("color").count).toBe(far.getAttribute("position").count);
  expect(mesh.castShadow).toBe(false);
  expect(mesh.instanceMatrix).toBe(matrix);
  expect(mesh.instanceColor).toBe(colors);
  detail.add(mesh);
  camera.position.z = -120;
  detail.update(camera, 900);
  expect(mesh.geometry).toBe(far);
  camera.position.z = -138;
  detail.update(camera, 900);
  expect(mesh.geometry).toBe(full);
  expect(mesh.castShadow).toBe(true);
  camera.position.z = -120;
  detail.update(camera, 900);
  expect(mesh.geometry).toBe(full);
  camera.position.z = 0;
  detail.update(camera, 900);
  expect(mesh.geometry).toBe(far);
  camera.zoom = 4;
  camera.updateProjectionMatrix();
  detail.update(camera, 900);
  expect(mesh.geometry).toBe(full);
});

test("only static distant palm batches change and the closest trunk sets the distance", () => {
  const controller = distanceDetail(),
    camera = new T.PerspectiveCamera(60, 1, 0.2, 2000);
  const batch = (near: number) => {
    const mesh = new T.InstancedMesh(fineLeaf, new T.MeshLambertMaterial(), 2);
    mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(0, 0, -near));
    mesh.setMatrixAt(1, new T.Matrix4().makeTranslation(0, 0, -880));
    return mesh;
  };
  const close = batch(65),
    distant = batch(720),
    moving = batch(720);
  moving.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (const mesh of [close, distant, moving]) controller.add(mesh);
  controller.update(camera, 900);
  expect(distant.geometry.index!.count).toBeLessThan(fineLeaf.index!.count);
  expect(moving.geometry).toBe(fineLeaf);
  expect(close.geometry).toBe(fineLeaf);
  camera.position.z = -720;
  controller.update(camera, 900);
  expect(distant.geometry).toBe(fineLeaf);
});
