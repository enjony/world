import { test, expect } from "bun:test";
import { Mesh, Scene, TorusGeometry } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { terrainHeight } from "../src/pages/home/relief";
import { yanwuBasketball, yanwuCourts } from "../src/pages/home/yanwu-basket";
import { yanwuAt, yanwuScene } from "../src/pages/home/yanwu-plan";

for (const high of [false, true])
  test(
    "Yanwu west has 19 full courts, a level deck, 38 hoops and clear aisles, high=" + high,
    () => {
      const c = new Campus(new Scene(), new Game(), high);
      c.place(50, 70, 0.73);
      c.base = 22;
      c.lot = "survey";
      c.rooftop = true;
      yanwuBasketball(c);
      expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop]).toEqual([
        50,
        70,
        0.73,
        22,
        "survey",
        true,
      ]);
      expect(yanwuCourts.map((p) => p.id).sort()).toEqual(
        Array.from({ length: 19 }, (_, i) => 1116456166 + i),
      );
      const mesh = c.scene.children.find((m) => m instanceof Mesh && m.userData.ground) as Mesh;
      const p = mesh.geometry.getAttribute("position"),
        t = mesh.geometry.index!;
      let area = 0;
      for (let n = 0; n < t.count; n += 3) {
        const i = t.getX(n),
          j = t.getX(n + 1),
          k = t.getX(n + 2);
        if (Math.abs(p.getY(i) - 0.032) > 0.0001) continue;
        area +=
          ((p.getZ(j) - p.getZ(i)) * (p.getX(k) - p.getX(i)) -
            (p.getX(j) - p.getX(i)) * (p.getZ(k) - p.getZ(i))) /
          2;
      }
      expect(area).toBeCloseTo(19 * 15 * 28, 1);
      const rims = Array.from(c.bins.entries())
        .filter(([s]) => s instanceof TorusGeometry)
        .flatMap(([, list]) => list.map((o) => o.matrix.elements));
      expect(rims).toHaveLength(38);
      for (const { u, v } of yanwuCourts) {
        for (const x of [-7.5, 0, 7.5])
          for (const z of [-14, 0, 14]) {
            const b = yanwuAt(u + x, v + z);
            expect(terrainHeight(...b)).toBeCloseTo(5, 3);
            expect(c.game.solid(...b, 0.32)).toBe(false);
          }
        for (const side of [-1, 1]) {
          const [x, z] = yanwuAt(u, v + side * 12.425);
          const rim = rims.find((m) => Math.hypot(m[12]! - x, m[14]! - z) < 0.02);
          expect(rim?.[13]).toBeCloseTo(terrainHeight(x, z) + 0.032 + 3.05, 1);
          expect(c.game.solid(...yanwuAt(u, v + side * 14.62), 0.32)).toBe(true);
        }
      }
      for (const name of [yanwuScene.name, ...yanwuScene.aliases!]) {
        const place = searchPlaces(name, "运动")[0]!;
        expect(place.key).toBe(yanwuScene.id);
        const point = walkStart(place);
        expect(c.game.solid(point.x, point.z, 0.4)).toBe(false);
      }
      for (let u = -37; u < 33; u += 0.25)
        expect(c.game.solid(...yanwuAt(u, 57.6), 0.62)).toBe(false);
    },
  );
