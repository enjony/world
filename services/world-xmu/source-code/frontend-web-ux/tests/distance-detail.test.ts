import { expect, test } from "bun:test";
import * as T from "three";
import { distanceDetail } from "../src/pages/home/distance-detail";
import { distantShapes } from "../src/pages/home/detail-shapes";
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

test("walkers keep their colours and pose through all three detail levels", async () => {
  const { pedestrians } = await import("../src/pages/home/pedestrians");
  const { Game } = await import("../src/pages/home/game");
  const scene = new T.Scene(),
    game = new Game(),
    update = pedestrians(scene, game),
    camera = new T.PerspectiveCamera(61, 1.6, 0.19, 2000);
  const get = (name: string) => scene.getObjectByName(name) as T.InstancedMesh;
  const near = get("Shirts"),
    mid = get("Street"),
    far = get("Distance");
  expect(far.castShadow).toBe(false);
  const crowd = game.crowd!;
  for (let i = 0; i < 110; i++) crowd.step(1 / 60, game);
  // Follow the actual chest of a beach walker. Proxy geometry is centred
  // higher than the near mesh's hip pivot. Compare its world centre, pose
  // and tint while the camera backs away and then jumps to the same view.
  const p = crowd.people[55]!;
  const before = crowd.people.map(({ x, z, yaw, distance }) => [x, z, yaw, distance]);
  const m = new T.Matrix4(),
    c = new T.Color();
  const v = new T.Vector3(),
    axis = new T.Vector3();
  function chest(mesh: T.InstancedMesh, distance: number) {
    camera.position.set(p.x, 3, p.z + distance);
    update(16, false, camera, 900);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      if (mesh !== near && Math.abs(v.setFromMatrixColumn(m, 1).length() - 0.46 * p.scale) > 0.0001)
        continue;
      v.set(0, mesh === near ? 0.22 : 0, 0).applyMatrix4(m);
      if (Math.hypot(v.x - p.x, v.z - p.z) > 0.2) continue;
      mesh.getColorAt(i, c);
      axis.setFromMatrixColumn(m, 1).normalize();
      return [c.getHex(), ...v.toArray(), ...axis.toArray()].map((x) => Math.round(x * 1000));
    }
    throw new Error("Missing torso in " + mesh.name);
  }
  const close = chest(near, 3);
  expect(get("Trainers").count).toBe(near.count * 2);
  expect(chest(mid, 48)).toEqual(close);
  expect(chest(far, 220)).toEqual(close);
  expect(chest(near, 3)).toEqual(close);
  expect(crowd.people.map(({ x, z, yaw, distance }) => [x, z, yaw, distance])).toEqual(before);
});

test("a retired gate palm is no longer updated with the permanent district", () => {
  const detail = distanceDetail();
  const camera = new T.PerspectiveCamera(60, 1, 0.2, 2000);
  const makePalm = () => new T.InstancedMesh(fineLeaf, new T.MeshLambertMaterial(), 1);
  const gate = makePalm(),
    permanent = makePalm();
  detail.add(gate);
  detail.add(permanent);
  gate.dispose();
  camera.position.z = 750;
  detail.update(camera, 900);
  expect(gate.geometry).toBe(fineLeaf);
  expect(permanent.geometry).not.toBe(fineLeaf);
  camera.position.z = 0;
  detail.update(camera, 900);
  expect(permanent.geometry).toBe(fineLeaf);
});

test("a distant batch follows its source between scenes and retires only its own resources", () => {
  const detail = distanceDetail(),
    camera = new T.PerspectiveCamera(60, 1, 0.2, 2400);
  const temporary = new T.Scene(),
    scene = new T.Scene();
  const shape = new T.CylinderGeometry(),
    reduced = new T.CylinderGeometry(1, 1, 1, 5),
    material = new T.MeshLambertMaterial();
  distantShapes.set(shape, reduced);
  distantShapes.set(reduced, new T.BoxGeometry());
  const batch = new T.InstancedMesh(shape, material, 1);
  batch.position.z = -700;
  temporary.add(batch);
  detail.add(batch);
  detail.update(camera, 900);
  const proxy = temporary.children[1] as T.InstancedMesh;
  expect(proxy.geometry).toBe(reduced);
  expect(proxy.instanceMatrix).toBe(batch.instanceMatrix);
  detail.add(proxy);
  detail.update(camera, 900);
  expect(temporary.children).toHaveLength(2);
  scene.add(batch);
  detail.update(camera, 900);
  expect(proxy.parent).toBe(scene);
  expect(temporary.children).toHaveLength(0);
  batch.removeFromParent();
  detail.update(camera, 900);
  expect(proxy.parent).toBeNull();
  expect(batch.visible).toBe(true);
  scene.add(batch);
  detail.update(camera, 900);
  expect(proxy.parent).toBe(scene);
  expect(proxy.visible).toBe(true);
  expect(batch.visible).toBe(false);
  let instances = 0,
    shared = 0;
  proxy.addEventListener("dispose", () => instances++);
  shape.addEventListener("dispose", () => shared++);
  reduced.addEventListener("dispose", () => shared++);
  material.addEventListener("dispose", () => shared++);
  batch.removeFromParent();
  batch.dispose();
  batch.dispose();
  detail.update(camera, 900);
  expect(scene.children).toHaveLength(0);
  expect(instances).toBe(1);
  expect(shared).toBe(0);
});

test("phone chase keeps a nearby pedestrian in detail and turns their head towards the driver", async () => {
  const { pedestrians } = await import("../src/pages/home/pedestrians");
  const { Game } = await import("../src/pages/home/game");
  const scene = new T.Scene(),
    game = new Game(),
    update = pedestrians(scene, game, true);
  const camera = new T.PerspectiveCamera(66, 0.5, 0.19, 2000);
  const p = game.crowd!.people[0]!;
  game.crowd!.people.splice(1);
  game.driving = true;
  // Look along -Z. The car passes on the walker's right.
  Object.assign(p, { yaw: 0, pace: 0, look: 0.85 });
  Object.assign(game.car, { x: p.x + 1.6, z: p.z - 2.1, yaw: 0 });
  camera.position.set(p.x, 10, p.z + 12);
  camera.lookAt(p.x, 9, p.z);
  const face = scene.getObjectByName("Face 0") as T.InstancedMesh;
  update(0, false, camera, 390);
  expect(face.count).toBe(1);
  const m = new T.Matrix4();
  face.getMatrixAt(0, m);
  expect(new T.Vector3(0, 0, -1).transformDirection(m).x).toBeGreaterThan(0.4);
  game.car.x += 25;
  update(0, false, camera, 390);
  expect(face.count).toBe(0);
  expect((scene.getObjectByName("Street") as T.InstancedMesh).count).toBeGreaterThan(0);
});

test("fully culled masonry stays out of the draw list and returns with its colours", () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.2, 2400),
    detail = distanceDetail();
  const trim = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 32);
  trim.userData.trim = true;
  trim.material.userData.surface = "masonry";
  const tint = new T.Color("#e1d2aa");
  for (let i = 0; i < trim.count; i++) {
    trim.setMatrixAt(i, new T.Matrix4().makeScale(0.1, 0.1, 0.1).setPosition(i, 3, -620));
    trim.setColorAt(i, tint);
  }
  scene.add(trim);
  detail.add(trim);
  for (const z of [0, -600, 0]) {
    camera.position.z = z;
    detail.update(camera, 900);
    expect(trim.visible).toBe(z === -600);
    expect(scene.children).toHaveLength(1);
    const actual = new T.Color();
    trim.getColorAt(0, actual);
    expect(actual.getHex()).toEqual(tint.getHex());
  }
});
