import { expect, test } from "bun:test";
import { Scene, type Object3D } from "three";
import survey from "../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { eastPaths } from "../src/pages/home/east-plan";
import { perimeterLines } from "../src/pages/home/perimeter-lines";
import { map, type Outline } from "../src/pages/home/geography";

test("Haiyun neighbours use the same collision geometry in the game and Blender schedule", () => {
  const build = (exporting: boolean) => {
    const scene = new Scene();
    const lots = new Set<string>();
    if (exporting)
      scene.userData.recordLot = (
        name: string,
        _finish: string,
        _shape: unknown,
        obj: Object3D,
      ) => {
        lots.add(name);
        if (!obj.scale.toArray().every((n) => n > 0 && Number.isFinite(n)))
          throw new Error("Invalid scale in " + name);
      };
    const game = new Game();
    const c = new Campus(scene, game);
    c.place(1, 2, 3);
    c.base = 42;
    c.lot = "previous";
    haiyunNeighbors(c);
    expect([c.ox, c.oz, c.axis, c.base, c.lot]).toEqual([1, 2, 3, 42, "previous"]);
    if (exporting) expect(lots).toEqual(new Set(survey.buildings.map((b) => "海韵周边 · " + b.id)));
    for (const b of survey.buildings) {
      const open = b.form === "court" || b.form === "cloister";
      expect(game.solid(b.x, b.z, 0.35), b.id).toBe(!open);
    }
    return game;
  };
  expect(build(false).obstacles).toEqual(build(true).obstacles);
});

test("neighbouring buildings leave all mapped roads, teaching paths and perimeter runs clear", () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new Scene(), game));
  function check(path: Outline, radius: number, name: string) {
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [tx, tz] = path[i]!;
      if (
        Math.max(x, tx) < 560 ||
        Math.min(x, tx) > 1420 ||
        Math.max(z, tz) < 130 ||
        Math.min(z, tz) > 805
      )
        continue;
      const length = Math.hypot(tx - x, tz - z);
      if (!length) continue;
      const n = Math.ceil(length);
      for (let k = 0; k <= n; k++) {
        const a = x + ((tx - x) * k) / n,
          b = z + ((tz - z) * k) / n;
        if (a < 560 || a > 1420 || b < 130 || b > 805) continue;
        // Test centreline and both edges separately. A single road-width
        // actor would touch buildings outside oblique bends at its corners.
        for (const side of [-radius, 0, radius])
          if (
            game.solid(a + (side * (tz - z)) / length, b - (side * (tx - x)) / length, 0.22, 0.01)
          )
            throw new Error(name + " overlaps a building at " + a + ", " + b);
      }
    }
  }
  for (const [id, w, bridge, path] of map.roads) if (!bridge) check(path, w / 2, String(id));
  for (const path of eastPaths) check(path, 3.75, "Haiyun");
  for (const { points, name } of perimeterLines) check(points, 0.3, name);
});
