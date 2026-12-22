import { factoryScene, factoryRoofs, bottlingPlant } from "../src/pages/home/jiannan-water";
import { climbingScene, wallRoofs, climbingWall } from "../src/pages/home/climbing";
import { huaqiaoScene, huaqiaoRoofs, huaqiaoHome } from "../src/pages/home/huaqiao";
import { yifuScene, yifuRoofs, yifuHall } from "../src/pages/home/yifu";
import { mailScene, mailRoofs, campusMail } from "../src/pages/home/campus-mail";
import { expect, test } from "bun:test";
import { InstancedMesh, MeshBasicMaterial, Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { roofMap } from "../src/pages/home/blender-buildings";
import { campusPlaces, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { walkFromScene, type GuidedScene } from "../src/pages/home/scene-guide";
import { terrainHeight } from "../src/pages/home/relief";
import { inside } from "../src/pages/home/geography";
import { wallRuns } from "../src/pages/home/perimeter";
import { surfaceRoads } from "../src/pages/home/paving";
import { climbYard, inMappedYard, nurseryYard } from "../src/pages/home/mapped-lots";
import { nurseryScene, nurseryRoofs, plantNursery } from "../src/pages/home/nursery";

test("clearing a lot keeps the same size and frond samples for the next tree", () => {
  for (const palm of [false, true]) {
    const draw = (clear: boolean) => {
      const c = new Campus(new Scene(), new Game());
      c.clearPlanting = () => clear;
      c.tree(-369, -292, palm);
      c.clearPlanting = undefined;
      c.tree(-361, -283);
      return [c.seed, c.game.obstacles.at(-1)];
    };
    expect(draw(true)).toEqual(draw(false));
  }
});

// Exercise the actual campus instancer and triangle-based roof index, not
// an assumed height from the guide. Keep save tests in both graphics tiers.
function lot(draw: (c: Campus) => void, high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.place(83, -43, 0.87);
  c.seed = 37;
  c.lot = "before";
  c.finishKey = "survey";
  c.rooftop = true;
  c.base = 62;
  c.sign = () => {};
  draw(c);
  expect([c.ox, c.oz, c.axis, c.base, c.seed, c.lot, c.finishKey, c.rooftop]).toEqual([
    83,
    -43,
    0.87,
    62,
    37,
    "before",
    "survey",
    true,
  ]);
  const r = roofMap(),
    material = new MeshBasicMaterial();
  for (const [geo, parts] of c.bins) {
    const mesh = new InstancedMesh(geo, material, parts.length),
      ids: number[] = [];
    for (const [i, { matrix, rooftop }] of parts.entries()) {
      if (!matrix.elements.every(Number.isFinite) || !(matrix.determinant() > 0))
        throw Error("invalid lot geometry");
      mesh.setMatrixAt(i, matrix);
      if (rooftop) ids.push(i);
    }
    if (ids.length) r.index(mesh, ids);
  }
  c.game.roofHeight = r.height;
  c.game.roofSurface = r.surfaces.height;
  return c.game;
}

function checkSite(
  key: string,
  guide: GuidedScene,
  draw: (c: Campus) => void,
  roofs: readonly (readonly number[])[],
) {
  test(guide.name + " can be found, approached and landed on in both graphics tiers", () => {
    const site = campusPlaces.find((p) => p.key === key)!;
    expect(site.view).toBe("?scene=" + guide.id);
    for (const name of [guide.name, ...(guide.aliases ?? [])])
      expect(searchPlaces(name, "")[0]?.key, name).toBe(key);
    const games = [lot(draw, false), lot(draw, true)];
    expect(games[0]!.obstacles).toEqual(games[1]!.obstacles);
    for (const g of games) {
      const spot = walkStart(site);
      expect(g.solid(spot.x, spot.z, 0.35)).toBe(false);
      expect(g.areas.find((a) => inside(a.outline, spot.x, spot.z))?.name).toBe(guide.name);
      for (let i = 0; i < guide.views.length; i++) {
        const [p, yaw] = walkFromScene(guide, i);
        expect(g.walkTo(p, yaw)).toBe(true);
        expect(Math.hypot(p.x - g.player.x, p.z - g.player.z)).toBeLessThan(0.01);
      }
      for (const roof of roofs) {
        const x = roof[0]!,
          z = roof[1]!;
        expect(inMappedYard(x, z)).toBe(true);
        expect(g.solid(x, z, 0.35)).toBe(true);
        const y = g.roofSurface!(x, z, true)!;
        expect(y - terrainHeight(x, z)).toBeGreaterThan(2.45);
        g.reset();
        g.restore({ ...g.snapshot(), player: { x, z, yaw: 0 }, view: 0, flightY: y + 14 });
        g.toggleFlight();
        expect(g.approachingRoof).toBe(true);
        for (let k = 0; k < 500; k++) g.tick(1 / 60, 0, 0, false, false);
        expect(g.onRoof && !g.flying && !g.biking).toBe(true);
        expect(g.height).toBeCloseTo(y, 3);
        const saved = g.snapshot();
        expect(isSaveData(saved)).toBe(true);
        g.restore(saved);
        expect(g.onRoof).toBe(true);
      }
    }
  });
}

checkSite("b390058", factoryScene, bottlingPlant, factoryRoofs);
checkSite("climbing", climbingScene, climbingWall, wallRoofs);
checkSite("b393354", huaqiaoScene, huaqiaoHome, huaqiaoRoofs);
checkSite("b382466", yifuScene, yifuHall, yifuRoofs);
checkSite("b391447", mailScene, campusMail, mailRoofs);
checkSite("b390053", nurseryScene, plantNursery, nurseryRoofs);
test("the climbing mat is level with a clear sloped approach inside the perimeter", () => {
  const [x, z, yaw] = wallRoofs[0];
  const at = (u: number, v: number): [number, number] => [
    x + Math.cos(yaw) * u + Math.sin(yaw) * v,
    z - Math.sin(yaw) * u + Math.cos(yaw) * v,
  ];
  const g = lot(climbingWall, false);
  for (const u of [-9.3, 0, 9.3])
    for (const v of [2.3, 6.4, 10.58]) expect(terrainHeight(...at(u, v))).toBeCloseTo(68.35, 2);
  let previous = terrainHeight(...at(0, 6));
  for (let v = 7; v <= 30; v++) {
    const p = at(0, v),
      y = terrainHeight(...p);
    expect(g.solid(...p, 0.65)).toBe(false);
    expect(Math.abs(y - previous)).toBeLessThan(0.23);
    previous = y;
  }
  expect(previous).toBeLessThan(67);
  for (const { x, z, yaw, length } of wallRuns()) {
    if (Math.hypot(x + 260, z + 766) > 60 + length / 2) continue;
    for (let i = -length / 2; i <= length / 2; i++)
      expect(inside(climbYard, x + Math.cos(yaw) * i, z - Math.sin(yaw) * i)).toBe(false);
  }
});

test("the east shore path and nursery share the yard without an interior campus fence", () => {
  const g = lot(plantNursery, false);
  const wc = campusPlaces.find((p) => p.key === "p390044")!,
    p = walkStart(wc);
  expect(g.solid(p.x, p.z, 0.35)).toBe(false);
  expect(g.areas.find((a) => inside(a.outline, p.x, p.z))?.name).toBe(wc.name);
  let samples = 0;
  for (const [id, w, , path] of surfaceRoads) {
    if (id !== 127162425) continue;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!,
        n = Math.ceil(Math.hypot(u - x, v - z));
      for (let j = 0; j <= n; j++) {
        const a = x + ((u - x) * j) / n,
          b = z + ((v - z) * j) / n;
        if (a < 118 || a > 160 || b < -300 || b > -240) continue;
        expect(g.solid(a, b, w / 2 + 0.6)).toBe(false);
        samples++;
      }
    }
  }
  expect(samples).toBeGreaterThan(43);
  for (const { x, z, yaw, length } of wallRuns()) {
    for (let i = -length / 2; i <= length / 2; i++) {
      const a = x + Math.cos(yaw) * i,
        b = z - Math.sin(yaw) * i;
      if (a < 100 || a > 227 || b > -210 || b < -370) continue;
      expect(inside(nurseryYard, a, b)).toBe(false);
      expect(g.solid(a, b, 1)).toBe(false);
    }
  }
});
