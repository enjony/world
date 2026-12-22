import { expect, test } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { InstancedMesh, MeshBasicMaterial, Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { roofMap } from "../src/pages/home/blender-buildings";
import { surfaceRoads } from "../src/pages/home/paving";
import { map } from "../src/pages/home/geography";
import { walls } from "../src/pages/home/terrain";
import { terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { dananScene, dananSite, dananKindergarten } from "../src/pages/home/danan-kindergarten";

const [, height, outline] = map.buildings.find(([id]) => id === 560033648)!;
function build(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  walls(c.game, outline, height);
  c.place(9, 12, 0.3);
  c.base = 4;
  c.seed = 8;
  c.lot = "previous";
  c.finishKey = "arts";
  c.rooftop = true;
  c.sign = () => {};
  dananKindergarten(c);
  expect([c.ox, c.oz, c.axis, c.base, c.seed, c.lot, c.finishKey, c.rooftop]).toEqual([
    9,
    12,
    0.3,
    4,
    8,
    "previous",
    "arts",
    true,
  ]);
  c.place(...dananSite);
  return c;
}

test("retain the original school, approach through the gap and leave both roads open", () => {
  const a = build(false),
    b = build(true);
  expect(a.game.obstacles).toEqual(b.game.obstacles);
  expect(a.scene.userData.pavedAreas).toEqual(b.scene.userData.pavedAreas);
  expect(a.scene.userData.pavedAreas[0]).toHaveLength(10);
  const parts = (c: Campus) => [...c.bins.values()].flat();
  expect(parts(b).length).toBeGreaterThan(parts(a).length);
  for (const c of [a, b]) {
    const g = c.game;
    expect(
      parts(c).every(
        ({ matrix }) => matrix.elements.every(Number.isFinite) && matrix.determinant() > 0,
      ),
    ).toBe(true);
    expect(g.obstacles.filter(({ height }) => height > 7)).toHaveLength(1);
    expect(g.solid(dananSite[0], dananSite[1], 0.38)).toBe(true);
    for (let i = 0; i < 40; i++) {
      const p = c.project(0, 7.2 + 0.5 * i);
      expect(g.solid(p.x, p.z, 0.68)).toBe(false);
    }
    for (const [x, z] of [
      [2.67, 18.1],
      [-3.38, 8.19],
      [7, 18.1],
      [17.96, 12],
      [8.52, 7.13],
    ] as const) {
      const p = c.project(x, z);
      expect(g.solid(p.x, p.z, 0.34)).toBe(true);
    }
    let checked = 0;
    for (const [id, w, , path] of surfaceRoads) {
      if (![164548748, 425103818, 425103820].includes(id)) continue;
      for (let i = 1; i < path.length; i++) {
        const [x, z] = path[i - 1]!,
          [u, v] = path[i]!;
        const n = Math.ceil(Math.hypot(x - u, z - v));
        for (let k = 0; k <= n; k++) {
          const px = x + ((u - x) * k) / n,
            pz = z + ((v - z) * k) / n;
          if (Math.hypot(px - dananSite[0], pz - dananSite[1]) > 42) continue;
          expect(g.solid(px, pz, w / 2 + 0.62)).toBe(false);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  }
});

test("all three guided angles return to an unobstructed position on foot", () => {
  expect(dananScene.views).toHaveLength(3);
  for (const high of [true, false]) {
    const g = build(high).game;
    for (const [i, v] of dananScene.views.entries()) {
      expect(v.every(Number.isFinite)).toBe(true);
      const [p, yaw, pitch] = walkFromScene(dananScene, i);
      expect(g.walkTo(p, yaw)).toBe(true);
      expect(g.player.x).toBeCloseTo(p.x, 4);
      expect(g.player.z).toBeCloseTo(p.z, 4);
      expect(Number.isFinite(pitch)).toBe(true);
      expect(isSaveData(g.snapshot())).toBe(true);
    }
  }
});

test("the original pitched roof is gone and both decks and porch support parachutes and saves", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  const base = terrainHeight(dananSite[0], dananSite[1]);
  for (const high of [false, true]) {
    const c = build(high),
      g = c.game,
      roofs = roofMap();
    let shells = 0;
    scene.traverse((node) => {
      if (!(node instanceof InstancedMesh)) return;
      if (node.userData.kind === "OSM 560033648") shells += node.count;
      roofs.index(node);
    });
    expect(shells).toBe(1);
    expect(roofs.surfaces.height(dananSite[0], dananSite[1])).toBeCloseTo(base + height, 2);
    const material = new MeshBasicMaterial();
    for (const [geo, parts] of c.bins) {
      const mesh = new InstancedMesh(geo, material, parts.length);
      const ids: number[] = [];
      parts.forEach(({ matrix, rooftop }, i) => {
        mesh.setMatrixAt(i, matrix);
        if (rooftop) ids.push(i);
      });
      roofs.index(mesh, ids);
    }
    g.roofHeight = roofs.height;
    g.roofSurface = roofs.surfaces.height;
    for (const [u, v, dy] of [
      [-9, 0, 17.275],
      [9, 0, 17.275],
      [0, 0, 17.35],
      [0, 7.35, 4.235],
      [6.83, 2.65, 18.3525],
    ] as const) {
      const p = c.project(u, v);
      const h = g.roofSurface!(p.x, p.z, true)!;
      expect(h).toBeCloseTo(base + dy, 3);
      g.reset();
      g.restore({
        ...g.snapshot(),
        player: { ...p, yaw: 0 },
        view: 0,
        flightY: h + 18,
      });
      expect(g.overRoof).toBe(true);
      g.toggleFlight();
      expect(g.approachingRoof).toBe(true);
      for (let i = 0; i < 36; i++) g.tick(1 / 60, 0, 0, false, false);
      expect(g.falling && g.canopy > 0 && !g.biking).toBe(true);
      const air = g.snapshot();
      expect(isSaveData(air)).toBe(true);
      g.restore(air);
      for (let i = 0; i < 600; i++) g.tick(1 / 60, 0, 0, false, false);
      expect(g.onRoof && !g.flying && !g.boating && !g.biking).toBe(true);
      expect(g.height).toBeCloseTo(h, 3);
      const save = g.snapshot();
      expect(isSaveData(save)).toBe(true);
      g.restore(save);
      expect(g.onRoof).toBe(true);
      g.toggleFlight();
      for (let i = 0; i < 180; i++) g.tick(1 / 60, 0, 0, false, false);
      expect(g.flying && !g.onRoof && g.height > h + 12).toBe(true);
    }
    const yard = c.project(0, 12);
    expect(g.roofSurface(yard.x, yard.z)).toBeUndefined();
  }
}, 15000);
