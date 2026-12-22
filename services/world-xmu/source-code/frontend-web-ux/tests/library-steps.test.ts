import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { libraryForecourt } from "../src/pages/home/library-forecourt";
import { library, libraryId, libraryProfile, libraryWalls } from "../src/pages/home/library-steps";
import { terrainHeight } from "../src/pages/home/relief";
import { walls } from "../src/pages/home/terrain";

function entrance() {
  const game = new Game();
  const [, height, outline] = map.buildings.find(([id]) => id === libraryId)!;
  walls(game, libraryWalls(outline), height);
  const campus = new Campus(new T.Scene(), game);
  libraryForecourt(campus);
  return campus;
}

test("the approach, both flights and the landing support the player at the drawn height", async () => {
  const { scene, game, bins } = entrance();
  // Use the real transforms without creating browser-only foliage textures.
  const material = new T.MeshBasicMaterial();
  for (const [geometry, items] of bins) {
    const batch = new T.InstancedMesh(geometry, material, items.length);
    items.forEach(({ matrix }, i) => batch.setMatrixAt(i, matrix));
    scene.add(batch);
  }
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: buildings } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(buildings);
  // Isolate the existing GLB and live instances near the treads once. Raycasting
  // the full set of campus buildings at every foot sample would dominate the test.
  const pieces: T.Mesh[] = [];
  const matrix = new T.Matrix4();
  const box = new T.Box3();
  const flight = new T.Box3(new T.Vector3(-837, 10, -448.4), new T.Vector3(-831, 16, -433));
  for (const root of [buildings, scene]) {
    root.traverse((part) => {
      if (!(part instanceof T.InstancedMesh)) {
        if (part instanceof T.Mesh) pieces.push(part);
        return;
      }
      part.geometry.computeBoundingBox();
      for (let i = 0; i < part.count; i++) {
        part.getMatrixAt(i, matrix);
        if (!box.copy(part.geometry.boundingBox!).applyMatrix4(matrix).intersectsBox(flight))
          continue;
        const piece = new T.Mesh(part.geometry, part.material);
        piece.matrixWorld.copy(matrix);
        pieces.push(piece);
      }
    });
  }
  scene.updateMatrixWorld();
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const { steps: librarySteps } = libraryProfile();
  expect(librarySteps).toHaveLength(25);
  for (const x of [-836.21, -834, -831.79]) {
    const check = (v: number, tolerance: number) => {
      const z = library.z + v;
      Object.assign(game.player, { x, z });
      expect(game.solid(x, z, 0.34)).toBe(false);
      ray.ray.origin.set(x, 16.4, z);
      const hit = ray.intersectObjects(pieces, false)[0];
      expect(hit).toBeDefined();
      expect(Math.abs(hit!.point.y - game.height)).toBeLessThan(tolerance);
    };
    check(13.04, 0.04);
    let last = game.height;
    for (const step of librarySteps) {
      check(step.front - 0.055, 0.006);
      expect(game.height - last).toBeGreaterThan(0);
      expect(game.height - last).toBeLessThan(0.21);
      last = game.height;
      check(step.front - step.run + 0.055, 0.006);
    }
    check(2.6, 0.006);
    check(-0.3, 0.006);
  }
});

test("pedestrians reach the recessed doors, stay out of the wings and can return to the road", () => {
  const { game } = entrance();
  for (const x of [-837, -834, -831]) {
    expect(game.teleport({ x, z: -430 }, 0)).toBe(true);
    // Walking slows on the rise. Keep walking against the door briefly
    // to check that the new opening cannot be used to enter the building.
    for (let i = 0; i < 390; i++) game.tick(1 / 60, 0, 1, false, false);
    expect(game.player.x).toBeCloseTo(x, 3);
    expect(game.player.z).toBeLessThan(-448.2);
    expect(game.player.z).toBeGreaterThanOrEqual(-448.35);
    expect(game.height).toBeCloseTo(library.base + 2, 3);
    const resumed = entrance().game;
    resumed.restore(game.snapshot());
    expect(resumed.height).toBeCloseTo(game.height, 3);
    for (let i = 0; i < 300; i++) game.tick(1 / 60, 0, -1, false, false);
    expect(game.player.z).toBeGreaterThan(-431);
    expect(game.height).toBeCloseTo(terrainHeight(x, game.player.z), 4);
  }
  for (const side of [-1, 1]) {
    expect(game.solid(-834 + 4.21 * side, -447, 0.34)).toBe(true);
    expect(game.solid(-834 + 13 * side, -437, 0.34)).toBe(true);
  }
  game.driving = true;
  expect(game.solid(-834, -435, 1.05)).toBe(true);
  expect(game.solid(-834, -430, 1.05)).toBe(false);
});

test("old saves on the new planters and steps keep their nearby position and discoveries", () => {
  for (const parked of [false, true]) {
    const { game } = entrance();
    const saved = game.snapshot();
    saved.visited = [1, 3];
    saved.player = { x: -834, z: -427, yaw: 0 };
    const old = parked ? saved.car : saved.player;
    Object.assign(old, { x: parked ? -834 : -821, z: -437, yaw: 0 });
    game.driving = parked;
    expect(game.solid(old.x, old.z, parked ? 1.05 : 0.34)).toBe(true);
    game.restore(saved);
    expect([...game.visited]).toEqual([1, 3]);
    const current = parked ? game.car : game.player;
    expect(Math.hypot(current.x - old.x, current.z - old.z)).toBeLessThan(10);
    if (parked) expect(game.player).toEqual(saved.player);
    game.driving = parked;
    expect(game.solid(current.x, current.z, parked ? 1.05 : 0.34)).toBe(false);
  }
});
