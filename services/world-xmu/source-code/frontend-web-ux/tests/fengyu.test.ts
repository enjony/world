import { test, expect } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { roofMap } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { fengyu } from "../src/pages/home/fengyu";
import { hallPoint } from "../src/pages/home/fengyu-plan";
import { stairSurface } from "../src/pages/home/hillside-steps";
import { terrainHeight } from "../src/pages/home/relief";
import { searchPlaces } from "../src/pages/home/campus-index";

test("Fengyu–Blender handoff keeps one stone shell below the ridge and removes old floors", async () => {
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../public/assets/siming.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  gradeBuildings(scene);
  const shells: number[] = [];
  scene.traverse((m) => {
    if (!(m instanceof T.InstancedMesh) || m.userData.kind !== "OSM 152570634") return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    for (let i = 0; i < m.count; i++) {
      const matrix = new T.Matrix4();
      m.getMatrixAt(i, matrix);
      shells.push(m.geometry.boundingBox!.clone().applyMatrix4(matrix).max.y);
    }
  });
  expect(shells).toHaveLength(1);
  expect(shells[0]!).toBeCloseTo(22.3, 1);
});

for (const high of [false, true]) {
  test("Fengyu entrance, steps, awning and roof share the same grade, high=" + high, () => {
    const c = new Campus(new T.Scene(), new Game(), high);
    c.place(21, 1, 0.2);
    c.base = 14;
    c.lot = "previous";
    c.clearPlanting = () => true;
    const seed = c.seed;
    fengyu(c);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.seed, c.rooftop, c.clearPlanting(0, 0)]).toEqual([
      21,
      1,
      0.2,
      14,
      "previous",
      seed,
      false,
      true,
    ]);
    expect(searchPlaces("风雨球馆", "运动").map((p) => [p.key, p.view])).toEqual([
      ["b382448", "?scene=fengyu"],
    ]);
    const roofs = roofMap();
    for (const [shape, items] of c.bins) {
      const tops = items.filter((i) => i.rooftop);
      if (!tops.length) continue;
      const m = new T.InstancedMesh(shape, new T.MeshBasicMaterial(), tops.length);
      tops.forEach((item, i) => m.setMatrixAt(i, item.matrix));
      roofs.index(m);
    }
    expect(roofs.surfaces.height(...hallPoint(0, 0), true)).toBeGreaterThan(25.9);
    expect(roofs.surfaces.height(...hallPoint(0, -11), true)).toBeCloseTo(18.2, 1);
    for (const [u, side, top] of [
      [-3.85, -1, 12.69],
      [0, -1, 12.69],
      [3.85, -1, 12.69],
      [-11.55, 1, 16.14],
      [11.55, 1, 15.59],
    ] as const) {
      let previous: number | undefined,
        delta = 0;
      for (let i = 0; i <= 100; i++) {
        const [x, z] = hallPoint(u, (14.5 - i * 0.042) * side);
        expect(c.game.solid(x, z, 0.37)).toBe(false);
        const y = stairSurface(x, z, terrainHeight(x, z));
        if (previous !== undefined) delta = Math.max(delta, Math.abs(y - previous));
        previous = y;
      }
      expect(c.game.solid(...hallPoint(u, side * 9.83), 0.37)).toBe(true);
      expect(delta).toBeLessThan(0.18);
      expect(previous).toBeCloseTo(top, 3);
      const plate = c.bins.get(cube)!.some(({ matrix }) => {
        const e = matrix.elements;
        return Math.abs(e[13] + e[5] / 2 - top) < 0.002 && e[0] > 2.5;
      });
      expect(plate).toBe(true);
    }
  });
}
