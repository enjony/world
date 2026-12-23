import { expect, test } from "bun:test";
import { InstancedMesh, MeshBasicMaterial, Scene } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { campusPlaces, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { branch, referenceBranch, teachingAliases } from "../src/pages/home/zengcuoan-plan";
import { isSaveData } from "../../backend-service/save";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { roofMap } from "../src/pages/home/blender-buildings";
import { surfaceRoads } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";
import {
  teachingScene,
  teachingSite,
  zengcuoanTeaching,
} from "../src/pages/home/zengcuoan-teaching";

function build(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.place(9, 12, 0.3);
  c.base = 4;
  c.seed = 8;
  c.lot = "previous";
  c.finishKey = "arts";
  c.rooftop = true;
  c.sign = () => {};
  zengcuoanTeaching(c);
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
  c.place(...teachingSite);
  return c;
}

function indexRoofs(c: Campus) {
  const r = roofMap();
  const material = new MeshBasicMaterial();
  let panels = 0;
  for (const [geo, parts] of c.bins) {
    const mesh = new InstancedMesh(geo, material, parts.length);
    const ids: number[] = [];
    parts.forEach(({ matrix, rooftop }, i) => {
      mesh.setMatrixAt(i, matrix);
      if (rooftop) ids.push(i);
    });
    r.index(mesh, ids);
    panels += ids.length;
  }
  expect(panels).toBe(7);
  c.game.roofHeight = r.height;
  c.game.roofSurface = r.surfaces.height;
}

test("the teaching building shares ground collisions and both landing areas on both tiers", () => {
  const a = build(false),
    b = build(true);
  expect(a.game.obstacles).toEqual(b.game.obstacles);
  const parts = (c: Campus) => [...c.bins.values()].flat();
  expect(parts(b).length).toBeGreaterThan(parts(a).length);
  for (const c of [a, b]) {
    expect(
      parts(c).every(
        ({ matrix }) => matrix.elements.every(Number.isFinite) && matrix.determinant() > 0,
      ),
    ).toBe(true);
    // Check the piers and building masses separately from the avenue trees.
    expect(c.game.obstacles.filter((o) => o.height > 10)).toHaveLength(2);
    expect(c.game.obstacles.filter((o) => o.height === 4.4)).toHaveLength(12);
    indexRoofs(c);
    for (const side of [-1, 1]) {
      const landing = c.project(side * 34, 0);
      expect(c.game.solid(landing.x, landing.z, 0.34)).toBe(true);
      expect(c.game.roofSurface!(landing.x, landing.z, true)).toBeGreaterThan(
        terrainHeight(landing.x, landing.z) + 11,
      );
    }
    for (const x of [-20, -8, 0, 8, 20]) {
      const p = c.project(x, 0);
      expect(c.game.solid(p.x, p.z, 0.34)).toBe(false);
      const surface = c.game.walks!.sample(p.x, p.z);
      expect(surface?.floor).toBe(1);
      expect(c.game.walks!.sample(p.x, p.z, 2)?.floor).toBe(x === 0 ? undefined : 2);
      const apron = c.project(x, 7.9);
      expect(c.game.solid(apron.x, apron.z, 0.34)).toBe(false);
      expect(c.game.roofSurface!(p.x, p.z, true)).toBeGreaterThan(terrainHeight(p.x, p.z) + 11);
    }
    const pier = c.project(3.79, 9.2);
    expect(c.game.solid(pier.x, pier.z, 0.34)).toBe(true);
    const gap = c.project(0, 9.2);
    expect(c.game.solid(gap.x, gap.z, 0.34)).toBe(false);
    const free = c.project(0, 11.3);
    expect(c.game.roofSurface!(free.x, free.z)).toBeUndefined();
  }
});

test("all four angles have a walking start and the apartment path stays open", () => {
  const c = build(false),
    g = c.game;
  expect(teachingScene.views).toHaveLength(4);
  for (const [i, view] of teachingScene.views.entries()) {
    expect(view.every(Number.isFinite)).toBe(true);
    const [p, yaw, pitch] = walkFromScene(teachingScene, i);
    expect(g.walkTo(p, yaw)).toBe(true);
    expect(g.player.x).toBeCloseTo(p.x, 4);
    expect(g.player.z).toBeCloseTo(p.z, 4);
    expect(Number.isFinite(pitch)).toBe(true);
    expect(isSaveData(g.snapshot())).toBe(true);
  }
  let samples = 0;
  for (const [id, w, , path] of surfaceRoads) {
    if (id !== -203) continue;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const n = Math.ceil(Math.hypot(x - u, z - v));
      for (let k = 0; k <= n; k++) {
        const px = x + ((u - x) * k) / n,
          pz = z + ((v - z) * k) / n;
        if (Math.hypot(px - teachingSite[0], pz - teachingSite[1]) > 65) continue;
        expect(g.solid(px, pz, w / 2 + 1.2)).toBe(false);
        samples++;
      }
    }
  }
  expect(samples).toBeGreaterThan(60);
});

test("parachuting, saving, resuming and relaunching work on the terrace and canopy", () => {
  for (const high of [false, true]) {
    const c = build(high),
      g = c.game;
    indexRoofs(c);
    for (const [u, v] of [
      [0, 0],
      [-18, -4],
      [18, 4],
      [22.93, 0],
      [-34, 0],
      [34, 0],
      [-41.5, -7],
      [0, 8.2],
    ] as const) {
      const p = c.project(u, v);
      const h = g.roofSurface!(p.x, p.z, true)!;
      expect(h).toBeGreaterThan(terrainHeight(p.x, p.z) + 3);
      g.reset();
      g.restore({ ...g.snapshot(), player: { ...p, yaw: 0 }, view: 0, flightY: h + 18 });
      expect(g.overRoof).toBe(true);
      g.toggleFlight();
      expect(g.approachingRoof).toBe(true);
      for (let i = 0; i < 36; i++) g.tick(1 / 60, 0, 0, false, false);
      expect(g.falling && g.canopy > 0 && !g.biking).toBe(true);
      const airborne = g.snapshot();
      expect(isSaveData(airborne)).toBe(true);
      g.restore(airborne);
      for (let i = 0; i < 600; i++) g.tick(1 / 60, 0, 0, false, false);
      expect(g.onRoof && !g.flying && !g.boating && !g.biking).toBe(true);
      expect(g.height).toBeCloseTo(h, 4);
      const onRoof = g.snapshot();
      expect(isSaveData(onRoof)).toBe(true);
      g.restore(onRoof);
      expect(g.onRoof).toBe(true);
      g.toggleFlight();
      for (let i = 0; i < 180; i++) g.tick(1 / 60, 0, 0, false, false);
      expect(g.flying && !g.onRoof && g.height > h + 12).toBe(true);
    }
  }
});

test("the branch keeps its interior name and roof, and leaves the old seafront plot", async () => {
  const site = campusPlaces.find((p) => p.key === "b390034")!;
  for (const name of [...teachingAliases, site.name, "海韵学生公寓图书馆"])
    expect(searchPlaces(name, "")[0]?.key, name).toBe(site.key);
  expect(site.view).toBe("?scene=" + teachingScene.id);
  const start = walkStart(site);
  const [fromGuide] = walkFromScene(teachingScene, 1);
  expect(Math.hypot(start.x - fromGuide.x, start.z - fromGuide.z)).toBeLessThan(0.01);
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../public/assets/siming.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  gradeBuildings(scene);
  const roofs = roofMap();
  scene.traverse((m) => {
    if (m instanceof InstancedMesh) roofs.index(m);
  });
  expect(roofs.surfaces.height(referenceBranch.x, referenceBranch.z, true)).toBeUndefined();
  const y = terrainHeight(branch.x, branch.z);
  expect(roofs.surfaces.height(branch.x, branch.z, true)).toBeGreaterThan(y + 5);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    expect(terrainHeight(branch.x + 11.8 * Math.cos(a), branch.z + 11.8 * Math.sin(a))).toBeCloseTo(
      y,
      2,
    );
  }
});

test("old ground saves occupied by new walls keep their outfit and exploration history", () => {
  for (const driving of [false, true]) {
    const c = build(false),
      g = c.game,
      p = { ...c.project(-28, 0), yaw: 0.7 };
    const saved = {
      ...g.snapshot(),
      driving,
      visited: [0, 1, 2],
      outfit: 1,
      ...(driving ? { car: p } : { player: p }),
    };
    expect(g.solid(p.x, p.z, 0.34)).toBe(true);
    g.restore(saved);
    const resumed = g.snapshot(),
      a = driving ? resumed.car : resumed.player;
    expect(resumed.driving).toBe(driving);
    expect(resumed.outfit).toBe(1);
    expect(resumed.visited).toEqual(saved.visited);
    expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeLessThan(22);
    expect(g.solid(a.x, a.z, 0.34)).toBe(false);
    g.restore(resumed);
    expect(g.subject.x).toBeCloseTo(a.x, 3);
    expect(g.subject.z).toBeCloseTo(a.z, 3);
  }
});
