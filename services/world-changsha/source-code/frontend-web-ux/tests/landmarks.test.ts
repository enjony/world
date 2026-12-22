import { beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { ringOf } from "../src/blocks";
import { crossings, lamps as avenueLamps, paintedRuns, roadbed, signals } from "../src/crossings";
import type { Block } from "../src/district-data";
import {
  coordinate,
  findPlace,
  nearLine,
  places,
  poseOf,
  survey,
  transform,
  type Point,
  type Pose,
} from "../src/geography";
import { houses, islandBlocked, reserveIsland } from "../src/island-plan";
import {
  gatePosts,
  gates,
  lamps,
  marketBlocked,
  registerShop,
  shopFronts,
} from "../src/market-plan";
import { setReserve } from "../src/planting";
import { podium } from "../src/podium";
import {
  beds,
  bend,
  east,
  end,
  entry,
  fieldPiers,
  galleries,
  ground,
  half,
  head,
  hip,
  outer,
  porchPiers,
  riser,
  run,
  side,
  steps,
  terrace,
} from "../src/site";
import { eastWalk, land, mainStreets } from "../src/terrain";
import { addObstacle, aim, Footprints, grade, move, walkable } from "../src/walking";
import { Work } from "../src/workshop";

// Load all survey polygons at once to catch collisions that would otherwise
// appear only after streaming an adjacent block. Use the same registrations
// as town() and loadPark(), including the planted-tree reserve.
beforeAll(async () => {
  const file = new URL("../../../data/survey/buildings.ndjson", import.meta.url);
  const buildings = new Footprints();
  for (const line of (await Bun.file(file).text()).trim().split("\n")) {
    const [, height, , flat] = JSON.parse(line) as Block;
    const ring = ringOf(flat);
    buildings.add(ring);
    registerShop(ring, height);
  }
  addObstacle(buildings.blocked);
  addObstacle(marketBlocked);
  addObstacle(islandBlocked);
  setReserve(reserveIsland);
});

function roundTrip(line: Point[]) {
  const [x, z] = line[0]!;
  const pose: Pose = { x, z, yaw: 0, pitch: 0 };
  expect(walkable(x, z)).toBe(true);
  let meters = 0,
    up = 0,
    down = 0;
  for (const target of [...line.slice(1), ...line.slice(0, -1).reverse()]) {
    pose.yaw = aim(pose, target);
    const length = Math.hypot(pose.x - target[0], pose.z - target[1]);
    const frames = Math.ceil(length / 0.088);
    for (let i = 0; i < frames; i++) {
      const before = grade(pose.x, pose.z);
      move(pose, 1, 0, length / frames);
      const rise = grade(pose.x, pose.z) - before;
      if (Math.abs(rise) > riser + 0.0001)
        throw new Error("Unexpected step at " + JSON.stringify(pose));
      if (rise > 0.1) up++;
      if (rise < -0.1) down++;
    }
    if (Math.hypot(target[0] - pose.x, target[1] - pose.z) > 0.001)
      throw new Error("Blocked toward " + target + " at " + JSON.stringify(pose));
    meters += length;
  }
  expect(Math.hypot(pose.x - x, pose.z - z)).toBeLessThan(0.001);
  return { length: meters / 2, up, down };
}

const start = findPlace("jiangge")!;
test("every map landing has a clear first twelve metres straight ahead", () => {
  for (const place of places) {
    const p = poseOf(place);
    move(p, 1, 0, 12);
    expect(Math.hypot(p.x - place.x, p.z - place.z)).toBeCloseTo(12, 4);
  }
});

test("all six marked crossings stay clear of medians, street furniture and garden beds", () => {
  const paint = mainStreets.flatMap(([line]) => paintedRuns(line));
  for (const line of [survey.xihu, survey.jiefang]) {
    expect(roadbed(line)[0]).toEqual(line[1]);
    expect(nearLine(...line[0]!, roadbed(line), 10)).toBe(false);
  }
  expect(crossings).toHaveLength(6);
  expect(signals).toHaveLength(12);
  for (const { x, z, angle, width } of crossings) {
    // The widest zebra stripe extends 2.31 m either way along the road.
    expect(paint.some((line) => nearLine(x, z, line, 3.1))).toBe(false);
    for (const offset of [-1.5, 0, 1.5]) {
      const line = [-1, 1].map((side) => transform(x, z, angle, offset, side * (width / 2 + 1.6)));
      expect(roundTrip(line).length).toBeCloseTo(width + 3.2, 3);
    }
  }
  for (const { x, z } of [...signals, ...beds]) expect(walkable(x, z)).toBe(false);
  for (const [x, z] of avenueLamps) expect(walkable(x, z)).toBe(false);
  expect(
    roundTrip([
      [37.6, -17],
      [37.6, 17],
    ]).length,
  ).toBeCloseTo(34, 3);
});
const origin: Point = [start.x, start.z];
const lower = (hip + outer) / 2,
  upper = (east + hip) / 2,
  elbow = (bend + end) / 2;
test("both measured market streets remain open through their gates with shops and lamps loaded", () => {
  expect([...shopFronts()].length).toBeGreaterThan(0);
  for (const { x, z } of places) expect(walkable(x, z)).toBe(true);
  expect(roundTrip(survey.taiping).length).toBeGreaterThan(388);
  expect(roundTrip(survey.pozi).length).toBeGreaterThan(272);
  for (const { x, z, angle } of gates) {
    for (const p of gatePosts) expect(walkable(...transform(x, z, angle, p, 0))).toBe(false);
    roundTrip([-2, 0, 2].map((v) => transform(x, z, angle, 0, v)));
  }
  for (const { x, z } of [...lamps, ...houses]) expect(walkable(x, z)).toBe(false);
});

test("follow the primary riverfront trail from Du Fu Pavilion to the full Pozi centreline and return", () => {
  const [, turn] = survey.pozi.at(-1)!;
  const river = eastWalk.filter(([, z]) => z <= 0 && z > turn).reverse();
  const result = roundTrip([
    origin,
    ...river,
    [coordinate(eastWalk, turn), turn],
    ...survey.pozi.slice().reverse(),
  ]);
  expect(result.length).toBeGreaterThan(990);
});

for (const sign of [-1, 1]) {
  test(
    (sign > 0 ? "south" : "north") +
      " entrance switchback, terrace and side stair reach the entire gallery both ways",
    () => {
      const path = galleries[sign > 0 ? 0 : 2]!;
      const route: Point[] = [
        origin,
        [23, 0],
        [lower, 0],
        [lower, sign * elbow],
        [upper, sign * elbow],
        [upper, 0],
        [10, 0],
        [10, sign * (side - 1.31)],
        [head(sign), sign * (side - 1.31)],
        ...path,
      ];
      const result = roundTrip(route);
      // 22 risers up the entrance and 22 down the side. The return reverses both.
      expect(result.up).toBe(steps * 4);
      expect(result.down).toBe(steps * 4);
      expect(grade(...path.at(-1)!)).toBeCloseTo(ground, 4);
      expect(walkable(hip, sign * (entry + run))).toBe(false);
      expect(walkable(outer, sign * elbow)).toBe(false);
    },
  );
}
test("the cross gallery is open while columns and the stone relief remain solid", () => {
  roundTrip(galleries[1]!);
  for (const pt of [...fieldPiers, ...porchPiers]) expect(walkable(...pt)).toBe(false);
  expect(walkable(hip, 0)).toBe(false);
});

test("the rendered treads and landings underfoot agree with the motion controller", () => {
  const batch = new Work();
  land(batch);
  podium(batch);
  const mesh = batch.finish("pavilion stairs and riverbank");
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.62);
  function check(x: number, z: number, expected: number) {
    expect(walkable(x, z)).toBe(true);
    expect(grade(x, z)).toBeCloseTo(expected, 4);
    ray.ray.origin.set(x, expected + 0.32, z);
    const hit = ray.intersectObject(mesh, false)[0];
    if (!hit || Math.abs(hit.point.y - expected) > 0.003)
      throw new Error("Expected " + expected + " at " + [x, z] + ", hit " + hit?.point.y);
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const z = sign * (entry + (i + 0.5) * run);
      check(lower, z, ground + (i + 1) * riser);
      check(upper, z, terrace - i * riser);
    }
    for (let i = 0; i < steps * 2; i++)
      check(head(sign), sign * (side + (i + 0.5) * run), terrace - i * riser);
    for (const x of [lower, hip, upper]) check(x, sign * elbow, half);
    check(upper, sign, terrace);
  }
  for (const [x, z] of eastWalk.filter(([, z]) => z < 0 && z > -638)) check(x, z, ground);
  mesh.geometry.dispose();
  if (!Array.isArray(mesh.material)) mesh.material.dispose();
});
