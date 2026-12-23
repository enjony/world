import { expect, test } from "bun:test";
import { PerspectiveCamera, Raycaster, Vector2 } from "three";
import { bridge, land } from "../src/landform";
import type { Light } from "../src/light";
import { distance, ground } from "../src/survey";
import { garden } from "../src/trees";
import * as forms from "../src/shade-trees";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();

test("the short landing grove stays rooted at both rows on the bridge approach", () => {
  const { plants, obstacles } = garden({ uniforms: {} } as Light, plan, false);
  const stations = [
    [2476, 1571],
    [2494, 1577],
    [2512, 1580],
    [2530, 1580],
    [2547, 1576],
    [2458, 1555],
    [2477, 1557],
    [2497, 1559],
  ] as const;
  for (const [u, v] of stations) {
    const root = ground(u, v);
    const trees = plants.filter((p) => p.type === "rain" && distance(p, root) < 0.32);
    expect(trees).toHaveLength(1);
    const p = trees[0]!;
    expect(p.y).toBeCloseTo(land(p.x, p.z), 6);
    expect(p.width).toBeGreaterThan(3);
    expect(obstacles.some((t) => distance(t, p) < 0.001 && t.top > 3)).toBe(true);
  }
});

test("the bridge view clears the academic eaves but retains crowns in front of the lower floors", () => {
  // Panorama 223, matching the bridge-academic fixture. Keep the same angular
  // probes for both levels of foliage detail, independent of screen aspect.
  const aspect = 16 / 9;
  const camera = new PerspectiveCamera(
    (360 / Math.PI) * Math.atan(Math.tan((93 * Math.PI) / 360) / aspect),
    aspect,
    0.085,
    2500,
  );
  camera.position.set(bridge.x, 3.25, bridge.z);
  camera.rotation.set(0.066, 2.692, 0, "YXZ");
  camera.updateMatrixWorld();
  const ray = new Raycaster();
  ray.far = 60;
  for (const small of [false, true]) {
    const trees = garden({ uniforms: {} } as Light, plan, small);
    trees.prepare(forms);
    trees.update(camera.position, false);
    trees.root.updateMatrixWorld();
    const grove = trees.root.children.filter((o) => o.visible);
    const blocked = (x: number, y: number) => {
      ray.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera);
      return ray.intersectObjects(grove, false).length > 0;
    };
    for (const [x, y] of [
      [0.33, 0.39],
      [0.429, 0.34],
      [0.49, 0.31],
      [0.52, 0.38],
      [0.55, 0.33],
      [0.59, 0.35],
      [0.68, 0.43],
    ] as const)
      expect(blocked(x, y)).toBe(false);
    expect(blocked(0.525, 0.45)).toBe(true);
  }
});
