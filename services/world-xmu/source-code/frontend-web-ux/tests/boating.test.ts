import { lakeLevel, furongLevel } from "../src/pages/home/heightmap";
import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { surface } from "../src/pages/home/terrain";
import { Game } from "../src/pages/home/game";
import {
  map,
  span,
  waterHeight,
  underBridge,
  furong,
  furongIslands,
} from "../src/pages/home/geography";
import { isSaveData } from "../../backend-service/save";

function world() {
  const g = new Game();
  for (const [, outline] of map.water)
    g.obstacles.push({ ...span(outline), height: 0.01, outline });
  return g;
}

function frames(g: Game, n: number, forward = 0, lift = 0) {
  for (let i = 0; i < n; i++) g.tick(1 / 60, 0, forward, true, false, lift);
}

function roundTrip(g: Game) {
  const state = g.snapshot();
  expect(isSaveData(state)).toBe(true);
  const copy = world();
  copy.restore(state);
  expect(copy.snapshot()).toEqual(state);
  expect(copy.height).toBe(g.height);
  return copy;
}

for (const [label, x, z, yaw, level] of [
  ["芙蓉湖", -541, -241, -Math.PI / 2, furongLevel + 0.013],
  ["情人谷", -101, -362, 0, lakeLevel + 0.018],
  ["白城海面", -276, 306, Math.PI, -0.15],
] as const) {
  test(label + " switches between walking and boating in both directions", () => {
    const g = world();
    expect(g.teleport({ x, z }, yaw)).toBe(true);
    expect(g.boating).toBe(false);
    frames(g, 75, 1);
    expect(g.boating).toBe(true);
    expect(g.height).toBeCloseTo(level, 4);
    expect(g.stride).toBe(0);
    expect(g.interact()).toContain("靠岸");
    const copy = roundTrip(g);
    frames(copy, 90, -1);
    expect(copy.boating).toBe(false);
    expect(copy.flying).toBe(false);
    expect(copy.solid(copy.player.x, copy.player.z, 0.34)).toBe(false);
  });
}

test("flight can resume during a drop, restore in midair and launch from water", () => {
  const g = world();
  g.toggleFlight();
  // Climb past the reservoir before crossing the shore.
  frames(g, 96, 0, 1);
  Object.assign(g.player, { x: -32, z: -413 });
  const height = g.height;
  g.toggleFlight();
  frames(g, 12);
  expect(g.flying && g.falling && !g.boating).toBe(true);
  expect(g.height).toBeLessThan(height);
  const copy = roundTrip(g);
  copy.toggleFlight();
  expect(copy.flying && !copy.falling).toBe(true);
  frames(copy, 30);
  expect(copy.height).toBeGreaterThan(g.height);
  frames(g, 60);
  expect(g.falling && g.canopy === 1).toBe(true);
  frames(g, 420);
  expect(g.boating && !g.falling && !g.flying).toBe(true);
  expect(g.height).toBeCloseTo(lakeLevel + 0.018);
  g.toggleFlight();
  expect(g.flying && !g.boating).toBe(true);
  frames(g, 60);
  const airborne = roundTrip(g);
  frames(airborne, 150, 0, -1);
  expect(airborne.boating && !airborne.falling && !airborne.flying).toBe(true);
  expect(airborne.height).toBeCloseTo(lakeLevel + 0.018);
});

test("water travel still respects obstacles, bridge decks, map travel and mode validation", () => {
  const g = world();
  const open = { x: -1230, z: 470 };
  expect(g.teleport(open)).toBe(false);
  g.toggleFlight();
  Object.assign(g.player, open);
  g.toggleFlight();
  // The beach is below the game spawn, so wait for the full descent.
  for (let i = 0; i < 240 && g.flying; i++) frames(g, 1);
  expect(g.boating).toBe(true);
  g.view = 0;
  g.obstacles.push({ x: open.x, z: open.z - 4, w: 12, d: 1, height: 6 });
  frames(g, 90, 1);
  expect(g.player.z).toBeGreaterThan(open.z - 3.5);
  const boat = g.snapshot();
  expect(isSaveData({ ...boat, driving: true })).toBe(false);
  expect(isSaveData({ ...boat, flightY: 30 })).toBe(false);
  expect(isSaveData({ ...boat, fallSpeed: 14 })).toBe(false);
  expect(g.teleport(open)).toBe(false);
  expect(g.snapshot()).toEqual(boat);
  expect(g.teleport({ x: -276, z: 256 })).toBe(true);
  expect(g.boating).toBe(false);
  g.toggleFlight();
  const bridge = { x: -800, z: 275 };
  expect(underBridge(bridge.x, bridge.z)).toBe(true);
  expect(waterHeight(bridge.x, bridge.z)).toBe(-0.15);
  Object.assign(g.player, bridge);
  frames(g, 60, 0, -1);
  expect(g.flying && !g.falling && !g.boating).toBe(true);
  expect(g.height).toBeGreaterThan(8);
  g.reset();
  expect(g.flying || g.boating || g.falling).toBe(false);
});

test("cars and ornamental ponds retain the original ground collisions", () => {
  const g = world();
  g.interact();
  expect(g.driving).toBe(true);
  Object.assign(g.car, { x: -276, z: 297, yaw: Math.PI });
  frames(g, 240, 1);
  expect(g.car.z).toBeLessThan(308);
  expect(g.driving && !g.boating).toBe(true);
  g.reset();
  expect(g.teleport({ x: -838, z: -33 }, 0)).toBe(true);
  frames(g, 120, 1);
  expect(g.player.z).toBeGreaterThan(-46);
  expect(g.boating).toBe(false);
});

const island = { x: -655.5, z: -232 };
const eastWater = { x: -652, z: -232 };

test("Furong water triangles and shoreline clearance exclude the surveyed island", () => {
  const g = world();
  expect(furongIslands).toHaveLength(1);
  expect(furongIslands[0]).toHaveLength(5);
  const lake = new Mesh(surface(furong, furongIslands));
  const hitsWater = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 4, z), new Vector3(0, -1, 0)).intersectObject(lake).length > 0;
  for (const [x, z, dry] of [
    [island.x, island.z, true],
    [-656, -233, true],
    [-654, -232, true],
    [-658, -232, false],
    [eastWater.x, eastWater.z, false],
  ] as const) {
    expect(hitsWater(x, z)).toBe(!dry);
    expect(waterHeight(x, z)).toBe(dry ? undefined : furongLevel + 0.013);
    expect(g.solid(x, z, 0)).toBe(!dry);
  }
  expect(g.solid(-654, -232, 0.34)).toBe(true);
  expect(g.solid(island.x, island.z, 0.34)).toBe(false);
});

test("Furong island supports walking, reboarding and loaded saves", () => {
  const g = world();
  expect(g.teleport(island, Math.PI / 2)).toBe(true);
  expect(g.player).toMatchObject(island);
  expect(g.landmarkDistance(1)).toBeCloseTo(1.6);
  expect(g.visited.has(1)).toBe(true);
  const walk = roundTrip(g);
  walk.restore({ ...g.snapshot(), boating: true, firstPerson: true });
  expect(walk.player).toMatchObject(island);
  expect(walk.boating || walk.firstPerson).toBe(false);
  frames(walk, 24, 1);
  expect(walk.boating).toBe(true);
  expect(walk.height).toBeCloseTo(furongLevel + 0.013);
  const boat = roundTrip(walk);
  frames(boat, 23, -1);
  expect(boat.boating).toBe(false);
  expect(boat.solid(boat.player.x, boat.player.z, 0.34)).toBe(false);
  roundTrip(boat);
});

test("island flights touch down on land while adjacent drops end in a boat", () => {
  const g = world();
  g.toggleFlight();
  frames(g, 60);
  Object.assign(g.player, island);
  expect(g.toggleFlight()).toBe("正在滑翔降落");
  expect(g.falling && g.flying).toBe(true);
  frames(g, 300);
  expect(g.player).toMatchObject(island);
  expect(g.flying || g.falling || g.boating).toBe(false);
  g.toggleFlight();
  frames(g, 30);
  const air = roundTrip(g);
  Object.assign(air.player, eastWater);
  expect(air.toggleFlight()).toBe("正在落向水面");
  frames(air, 240);
  expect(air.boating).toBe(true);
  expect(air.player).toMatchObject(eastWater);
});

test("sea-level takeoff and a last-moment go-around stay continuous and saveable", () => {
  const g = world();
  g.restore({ ...g.snapshot(), player: { x: -1300, z: 627, yaw: 0 }, boating: true });
  expect(g.height).toBe(-0.15);
  g.toggleFlight();
  expect(g.height).toBe(-0.15);
  const air = roundTrip(g);
  expect(isSaveData({ ...air.snapshot(), flightY: -0.16 })).toBe(false);
  expect(isSaveData({ ...air.snapshot(), launchTarget: undefined })).toBe(false);
  frames(air, 120);
  air.toggleFlight();
  for (let i = 0; i < 300 && air.height > -0.06; i++) frames(air, 1);
  expect(air.height).toBeLessThan(0);
  expect(air.falling).toBe(true);
  const before = air.height;
  air.toggleFlight();
  expect(air.height).toBe(before);
  const resumed = roundTrip(air);
  expect(resumed.canopy).toBe(0);
  frames(resumed, 1);
  expect(resumed.height).toBeGreaterThan(before);
  expect(resumed.height - before).toBeLessThan(0.02);
  frames(resumed, 90);
  expect(resumed.flying && !resumed.falling).toBe(true);
});
