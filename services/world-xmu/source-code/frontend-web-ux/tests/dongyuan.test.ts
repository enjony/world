import { expect, test } from "bun:test";
import { Mesh, Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { GradedPaving } from "../src/pages/home/graded-paving";
import { inside } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { dongyuan } from "../src/pages/home/net-courts";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";

for (const high of [true, false]) {
  test("Dongyuan has three distinct playable surfaces and a connected aisle, high=" + high, () => {
    const game = new Game();
    const c = new Campus(new Scene(), game, high);
    c.sign = () => {};
    const paint = new GradedPaving(c);
    dongyuan(c, paint);
    paint.finish();
    const { outline } = game.areas.find((a) => a.name === "东苑球场")!;
    const mesh = c.scene.children.find((m) => m instanceof Mesh && m.userData.ground) as Mesh;
    const p = mesh.geometry.getAttribute("position"),
      triangles = mesh.geometry.index!;
    // Measure the visible courts from the emitted triangles, not from
    // a count of entries in the list of scenes or invisible colliders.
    let covered = 0;
    for (let k = 0; k < triangles.count; k += 3) {
      const i = triangles.getX(k),
        j = triangles.getX(k + 1),
        l = triangles.getX(k + 2);
      const x = p.getX(i),
        z = p.getZ(i);
      if (Math.abs(p.getY(i) - terrainHeight(x, z) - 0.033) > 0.0005) continue;
      covered += ((p.getZ(j) - z) * (p.getX(l) - x) - (p.getX(j) - x) * (p.getZ(l) - z)) / 2;
    }
    expect(covered).toBeCloseTo(8 * 10.97 * 23.77 + 4 * 9 * 18 + 2 * 6.1 * 13.4, 1);
    for (const [name, u, v, height] of [
      ["网球场", 67, -16.5, 1],
      ["排球场", 19, -78.4, 2.38],
      ["羽毛球场", 24.15, -97.5, 1.54],
    ] as const) {
      const entries = searchPlaces("东苑" + name, "运动");
      expect(entries.map((p) => p.key)).toEqual(["b1441416"]);
      const place = entries[0]!;
      expect(place.view).toBe("?scene=dongyuan");
      const start = walkStart(place);
      expect(inside(outline, start.x, start.z)).toBe(true);
      expect(game.solid(start.x, start.z, 0.44)).toBe(false);
      const { x, z } = c.project(u, v);
      expect(inside(outline, x, z)).toBe(true);
      expect(game.solid(x, z, 0.34, height - 0.08)).toBe(true);
      expect(game.solid(x, z, 0.34, height + 0.18)).toBe(false);
      expect(
        Array.from(c.bins.values())
          .flat()
          .some(({ matrix }) => {
            const m = matrix.elements;
            return (
              Math.hypot(m[12] - x, m[14] - z) < 0.02 &&
              m[0] > 5 &&
              Math.abs(m[13] - terrainHeight(x, z) - height) < 0.02
            );
          }),
      ).toBe(true);
    }
    for (let v = 1; v >= -73; v -= 0.25) {
      const p = c.project(35, v);
      expect(game.solid(p.x, p.z, 0.4)).toBe(false);
    }
    const scene = guideEntries.get("scene-dongyuan")!.entry;
    for (const k of scene.views.keys()) {
      const [spot] = walkFromScene(scene, k);
      expect(inside(outline, spot.x, spot.z)).toBe(true);
      expect(game.solid(spot.x, spot.z, 0.4)).toBe(false);
    }
  });
}
