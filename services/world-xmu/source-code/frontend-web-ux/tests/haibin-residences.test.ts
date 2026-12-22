import { expect, test } from "bun:test";
import { InstancedMesh, MeshBasicMaterial, Scene } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isSaveData } from "../../backend-service/save";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { inside } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { campusPlaces, searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { roofMap } from "../src/pages/home/blender-buildings";
import { haibinHomes, homeName } from "../src/pages/home/haibin-lots";
import { haibinLinks, onHaibinPath } from "../src/pages/home/haibin-links";
import {
  haibinApartment,
  haibinResidences,
  haibinScene,
  nearHaibinHome,
} from "../src/pages/home/haibin-residences";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { surfaceRoads } from "../src/pages/home/paving";

function build(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  c.place(12, 14, 0.5);
  c.base = 5;
  c.lot = "previous";
  c.finishKey = "arts";
  c.rooftop = true;
  const seed = c.seed;
  for (const _ of haibinResidences(c)) {
    /* build all rows */
  }
  expect([c.ox, c.oz, c.axis, c.seed, c.base, c.lot, c.finishKey, c.rooftop]).toEqual([
    12,
    14,
    0.5,
    seed,
    5,
    "previous",
    "arts",
    true,
  ]);
  return c;
}

test("each numbered entrance has its own label, path, reachable start and matching footprint", () => {
  const dense = build(true),
    phone = build(false);
  expect(dense.game.obstacles).toEqual(phone.game.obstacles);
  expect(dense.game.obstacles).toHaveLength(46);
  expect(dense.bins.get(cube)!.length).toBeGreaterThan(phone.bins.get(cube)!.length);
  expect(searchPlaces("海滨小区", "")[0]?.name).toBe("海滨16");
  expect(searchPlaces("海滨一号楼", "")[0]?.name).toBe("海滨01");
  expect(searchPlaces("博后公寓四号楼", "")[0]?.name).toBe("博士后公寓4");
  for (const [n, x, z] of haibinHomes) {
    const label = homeName(n);
    const place = campusPlaces.find((p) => p.name === label)!;
    expect([place.x, place.z, place.view]).toEqual([x, z, "?scene=haibin-residences"]);
    expect(nearHaibinHome(x, z)).toBe(true);
    const pos = walkStart(place),
      g = dense.game;
    expect(g.solid(x, z, 0.35), label).toBe(true);
    expect(g.solid(pos.x, pos.z, 0.64), label).toBe(false);
    expect(g.areas.find((a) => inside(a.outline, pos.x, pos.z))?.name, label).toBe(label);
    expect(g.walkTo(pos, pos.yaw)).toBe(true);
    expect(g.player.x).toBeCloseTo(pos.x, 3);
    expect(g.player.z).toBeCloseTo(pos.z, 3);
    expect(
      dense.scene.userData.pavedAreas.some((ring: [number, number][]) =>
        inside(ring, pos.x, pos.z),
      ),
      label,
    ).toBe(true);
  }
  for (const [i] of haibinScene.views.entries()) {
    const [p, yaw] = walkFromScene(haibinScene, i);
    expect(dense.game.walkTo(p, yaw)).toBe(true);
    expect(dense.game.areas.find((a) => inside(a.outline, p.x, p.z))?.name).toBe("海滨16");
  }
  for (const [x, z, u, v] of haibinLinks) {
    const n = Math.ceil(Math.hypot(u - x, v - z) * 2);
    for (let j = 0; j <= n; j++) {
      const a = x + ((u - x) * j) / n,
        b = z + ((v - z) * j) / n;
      expect(onHaibinPath(a, b)).toBe(true);
      expect(dense.game.solid(a, b, 0.72)).toBe(false);
    }
  }
  let count = 0;
  for (const [id, w, , path] of surfaceRoads) {
    if (![129281220, 1486350753, 1486350754].includes(id)) continue;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [u, v] = path[i]!;
      const n = Math.ceil(Math.hypot(x - u, z - v));
      for (let j = 0; j < n; j++) {
        expect(dense.game.solid(x + ((u - x) * j) / n, z + ((v - z) * j) / n, w / 2 + 0.64)).toBe(
          false,
        );
        count++;
      }
    }
  }
  expect(count).toBeGreaterThan(400);
});

test("retaining walls cover every grade change on the actual rotated perimeter", () => {
  for (const row of haibinHomes) {
    const c = new Campus(new Scene(), new Game());
    haibinApartment(c, row);
    const pieces = c.bins.get(cube)!;
    expect(
      pieces.every((p) => p.matrix.elements.every(Number.isFinite) && p.matrix.determinant() > 0),
    ).toBe(true);
    const m = pieces[0]!.matrix.elements;
    const bottom = m[13]! - m[5]! * 0.5;
    let least = Infinity;
    for (const s of [-0.5, 0.5])
      for (let i = -150; i <= 150; i++) {
        const t = i / 300;
        for (const [u, v] of [
          [s, t],
          [t, s],
        ] as const) {
          const y = terrainHeight(m[12]! + m[0]! * u + m[8]! * v, m[14]! + m[2]! * u + m[10]! * v);
          least = Math.min(least, y - bottom);
        }
      }
    expect(least, homeName(row[0])).toBeGreaterThan(0.12);
  }
});

test("graded Blender groups vacate the old blocks and both tiers land on the numbered roofs", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(scene);
  for (const high of [false, true]) {
    const c = build(high),
      g = c.game,
      roofs = roofMap();
    scene.traverse((m) => {
      if (m instanceof InstancedMesh) roofs.index(m);
    });
    for (const [n, x, z] of haibinHomes)
      expect(roofs.surfaces.height(x, z, true), homeName(n)).toBeUndefined();
    for (const [shape, parts] of c.bins) {
      const m = new InstancedMesh(shape, new MeshBasicMaterial(), parts.length),
        ids: number[] = [];
      parts.forEach(({ matrix, rooftop }, i) => {
        m.setMatrixAt(i, matrix);
        if (rooftop) ids.push(i);
      });
      roofs.index(m, ids);
    }
    g.roofHeight = roofs.height;
    g.roofSurface = roofs.surfaces.height;
    for (const [n, x, z] of haibinHomes) {
      const h = g.roofSurface(x, z, true)!;
      expect(h - terrainHeight(x, z), homeName(n)).toBeGreaterThan(16);
      g.reset();
      g.restore({ ...g.snapshot(), player: { x, z, yaw: 0 }, view: 0, flightY: h + 13 });
      g.toggleFlight();
      expect(g.approachingRoof, homeName(n)).toBe(true);
      for (let i = 0; i < 450; ++i) g.tick(1 / 60, 0, 0, false, false);
      expect(g.onRoof && !g.flying && !g.biking, homeName(n)).toBe(true);
      expect(g.height).toBeCloseTo(h, 3);
      const landed = g.snapshot();
      expect(isSaveData(landed)).toBe(true);
      g.restore(landed);
      expect(g.onRoof).toBe(true);
    }
  }
}, 15000);
