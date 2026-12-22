import { expect, test } from "bun:test";
import { ringOf } from "../src/blocks";
import { bridgeCenter, bridgeRoutes, bridgeSurface, rampJoints } from "../src/bridge-plan";
import { findPlace, poseOf, survey, type Point, type Pose } from "../src/geography";
import { Footprints, aim, grade, move, walkable } from "../src/walking";

// Check the complete set of survey buildings as well as the actual motion
// controller. Keep the footprint index private so other tests can stream
// their own district without inheriting a global blocker.
const buildings = new Footprints();
const source = new URL("../../../data/survey/buildings.ndjson", import.meta.url);
for (const row of (await Bun.file(source).text()).trim().split("\n"))
  buildings.add(ringOf(JSON.parse(row)[3]));

function beyond([x, z]: Point, [u, v]: Point): Point {
  const k = 8 / Math.hypot(x - u, z - v);
  return [x + k * (x - u), z + k * (z - v)];
}
function roundTrip(route: Point[]) {
  const [x, z] = route[0]!,
    p: Pose = { x, z, pitch: 0, yaw: 0 };
  expect(walkable(x, z)).toBe(true);
  let meters = 0;
  for (const target of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
    p.yaw = aim(p, target);
    const d = Math.hypot(target[0] - p.x, target[1] - p.z);
    const frames = Math.ceil(d / 0.097);
    for (let i = 0; i < frames; i++) {
      const level = grade(p.x, p.z);
      move(p, 1, 0, d / frames);
      if (Math.abs(level - grade(p.x, p.z)) > 0.1 || buildings.blocked(p.x, p.z))
        throw new Error("Step or building at " + JSON.stringify(p));
    }
    if (Math.hypot(target[0] - p.x, target[1] - p.z) > 0.001)
      throw new Error("Blocked toward " + target + " at " + JSON.stringify(p));
    meters += d;
  }
  expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.001);
  return meters / 2;
}
const main = bridgeRoutes[0]!.line;
test("holding forward from the bridge pin follows the paved footway to the island ramp", () => {
  const p = poseOf(findPlace("bridge")!);
  const mouth = rampJoints[0]!;
  const x = (mouth.left[0] + mouth.right[0]) / 2;
  const distance = (x - p.x) / Math.sin(p.yaw);
  expect(distance).toBeGreaterThan(300);
  for (let step = 0; step < Math.ceil(distance); step++) {
    move(p, 1, 0, Math.min(1, distance - step));
    const lateral = p.z - bridgeCenter(p.x);
    if (lateral < 7.25 || lateral > 9.52 || p.under)
      throw new Error("Left the footway at " + JSON.stringify(p));
  }
  expect(p.x).toBeCloseTo(x, 4);
  // Turn into the actual opening and set foot on the first sloped panel.
  const exit = survey.islandRamp
    .slice()
    .reverse()
    .find(([u, v]) => v - bridgeCenter(u) > 14)!;
  p.yaw = aim(p, exit);
  move(p, 1, 0, 4);
  expect(p.z - bridgeCenter(p.x)).toBeGreaterThan(10);
  expect(grade(p.x, p.z)).toBeLessThan(mouth.y);
  expect(grade(p.x, p.z)).toBeGreaterThan(mouth.y - 0.5);
});

test("Taiping to Wuyi, onto the bridge and eight metres beyond the western landing", () => {
  const taiping = findPlace("taiping")!;
  const land = beyond(main[0]!, main[1]!);
  expect(bridgeSurface(...land)).toBeUndefined();
  expect(grade(...land)).toBe(0);
  const path: Point[] = [[taiping.x, taiping.z], survey.wuyi[1]!, ...main.slice().reverse(), land];
  expect(roundTrip(path)).toBeGreaterThan(1530);
});

test("step onto the east ramp at street level and leave the island ramp on foot in both directions", () => {
  const { eastRamp: east, islandRamp: island } = survey;
  const approach = beyond(east.at(-1)!, east.at(-2)!);
  const exit = beyond(island[0]!, island[1]!);
  const a = east[0]![0],
    b = island.at(-1)![0];
  expect(bridgeSurface(...approach)).toBeUndefined();
  expect(bridgeSurface(...exit)).toBeUndefined();
  const path: Point[] = [
    approach,
    ...east.slice().reverse(),
    [a, bridgeCenter(a)],
    ...main.filter(([x]) => x < a && x > b).reverse(),
    [b, bridgeCenter(b)],
    ...island.slice().reverse(),
    exit,
  ];
  expect(roundTrip(path)).toBeGreaterThan(1330);
});

test("both rails stop a long movement input before leaving the raised deck", () => {
  const start = findPlace("bridge")!;
  for (const side of [-1, 1]) {
    const p = poseOf(start);
    const center = bridgeCenter(p.x);
    p.z = center;
    p.yaw = 0;
    move(p, side, 0, 26);
    expect(side * (center - p.z)).toBeGreaterThan(9);
    expect(side * (center - p.z)).toBeLessThan(9.6);
    expect(grade(p.x, p.z)).toBeGreaterThan(12);
  }
});
