import { test, expect } from "bun:test";
import * as T from "three";
import { coachwork } from "../src/pages/home/vehicle";

function build() {
  const car = new T.Group();
  const brake = coachwork(car);
  car.updateMatrixWorld(true);
  function firstHit(origin: number[], direction: number[]) {
    const ray = new T.Raycaster(
      new T.Vector3().fromArray(origin),
      new T.Vector3().fromArray(direction),
    );
    return ray.intersectObjects(car.children)[0];
  }
  return { car, brake, firstHit };
}

test("the low roof and aero package fit the original gate car's footprint", () => {
  const { car, brake } = build();
  const box = new T.Box3().setFromObject(car);
  expect(box.max.y).toBeLessThan(1.26);
  expect(box.min.y).toBeGreaterThan(0.095);
  expect(box.max.x).toBeCloseTo(-box.min.x, 4);
  expect(box.max.x).toBeLessThan(1.18);
  expect(Math.max(-box.min.z, box.max.z)).toBeLessThan(2.4);
  const lamp = car.getObjectByName("Stop lights") as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  const coasting = lamp.material.color.clone();
  brake(true);
  expect(lamp.material.color.r).toBeGreaterThan(coasting.r);
  brake(false);
  expect(lamp.material.color.equals(coasting)).toBe(true);
});

test("the wheel liners stay beneath the fenders and all four corner vents clear the paint", () => {
  const { firstHit } = build();
  for (const sign of [-1, 1]) {
    for (const z of [-1.54, -1.42, -1.3, 1.3, 1.4, 1.5]) {
      const fender = firstHit([sign * 0.718, 2, z], [0, -1, 0]);
      expect(fender?.object.name).toBe("Sculpted body");
      expect(fender?.point.y).toBeGreaterThan(0.78);
    }
    for (const x of [0.61, 0.665, 0.713, 0.775, 0.817]) {
      const nose = firstHit([sign * x, 0.315, -3], [0, 0, 1]);
      const tail = firstHit([sign * x, 0.433, 3], [0, 0, -1]);
      for (const hit of [nose, tail])
        expect(["Intakes and liners", "Aero package"]).toContain(hit?.object.name ?? "missing");
    }
  }
});
