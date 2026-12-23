import { expect, test } from "bun:test";
import { hallExit } from "../src/hall-plan";
import { Guide } from "../src/guide";
import { advanceRoute, canFollow, footpath, lengthOf } from "../src/footpath";
import { navigation } from "../src/navigation";
import { findPlace } from "../src/places";
import { Explorer, hallTurn } from "../src/player";
import { plantingMask, plantSchedule } from "../src/planting";
import { distance, foyer, insideHall } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const { obstacles } = plantSchedule(plan);
const nav = navigation(obstacles);
const gate = findPlace("gate")!,
  bridge = findPlace("bridge")!,
  island = findPlace("island")!;

test("planting plan has complete rows and deterministic trunk collisions", () => {
  expect(plantingMask(plan)).toHaveLength(1216 * 768);
  expect(() => plantingMask(plan.slice(0, -2))).toThrow(/Invalid planting plan/);
  expect(obstacles.length).toBeGreaterThan(2500);
  expect(plantSchedule(plan).obstacles).toEqual(obstacles);
});

test("the guide goes around the lake and cannot shortcut across water", async () => {
  const from = bridge.spawn,
    to = island.spawn;
  expect(canFollow(nav, from, to, 0.34)).toBe(false);
  const line = await footpath(nav, from, to);
  expect(line).toBeDefined();
  expect(lengthOf(line!)).toBeGreaterThan(distance(from, to));
  for (let i = 1; i < line!.length; i++)
    expect(canFollow(nav, line![i - 1]!, line![i]!, 0.34)).toBe(true);
  expect(advanceRoute(nav, from, line!, false)?.next).not.toEqual(to);
});

test("a walking route from the foyer uses the doorway and passes the portico columns", async () => {
  for (const x of [-19.39, -12, -5.32, -1, 0, 3.6, 5.31, 12, 19.39]) {
    const line = await footpath(nav, { x, z: -7.51 }, findPlace("A3")!.spawn);
    expect(line).toBeDefined();
    for (let i = 1; i < line!.length; i++)
      expect(canFollow(nav, line![i - 1]!, line![i]!, 0.34)).toBe(true);
  }
});

test("facing the exit in A3 gives a clear path, even by the glass or behind a column", () => {
  let count = 0;
  for (let i = -97; i <= 97; i++)
    for (let j = -48; j < -15; j++) {
      const start = { x: i / 5, z: j / 5 };
      if (!insideHall(start) || !nav.walk(start.x, start.z)) continue;
      let from = start;
      for (let turn = 0; turn < 4 && insideHall(from); turn++) {
        const to = hallTurn(from);
        expect(canFollow(nav, from, to, 0.34)).toBe(true);
        from = to;
      }
      expect(from.z).toBeGreaterThan(3.5);
      count++;
    }
  expect(count).toBeGreaterThan(4000);
});

test("the indoor compass measures every turn to the sill and aims through the opening", () => {
  for (const sign of [-1, 1]) {
    for (const [x, z] of [
      [19.4, -7.84],
      [16.19, -3.78],
      [14.9, -3.68],
      [10, -5.4],
      [6.04, -8.84],
      [2.28, -7.9],
      [0.91, -4.33],
      [0, -7.82],
    ] as const) {
      const start = { x: x * sign, z };
      expect(nav.walk(start.x, start.z)).toBe(true);
      const path = hallExit(start)!;
      expect(path.next).toEqual(hallTurn(start));
      expect(path.remaining).toBeCloseTo(lengthOf(path.points), 6);
      const end = path.points.at(-1)!;
      expect(end.z).toBe(foyer.door);
      expect(Math.abs(end.x)).toBeLessThan(foyer.halfDoor - 0.34);
      for (let i = 1; i < path.points.length; i++)
        expect(canFollow(nav, path.points[i - 1]!, path.points[i]!, 0.34)).toBe(true);
    }
  }
  expect(hallExit(gate.spawn)).toBeUndefined();
  expect(hallExit({ x: 0, z: foyer.door })).toBeUndefined();
});

test("a valid start beside a gate bollard retains room for the first turn", async () => {
  for (const bike of [false, true]) {
    const line = await footpath(nav, gate.spawn, findPlace("D6")!.spawn, undefined, bike);
    expect(line).toBeDefined();
    expect(advanceRoute(nav, gate.spawn, line!, bike)).toBeDefined();
  }
  const stop = new AbortController();
  stop.abort();
  expect(await footpath(nav, gate.spawn, bridge.spawn, stop.signal)).toBeUndefined();
});

test("replacing or cancelling a pending destination never restores stale directions", async () => {
  const player = new Explorer(nav, true);
  const messages: string[] = [];
  const guide = new Guide(
    player,
    () => {},
    (s) => messages.push(s),
  );
  const first = guide.request(bridge);
  const last = guide.request(island);
  await Promise.all([first, last]);
  expect(guide.target).toBe(island);
  expect(guide.path?.points.at(-1)).toEqual({ x: island.spawn.x, z: island.spawn.z });
  const pending = guide.request(bridge);
  guide.stop();
  await pending;
  expect(guide.target).toBeUndefined();
  expect(guide.path).toBeUndefined();
  expect(guide.searching).toBe(false);
  expect(messages).toEqual([]);
});

test("arrival is announced once and takeoff exits walking mode", async () => {
  const player = new Explorer(nav, true);
  const messages: string[] = [];
  const guide = new Guide(
    player,
    () => {},
    (s) => messages.push(s),
  );
  await guide.request(gate);
  expect(guide.update()).toBe(gate);
  expect(guide.update()).toBeUndefined();
  expect(messages).toEqual(["已到达 · " + gate.name]);
  await guide.request(island);
  player.flight();
  expect(player.ride).toBe("fly");
  guide.update();
  expect(guide.target).toBeUndefined();
  expect(guide.path).toBeUndefined();
});
