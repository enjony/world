import { expect, test } from "bun:test";
import * as T from "three";
import { createSportWheels } from "../src/pages/home/sport-wheels";

function wheels() {
  const car = new T.Group();
  const update = createSportWheels(car);
  const batch = (name: string) => car.getObjectByName(name) as T.InstancedMesh;
  return {
    car,
    update,
    tires: batch("Sport tires"),
    rims: batch("Sport rims and rotors"),
    brakes: batch("Sport calipers"),
  };
}

function transform(batch: T.InstancedMesh, i: number) {
  const m = new T.Matrix4();
  batch.getMatrixAt(i, m);
  return m;
}

test("three batches fit four wheel wells with wider tires at the rear", () => {
  const { car, tires, rims, brakes } = wheels();
  expect(car.children).toHaveLength(3);
  for (const mesh of [tires, rims, brakes]) {
    expect(mesh.count).toBe(4);
    expect(mesh.geometry.groups).toHaveLength(0);
  }
  tires.geometry.computeBoundingBox();
  for (let i = 0; i < 4; i++) {
    const transformAtRest = transform(tires, i);
    const bounds = tires.geometry.boundingBox!.clone().applyMatrix4(transformAtRest);
    const center = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3());
    expect(center.x).toBeCloseTo(i % 2 ? 0.866 : -0.866, 5);
    expect(center.y).toBeCloseTo(0.37, 5);
    expect(center.z).toBeCloseTo(i < 2 ? -1.42 : 1.4, 5);
    expect(size.x).toBeCloseTo(i < 2 ? 0.254 : 0.282, 5);
    expect(size.y).toBeCloseTo(0.74, 5);
    expect(size.z).toBeCloseTo(0.74, 5);
    expect(transformAtRest.determinant()).toBeGreaterThan(0);
  }
});

test("both sides roll forward together, calipers only follow steering and rear axles stay straight", () => {
  const { update, tires, rims, brakes } = wheels();
  const initial = brakes.instanceMatrix.array.slice();
  update(Math.PI / 2, 0);
  expect(brakes.instanceMatrix.array).toEqual(initial);
  expect(rims.instanceMatrix.array).toEqual(tires.instanceMatrix.array);
  for (let i = 0; i < 4; i++) {
    const direction = new T.Vector3(0, 1, 0).transformDirection(transform(tires, i));
    expect(direction.z).toBeCloseTo(-1, 5);
  }
  update(Math.PI / 2, 1);
  for (let i = 0; i < 4; i++) {
    for (const part of [tires, rims, brakes]) {
      const outward = new T.Vector3(i % 2 ? 1 : -1, 0, 0).transformDirection(transform(part, i));
      expect(outward.x).toBeCloseTo(i < 2 ? Math.cos(0.43) : 1, 5);
      expect(outward.z).toBeCloseTo(i < 2 ? Math.sin(0.43) : 0, 5);
    }
  }
});
