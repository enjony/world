import { expect, test } from "bun:test";
import * as T from "three";
import { Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { reception, screens } from "../src/reception";
import { foyer, local } from "../src/survey";

const model = new Model();
reception(model);
const parts = await readComponents(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
const { root } = model.build(parts, new T.MeshBasicMaterial({ side: T.FrontSide }));

test("the metal frame and the player stop follow the same two glass wings", () => {
  const nav = navigation();
  for (const { side, frame, span } of screens) {
    const ray = new T.Raycaster(
      new T.Vector3(),
      new T.Vector3(-Math.sin(frame.yaw), 0, -Math.cos(frame.yaw)),
      0,
      0.67,
    );
    for (let i = 0; i < 40; i++) {
      const { x, z } = local(frame, side * (i / 40 - 0.5) * span, 0.48);
      // Test the frontal approach along world Z. The solid side walls
      // exclude the last body radius at both ends of the screen.
      const front = local(frame, side * (i / 40 - 0.5) * span, 0);
      expect(nav.walk(front.x, front.z + 0.59)).toBe(Math.abs(front.x) < foyer.wall - 0.34);
      const stop = local(frame, side * (i / 40 - 0.5) * span, 0.21);
      expect(nav.walk(stop.x, stop.z)).toBe(false);
      // The transom runs continuously above the six leaves and fixed panes.
      ray.ray.origin.set(x, 3.13, z);
      expect(ray.intersectObject(root, true)[0]?.distance).toBeCloseTo(0.415, 1);
    }
    const edge = local(frame, (side * span) / 2, 0);
    expect(edge.x).toBeCloseTo(side * foyer.wall);
    expect(edge.z).toBeCloseTo(foyer.lobby - foyer.setback);
  }
});

test("each pair of A3 pulls is continuous and fits inside the walking clearance", () => {
  const bows = root.children.filter((object) => object.name.startsWith("panels-pull-"));
  const ray = new T.Raycaster();
  for (const { side, frame, span } of screens) {
    ray.ray.direction.set(-Math.sin(frame.yaw), 0, -Math.cos(frame.yaw));
    for (const centre of [0, 0.4]) {
      for (const direction of centre === 0 ? [side] : [-1, 1]) {
        // Start just beyond each mounting pad and sample along the sweep.
        for (let i = 1; i < 32; i++) {
          const t = i / 32;
          const x =
            side * (centre - 0.5) * span + direction * (0.047 + 0.053 * Math.sin(Math.PI * t));
          const origin = local(frame, x, 0.5);
          ray.ray.origin.set(origin.x, 1.34 + t * 0.86, origin.z);
          const hit = ray.intersectObjects(bows)[0];
          expect(hit).toBeDefined();
          expect(hit!.distance).toBeGreaterThan(0.29);
          expect(hit!.distance).toBeLessThan(0.41);
        }
      }
    }
  }
});
