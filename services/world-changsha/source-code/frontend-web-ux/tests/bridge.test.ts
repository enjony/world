import { expect, test } from "bun:test";
import {
  archStations,
  bridgeBlocked,
  bridgeCenter,
  bridgePanels,
  bridgePiers,
  bridgeRoutes,
  bridgeSurface,
} from "../src/bridge-plan";
import { islandLevel, places, survey, type Point } from "../src/geography";

function traverse(points: Point[]) {
  let previous = bridgeSurface(...points[0]!);
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]!,
      [u, v] = points[i]!;
    const d = Math.hypot(u - x, v - z);
    const steps = Math.ceil(d / 0.085);
    length += d;
    for (let k = 1; k <= steps; k++) {
      const a = x + ((u - x) * k) / steps,
        b = z + ((v - z) * k) / steps;
      const h = bridgeSurface(a, b);
      if (
        h === undefined ||
        previous === undefined ||
        !Number.isFinite(h) ||
        Math.abs(previous - h) > 0.011
      )
        throw new Error("Disconnected grade at " + [a, b] + " from " + previous + " to " + h);
      previous = h;
    }
  }
  return length;
}

test("both surveyed carriageways and the measured ramp lines remain continuously supported", () => {
  for (const line of [survey.southLanes, survey.northLanes])
    expect(traverse(line)).toBeGreaterThan(1300);
  expect(traverse(survey.eastRamp)).toBeCloseTo(416.343, 2);
  expect(traverse(survey.islandRamp)).toBeCloseTo(384.865, 2);
  expect(archStations.length - 1).toBe(21);
  expect(archStations.at(-1)! - archStations[0]!).toBe(1250);
  const landing = places.find((s) => s.id === "bridge")!;
  const sidewalk = landing.z - bridgeCenter(landing.x);
  expect(sidewalk).toBeGreaterThan(7.5);
  expect(sidewalk).toBeLessThan(9);
  expect(bridgeSurface(landing.x, landing.z)).toBeGreaterThan(12);
});

test("walk from the east ramp to the island and reverse, or continue to either shore", () => {
  const [main, east, island] = bridgeRoutes;
  const eastJoin = east!.line[0]![0],
    islandJoin = island!.line.at(-1)![0];
  const path: Point[] = [
    ...east!.line.slice().reverse(),
    [eastJoin, bridgeCenter(eastJoin)],
    ...main!.line.filter(([x]) => x < eastJoin && x > islandJoin).reverse(),
    [islandJoin, bridgeCenter(islandJoin)],
    ...island!.line.slice().reverse(),
  ];
  expect(bridgeSurface(...path[0]!)).toBeCloseTo(0.02, 4);
  expect(bridgeSurface(...path.at(-1)!)).toBeCloseTo(islandLevel, 4);
  expect(traverse(path)).toBeGreaterThan(1310);
  expect(traverse(path.slice().reverse())).toBeCloseTo(traverse(path), 4);
  expect(traverse(main!.line)).toBeGreaterThan(1480);
  expect(bridgeSurface(...main!.line[0]!)).toBeCloseTo(0, 4);
  expect(bridgeSurface(...survey.wuyi[0]!)).toBeCloseTo(0.02, 4);
});

test("unfolded deck triangles, solid piers and continuous outside rails with open junctions", () => {
  const area = ([x, z]: Point, [a, b]: Point, [c, d]: Point) =>
    (a - x) * (d - z) - (b - z) * (c - x);
  for (const { start: a, end: b, rightRail, leftRail } of bridgePanels) {
    expect(area(a.left, a.right, b.right)).toBeLessThan(0);
    expect(area(a.left, b.right, b.left)).toBeLessThan(0);
    for (const side of ["left", "right"] as const) {
      const x = (a[side][0] + b[side][0]) / 2,
        z = (a[side][1] + b[side][1]) / 2;
      const guarded = side === "left" ? leftRail : rightRail;
      expect(bridgeSurface(x, z) === undefined).toBe(guarded);
      if (guarded) expect(bridgeBlocked(x, z)).toBe(true);
    }
  }
  for (const { x, z } of bridgePiers) {
    expect(bridgeBlocked(x, z)).toBe(true);
    expect(bridgeSurface(x, z)).toBeDefined();
  }
  for (const pt of [
    [-358, -1220],
    [-680, -810],
    [NaN, -1188],
    [0, Infinity],
  ] as Point[]) {
    expect(bridgeSurface(...pt)).toBeUndefined();
    expect(bridgeBlocked(...pt)).toBe(false);
  }
});
