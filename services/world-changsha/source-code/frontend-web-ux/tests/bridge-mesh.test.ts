import { expect, test } from "bun:test";
import * as T from "three";
import { buildBridge } from "../src/bridge";
import { bridgePanels, bridgeSurface } from "../src/bridge-plan";
import { Batch } from "../src/mesh";
import { survey } from "../src/geography";

for (const white of [true, false]) {
  test(
    (white ? "white" : "detailed") +
      " bridge floor matches the real mesh at deck centre, sidewalks and ramp turns",
    () => {
      const batch = new Batch();
      buildBridge(batch, white);
      const mesh = batch.finish("Orange Isle");
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.62);
      function check(x: number, z: number) {
        const height = bridgeSurface(x, z);
        if (height === undefined) throw new Error("Missing floor at " + [x, z]);
        ray.ray.origin.set(x, height + 0.32, z);
        const hit = ray.intersectObject(mesh, false)[0];
        // A painted dash lies 12 mm above the wearing surface.
        if (!hit || Math.abs(hit.point.y - height) > (white ? 0.001 : 0.014))
          throw new Error(
            "Wrong deck at " + [x, z] + " expected " + height + " hit " + hit?.point.y,
          );
      }
      for (const { start: a, end: b } of bridgePanels) {
        for (const t of [0.12, 0.5, 0.88]) {
          const x = ((a.left[0] + b.left[0]) * (1 - t)) / 2 + ((a.right[0] + b.right[0]) * t) / 2;
          const z = ((a.left[1] + b.left[1]) * (1 - t)) / 2 + ((a.right[1] + b.right[1]) * t) / 2;
          check(x, z);
        }
      }
      for (const pt of [...survey.islandRamp.slice(1), ...survey.eastRamp.slice(0, -1)])
        check(...pt);
      expect(batch.count).toBeGreaterThan(1000);
      mesh.geometry.dispose();
      if (!Array.isArray(mesh.material)) mesh.material.dispose();
    },
  );
}
