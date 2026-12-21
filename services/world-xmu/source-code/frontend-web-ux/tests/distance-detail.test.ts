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

test("distant trim retains walls and colour without editing the architectural index", () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.2, 2400);
  const batch = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 50);
  batch.userData.kind = "block";
  const green = new T.Color("#22945f");
  for (let i = 0; i < batch.count; i++) {
    batch.setMatrixAt(
      i,
      new T.Matrix4().makeScale(i === 12 ? 18 : 0.11, 0.13, 0.15).setPosition(i, 4, 0),
    );
    batch.setColorAt(i, i === 12 ? green : new T.Color("red"));
  }
  batch.position.z = -650;
  scene.add(batch);
  const saved = batch.instanceMatrix.array.slice();
  const detail = distanceDetail();
  detail.add(batch);
  detail.update(camera, 900);
  expect(scene.children).toHaveLength(2);
  const proxy = scene.children[1] as T.InstancedMesh;
  expect([proxy.visible, proxy.count, batch.visible, batch.count]).toEqual([true, 1, false, 50]);
  const tint = new T.Color();
  proxy.getColorAt(0, tint);
  expect(tint.getHex()).toBe(green.getHex());
  camera.zoom = 4;
  camera.updateProjectionMatrix();
  detail.update(camera, 900);
  expect([proxy.visible, batch.visible]).toEqual([false, true]);
  expect(batch.instanceMatrix.array).toEqual(saved);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  detail.update(camera, 900);
  expect(proxy.visible).toBe(true);
  scene.remove(batch);
  detail.update(camera, 900);
  expect(scene.children.length).toBe(0);
});

test("walkers keep their colours and poses on either side of the shadow range", async () => {
  const { pedestrians } = await import("../src/pages/home/actors");
  const scene = new T.Scene(),
    update = pedestrians(scene),
    camera = new T.PerspectiveCamera(61, 1.6, 0.19, 2000);
  const [near, far] = scene.children as T.InstancedMesh[];
  function walkers() {
    const m = new T.Matrix4(),
      tint = new T.Color(),
      records: string[] = [];
    for (const batch of [near!, far!]) {
      for (let i = 0; i < batch.count; i++) {
        batch.getMatrixAt(i, m);
        batch.getColorAt(i, tint);
        records.push(m.elements.join(",") + " " + tint.getHex());
      }
    }
    return records.sort();
  }
  update(153, false);
  const initial = walkers();
  camera.position.set(-764, 13, -519);
  update(153, false, camera, 900);
  expect(near!.count).toBeGreaterThan(0);
  expect(near!.count).toBeLessThan(far!.count);
  expect(far!.castShadow).toBe(false);
  expect(walkers()).toEqual(initial);
  camera.position.set(-155, 12, 283);
  update(153, false, camera, 1518);
  expect(near!.count).toBeGreaterThanOrEqual(8 * 126);
  expect(walkers()).toEqual(initial);
});
