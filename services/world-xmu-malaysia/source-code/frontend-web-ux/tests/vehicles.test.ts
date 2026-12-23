import { expect, test } from "bun:test";
import * as T from "three";
import { layout } from "../src/cladding";
import { parked } from "../src/districts";
import { Model, readComponents } from "../src/kit";
import { parkingDetail } from "../src/street";
import { gateCars } from "../src/forecourt";
import { local, rise, type XYZ } from "../src/survey";

const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const parts = await readComponents(bytes);
const observed = new Map<string, number>();
const model = new Model((name) => observed.set(name, (observed.get(name) ?? 0) + 1));
parkingDetail(model);
const { root, triangles, update } = model.build(
  parts,
  new T.MeshBasicMaterial({ side: T.FrontSide }),
);
const vehicles = root.children.filter(
  (o): o is T.InstancedMesh => o instanceof T.InstancedMesh && o.name.startsWith("panels-"),
);

test("each car shares its shell, glazing and close trim across the fleet", () => {
  const shared = new Map<string, T.BufferAttribute>();
  const counts = [0, 0, 0];
  for (const mesh of vehicles) {
    const [name, level] = mesh.name.split("/");
    const position = mesh.geometry.getAttribute("position") as T.BufferAttribute;
    if (shared.has(name!)) expect(position).toBe(shared.get(name!)!);
    else shared.set(name!, position);
    counts[Number(level)]! += mesh.count;
  }
  expect(shared.size).toBe(6);
  expect(counts).toEqual([2 * parked.length, 0, parked.length]);
  // Include all Sculta underbodies, supports, kerbs and wheel stops.
  expect(triangles).toBeLessThan(1500 * parked.length);
  const near = new T.Vector3(parked[0]!.x, 1.69, parked[0]!.z);
  const trim = vehicles.filter((mesh) => mesh.name.includes("-trim/"));
  update(near, false, false);
  expect(trim.some((o) => o.visible)).toBe(true);
  update(new T.Vector3(-1200, 1, 1200), true, false);
  expect(trim.some((o) => o.visible)).toBe(false);
  update(near, false, true);
  for (const o of vehicles) expect(o.visible).toBe(!trim.includes(o));
});

test("panel instances retain survey cells, unit normals and the existing collision envelope", () => {
  const info = layout(root);
  expect(layout(root)).toEqual(info);
  const checked = new Set<T.BufferAttribute>();
  const matrix = new T.Matrix4();
  for (const mesh of vehicles) {
    const g = mesh.geometry,
      position = g.getAttribute("position") as T.BufferAttribute;
    const addresses = g.getAttribute("bay");
    expect(addresses.count).toBe(mesh.count);
    expect(observed.get(mesh.name)).toBe(mesh.count);
    for (let i = 0; i < mesh.count; i++) {
      const end = addresses.getX(i) + addresses.getY(i) * addresses.getZ(i) * addresses.getW(i);
      if (addresses.getX(i) < 1 || end > info.count)
        throw Error(mesh.name + " lost its survey address");
    }
    if (checked.has(position)) continue;
    checked.add(position);
    const normals = g.getAttribute("normal");
    mesh.getMatrixAt(0, matrix);
    const centre = new T.Vector3().setFromMatrixPosition(matrix);
    const bay = parked.find((p) => Math.hypot(p.x - centre.x, p.z - centre.z) < 0.14)!;
    const localMatrix = new T.Matrix4()
      .makeRotationY(-bay.yaw)
      .multiply(new T.Matrix4().makeTranslation(-bay.x, gateCars.includes(bay) ? rise : 0, -bay.z))
      .multiply(matrix);
    const point = new T.Vector3();
    const trim = mesh.name.includes("-trim/");
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      if (!(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 0.5001))
        throw Error("Panel outside local survey cube");
      point.applyMatrix4(localMatrix);
      const mirror = trim && point.y > 0.89 && point.y < 1.061 && point.z > 0.62 && point.z < 1;
      if (
        Math.abs(point.x) > (mirror ? 1.078 : 0.96) ||
        Math.abs(point.z) > 2.205 ||
        point.y < -0.0001 ||
        point.y > 1.56
      )
        throw Error(mesh.name + " escaped bay at " + point.toArray());
      if (!(Math.abs(point.fromBufferAttribute(normals, i).length() - 1) < 0.0001))
        throw Error("Invalid panel normal");
    }
  }
  expect(checked.size).toBe(6);
});

test("both profiles have four grounded tyres, clear sills and outward-facing glass and roofs", () => {
  const ray = new T.Raycaster();
  for (const bay of [...parked.slice(0, 2), ...gateCars]) {
    const floor = gateCars.includes(bay) ? -rise : 0;
    function hit([x, y, z]: XYZ, [dx, dy, dz]: XYZ) {
      const p = local(bay, x, z);
      ray.ray.origin.set(p.x, y + floor, p.z);
      ray.ray.direction.set(dx, dy, dz).applyAxisAngle(new T.Vector3(0, 1, 0), bay.yaw);
      ray.far = 1.8;
      return ray.intersectObject(root, true)[0];
    }
    for (const s of [-1, 1]) {
      for (const z of [-1.306, 1.306]) {
        const contact = hit([s * 0.79, -0.12, z], [0, 1, 0]);
        expect(contact?.point.y).toBeCloseTo(floor, 4);
      }
      expect(hit([s * 1.2, 0.145, 0], [-s, 0, 0])).toBeUndefined();
      expect(hit([s * 1.2, 1.11, 0], [-s, 0, 0])?.object.name).toContain("-glass/");
      expect(hit([0, 1.13, s * 1.995], [0, 0, -s])?.object.name).toContain("-glass/");
    }
    const roof = hit([0, 1.9, -0.275], [0, -1, 0]);
    expect(roof?.point.y).toBeGreaterThan(floor + 1.4);
    expect(roof?.point.y).toBeLessThan(floor + 1.56);
  }
});
