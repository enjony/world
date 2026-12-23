import { rows, schools } from "../src/pages/home/public-places";
import { shoppingRow } from "../src/pages/home/furong-shops";
import { teachingHall } from "../src/pages/home/teaching-halls";
import { artCentre } from "../src/pages/home/academic";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { southHall } from "../src/pages/home/jiannan";
import { fieldLevel } from "../src/pages/home/heightmap";
import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isSaveData } from "../../backend-service/save";
import { Game, distance } from "../src/pages/home/game";
import { inside, map, span } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { roofMap } from "../src/pages/home/blender-buildings";

function advance(g: Game, frames: number, forward = 0) {
  for (let i = 0; i < frames; i++) g.tick(1 / 60, 0, forward, true, false);
}

function airborne(g: Game, x: number, z: number, y: number) {
  g.reset();
  g.restore({ ...g.snapshot(), player: { x, z, yaw: 0 }, view: 0, flightY: y });
}

test("parachutes land and relaunch on every modeled building footprint in the real campus GLB", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  const roofs = roofMap();
  const count = gradeBuildings(scene);
  // The west gable now replaces 516 original GLB parts. Include its
  // actual roof batches in both the inventory and the landing checks.
  const centre = new Campus(new T.Scene(), new Game());
  const outline = map.buildings.find(([id]) => id === 154987231)![2];
  const box = span(outline);
  centre.base = terrainHeight(box.x, box.z);
  centre.lot = "OSM 154987231";
  centre.sign = () => {};
  artCentre(centre);
  // The terrain-dependent Jiannan entrance and stands share the new stair mesh.
  const hall = new Campus(new T.Scene(), new Game());
  hall.base = fieldLevel;
  hall.lot = "OSM 560033573";
  hall.sign = () => {};
  southHall(hall);
  const material = new T.MeshBasicMaterial();
  let replacements = 0;
  const restored = new Campus(new T.Scene(), new Game());
  for (const site of [...rows, ...schools]) {
    const [, h, p] = map.buildings.find(([id]) => id === site.lot)!;
    const { x, z } = span(p),
      base = terrainHeight(x, z);
    if ("shops" in site) shoppingRow(restored, site, base, h);
    else teachingHall(restored, site, base, h);
    expect(restored.rooftop).toBe(false);
  }
  for (const source of [centre, hall, restored]) {
    for (const [geometry, items] of source.bins) {
      const selected = items.filter((item) => item.rooftop);
      if (!selected.length) continue;
      const mesh = new T.InstancedMesh(geometry, material, selected.length);
      selected.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
      if (source === centre) replacements += selected.length;
      roofs.index(mesh);
    }
  }
  // Five public ground floors replace 1,848 kit parts. The survey still
  // supplies the roofs. Pin the actual inventory, including both teaching
  // wings, so a missing instance cannot pass under a tolerance threshold.
  expect([...restored.bins.values()].flat().filter((item) => item.rooftop)).toHaveLength(8);
  expect(count).toBe(189819 - (529 + 385 + 354 + 297 + 283 + 50));
  expect(replacements).toBe(403);
  scene.traverse((node) => {
    if (node instanceof T.InstancedMesh) roofs.index(node);
  });
  const g = new Game();
  g.roofHeight = roofs.height;
  g.roofSurface = roofs.surfaces.height;
  // Independent world coordinates on the two pitches. Flying above
  // the western stair must encounter the high end, not a flat GLB lid.
  const west = { x: -731.97, z: -157.25 };
  const east = { x: -676.7, z: -133.89 };
  const landing = roofs.surfaces.height(west.x, west.z, true)!;
  expect(landing).toBeGreaterThan(centre.base + 20);
  expect(landing).toBeGreaterThan(roofs.surfaces.height(east.x, east.z)! + 3);
  airborne(g, west.x, west.z, landing + 18);
  g.toggleFlight();
  advance(g, 600);
  expect(g.onRoof).toBe(true);
  expect(g.height).toBeCloseTo(landing, 3);
  g.restore(g.snapshot());
  expect(g.onRoof).toBe(true);
  expect(g.height).toBeCloseTo(landing, 3);
  g.toggleFlight();
  advance(g, 180);
  expect(g.height).toBeGreaterThan(landing + 12);

  const missing: number[] = [];
  for (const [id, , polygon] of map.buildings) {
    if (map.buildingUses[id] === "stadium") continue; // open basketball court
    const box = span(polygon);
    let reached = false;
    for (let k = 0; k < 100; k++) {
      const x = box.x + (((k % 10) - 5) * box.w) / 10;
      const z = box.z + ((Math.floor(k / 10) - 5) * box.d) / 10;
      if (!inside(polygon, x, z)) continue;
      const y = g.roofSurface(x, z);
      if (y === undefined || y < terrainHeight(x, z) + 2) continue;
      airborne(g, x, z, y + 18);
      g.toggleFlight();
      if (!g.approachingRoof) continue;
      advance(g, 36);
      expect(g.falling && !g.biking && g.canopy > 0).toBe(true);
      const saved = g.snapshot();
      expect(isSaveData(saved)).toBe(true);
      g.restore(saved);
      expect(g.approachingRoof).toBe(true);
      advance(g, 1300);
      expect(g.onRoof).toBe(true);
      expect(g.biking || g.boating || g.underground || g.flying).toBe(false);
      expect(g.height).toBeCloseTo(g.roofSurface(g.player.x, g.player.z)!, 4);
      const roof = g.snapshot();
      expect(isSaveData(roof)).toBe(true);
      g.restore(roof);
      expect(g.onRoof).toBe(true);
      expect(g.snapshot()).toEqual(roof);
      const start = g.height;
      g.toggleFlight();
      expect(g.height).toBe(start);
      advance(g, 180);
      expect(g.height).toBeGreaterThan(start + 12);
      expect(g.flying && !g.onRoof).toBe(true);
      reached = true;
      break;
    }
    if (!reached) missing.push(id);
  }
  expect(missing).toEqual([]);

  // Song'en Tower has a mast rising through the centre of its upper terrace.
  const mast = { x: -757, z: -337 };
  const terrace = g.roofSurface(mast.x, mast.z)!;
  expect(terrace).toBeGreaterThan(80);
  expect(g.roofSurface(mast.x, mast.z, true)).toBeUndefined();
  airborne(g, mast.x, mast.z, terrace + 18);
  expect(g.overRoof).toBe(true);
  g.toggleFlight();
  advance(g, 420);
  expect(g.onRoof).toBe(true);
  expect(distance(g.player, mast)).toBeGreaterThan(0.8);
  expect(g.height).toBeCloseTo(terrace, 3);
  g.restore(g.snapshot());
  g.view = -Math.PI / 2;
  advance(g, 120, 1);
  expect(g.onRoof).toBe(true);
  expect(g.player.x).toBeGreaterThan(mast.x + 0.8);
}, 15000);

test("walk on pitched tiles, stop before the edge, and return to the street by map", () => {
  const g = new Game();
  g.roofSurface = (x, z) =>
    Math.abs(x + 800) < 5 && Math.abs(z + 310) < 4 ? 15 - 0.4 * (z + 310) : undefined;
  g.roofHeight = () => 21;
  airborne(g, -800, -310, 40);
  g.toggleBike();
  g.toggleFlight();
  expect(g.biking || g.boating).toBe(false);
  advance(g, 300);
  expect(g.onRoof).toBe(true);
  expect(g.height).toBe(15);
  expect(g.toggleBike()).toContain("屋顶");
  expect(g.canEnter || g.biking).toBe(false);
  const roof = g.snapshot();
  expect(roof.rooftop).toBe(true);
  for (const extra of [
    { driving: true },
    { boating: true },
    { biking: true },
    { onOverpass: true },
    { flightY: 40 },
    { rooftop: 999 },
  ])
    expect(isSaveData({ ...roof, ...extra })).toBe(false);
  advance(g, 120, 1);
  expect(g.height).toBeGreaterThan(16.3);
  expect(g.player.z).toBeGreaterThan(-314);
  const edge = { ...g.player };
  advance(g, 90, 1);
  expect(distance(edge, g.player)).toBe(0);
  expect(g.onRoof).toBe(true);
  g.toggleFlight();
  g.toggleFlight();
  expect(g.onRoof && !g.flying).toBe(true);
  expect(g.teleport({ x: -763.11, z: -518.05 })).toBe(true);
  expect(g.onRoof || g.flying).toBe(false);
  expect(g.snapshot().rooftop).toBeUndefined();
  g.roofSurface = () => undefined;
  g.roofHeight = () => 0;
  g.restore(roof);
  expect(g.onRoof).toBe(false);
  expect(g.height).toBe(terrainHeight(g.player.x, g.player.z));
});

test("an aborted approach releases the roof and a changed model cannot leave a floating pilot", () => {
  const g = new Game();
  g.roofSurface = () => 11;
  airborne(g, -800, -310, 33);
  g.toggleBike();
  g.toggleFlight();
  advance(g, 80);
  const glide = g.snapshot();
  expect(glide.rooftop && glide.resumeWing).toBe(true);
  g.toggleFlight();
  expect(g.biking && g.flying && !g.approachingRoof).toBe(true);
  expect(g.snapshot().rooftop).toBeUndefined();
  g.roofSurface = () => undefined;
  g.restore(glide);
  advance(g, 540);
  expect(g.onRoof || g.biking || g.flying).toBe(false);
  expect(g.height).toBe(terrainHeight(g.player.x, g.player.z));
});
