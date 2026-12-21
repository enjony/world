import { expect, test } from "bun:test";
import { InstancedMesh, Matrix4, Scene } from "three";
import { pedestrians } from "../src/pages/home/actors";
import { baichengCoast } from "../src/pages/home/baicheng-coast";
import { seaLevel } from "../src/pages/home/beach-profile";
import { mapFile, mapFiles } from "../maps";
import { Game } from "../src/pages/home/game";
import {
  changedBeach,
  edgeDistance,
  inside,
  map,
  spawn,
  waterHeight,
} from "../src/pages/home/geography";
import siming from "../src/pages/home/siming.json" with { type: "json" };
import { isSaveData } from "../../backend-service/save";

test("Baicheng shares a single seaward edge and keeps both joins and the backshore", () => {
  const first = map.land.indexOf(baichengCoast[0]!);
  const end = first + baichengCoast.length;
  expect(first).toBeGreaterThan(0);
  expect(map.land.slice(first, end)).toEqual(baichengCoast);
  expect(siming.land.slice(0, first + 1)).toEqual(map.land.slice(0, first + 1));
  const tail = map.land.slice(end - 1);
  expect(siming.land.slice(-tail.length)).toEqual(tail);
  expect(siming.sand[0]).toEqual(map.sand[0]);
  const beach = map.sand[1]!;
  const west = beach.indexOf(baichengCoast[1]!) - 1;
  expect(siming.sand[1]!.slice(0, west + 1)).toEqual(beach.slice(0, west + 1));
  expect([...beach.slice(west), beach[0]]).toEqual(baichengCoast);
});

test("the downloadable adaptation shares the shore and credits its imagery", () => {
  const source = JSON.parse(mapFile(mapFiles[0]!));
  const game = JSON.parse(mapFile(mapFiles[1]!));
  expect(source.coastlineAttribution).toBeUndefined();
  expect(game.coastlineAttribution).toContain("Copernicus Sentinel");
  expect(game.license).toContain("OpenStreetMap");
  expect(game.land).toEqual(map.land);
  expect(game.sand).toEqual(map.sand);
});

// Each pair is the landward limit and observed median along one cross-shore
// section. These independent observations are deliberately not mesh vertices.
test("observed cross-shore widths match the map, walking and swimming boundaries", () => {
  const beach = map.sand[1]!;
  const game = new Game();
  for (const [a, b, u, v] of [
    [-391.1, 192, -399.8, 288.9],
    [-259.1, 228.1, -276.8, 294.7],
    [-236.5, 230.2, -258.2, 305.8],
    [-172.8, 261.3, -194.5, 317.3],
    [-98.7, 297.5, -129.5, 345],
    [-17.9, 331.4, -72, 396.7],
    [-3.6, 403.2, -29.4, 424.9],
    [35.2, 479.9, -16.4, 510.7],
    [70.0, 530.9, 28.4, 562.9],
  ] as const) {
    const width = Math.hypot(u - a, v - b);
    const point = (offset: number) =>
      [a + ((u - a) * offset) / width, b + ((v - b) * offset) / width] as const;
    expect(inside(beach, ...point(-1))).toBe(false);
    for (let distance = 1; distance < width - 3; distance++) {
      const [x, z] = point(distance);
      expect(inside(beach, x, z)).toBe(true);
      expect(waterHeight(x, z)).toBeUndefined();
      expect(game.solid(x, z, 0)).toBe(false);
    }
    const [x, z] = point(width + 3);
    expect(inside(beach, x, z)).toBe(false);
    expect(waterHeight(x, z)).toBe(seaLevel);
    expect(game.solid(x, z, 0)).toBe(true);
  }
});

test("beach walkers stay on dry sand through a full return trip", () => {
  const scene = new Scene();
  const update = pedestrians(scene);
  const crowd = scene.children.find((child) => child instanceof InstancedMesh)!;
  const pose = new Matrix4();
  const beach = map.sand[1]!;
  let clearance = Infinity;
  // The slowest walker takes 246 / 1.12 seconds for a round trip.
  for (let t = 0; t < 220; t++) {
    update(t, false);
    // Each body has eight instances, starting with the torso. The first
    // 24 people walk on the campus paths before the 126 beach visitors.
    for (let i = 24; i < 150; i++) {
      crowd.getMatrixAt(i * 8, pose);
      const x = pose.elements[12],
        z = pose.elements[14];
      if (!inside(beach, x, z) || waterHeight(x, z) !== undefined)
        throw Error(`Beach walker ${i} left the sand at ${t}s near ${x},${z}`);
      clearance = Math.min(clearance, edgeDistance(beach, x, z));
    }
  }
  expect(clearance).toBeGreaterThan(3);
});

const legacy = { ...new Game().snapshot(), visited: [0, 5], outfit: 2, daylight: 1 };
test("previous beach saves keep their position and change travel mode only where needed", () => {
  for (const [x, z, boating] of [
    [-200, 325, false],
    [-490, 283, true],
  ] as const) {
    const player = { x, z, yaw: 0.8 };
    const game = new Game();
    expect(changedBeach(x, z)).toBe(true);
    const saved = { ...legacy, player, boating, biking: !boating, firstPerson: true };
    expect(isSaveData(saved)).toBe(true);
    game.restore(saved);
    expect(game.player).toEqual(player);
    expect(game.boating).toBe(!boating);
    expect(game.biking || game.firstPerson).toBe(false);
    expect(game.snapshot()).toMatchObject({ visited: legacy.visited, outfit: 2, daylight: 1 });
    expect(isSaveData(game.snapshot())).toBe(true);
    const resumed = new Game();
    resumed.restore(game.snapshot());
    expect(resumed.snapshot()).toEqual(game.snapshot());
  }
});

test("current boats and flights over the changed beach retain their view and travel mode", () => {
  const player = { x: -200, z: 325, yaw: -1.4 };
  for (const mode of [{ boating: true }, { flightY: 34, biking: true }]) {
    const saved = { ...legacy, player, ...mode, firstPerson: true };
    const game = new Game();
    expect(isSaveData(saved)).toBe(true);
    game.restore(saved);
    expect(game.player).toEqual(player);
    expect(game.snapshot()).toMatchObject({ ...mode, firstPerson: true, visited: legacy.visited });
    expect(isSaveData(game.snapshot())).toBe(true);
  }
});

test("relocating a parked car keeps the nearby pedestrian and their progress", () => {
  const car = { x: -200, z: 325, yaw: Math.PI };
  const player = { x: -199, z: 315, yaw: 0.85 };
  const game = new Game();
  game.restore({ ...legacy, car, player });
  expect(game.player).toEqual(player);
  expect(game.snapshot()).toMatchObject({ driving: false, visited: legacy.visited, outfit: 2 });
  expect(Math.hypot(game.car.x - player.x, game.car.z - player.z)).toBeGreaterThanOrEqual(3);
  expect(Math.hypot(game.car.x - car.x, game.car.z - car.z)).toBeLessThan(20);
  expect(game.solid(game.car.x, game.car.z, 1.05)).toBe(false);
  const resumed = new Game();
  resumed.restore(game.snapshot());
  expect(resumed.snapshot()).toEqual(game.snapshot());
});

test("cars stranded by the changed waterline relocate to nearby clear sand", () => {
  for (const driving of [false, true])
    for (const z of [315.4, 325]) {
      const car = { x: -200, z, yaw: Math.PI };
      const game = new Game();
      game.restore({ ...legacy, car, driving });
      expect(game.driving).toBe(driving);
      expect(game.car.yaw).toBe(car.yaw);
      expect(Math.hypot(game.car.x - car.x, game.car.z - car.z)).toBeLessThan(20);
      expect(game.car.z).toBeLessThan(car.z);
      for (const d of [-1.18, 0, 1.18])
        expect(game.solid(game.car.x, game.car.z + d, 1.05)).toBe(false);
      expect(game.snapshot().visited).toEqual(legacy.visited);
    }
});

test("unchanged sea, inland, and obstructed positions still fail normal save validation", () => {
  for (const [x, z, boating] of [
    [-200, 351, false],
    [-490, 262, true],
    [-1230, 470, false],
  ] as const) {
    const game = new Game();
    expect(changedBeach(x, z)).toBe(false);
    game.restore({ ...legacy, player: { x, z, yaw: 0 }, boating });
    expect(game.player).toEqual(spawn.player);
  }
  for (const z of [325, 330.8, 355]) {
    const game = new Game();
    if (z === 325) game.obstacles.push({ x: -200, z, w: 3, d: 3, height: 4 });
    game.restore({ ...legacy, car: { x: -200, z, yaw: Math.PI }, driving: true });
    expect(game.car).toEqual(spawn.car);
    expect(game.driving).toBe(false);
  }
});
