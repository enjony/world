import { test, expect } from "bun:test";
import { clearance, bridgeCenter, bridgeSurface, bridgePiers } from "../src/bridge-plan";
import { setReserve, trees } from "../src/planting";
import { eastWalk, greenway } from "../src/waterfront";
import { routes, reserveIsland, islandBlocked } from "../src/island-plan";
import { walkable, move, grade, aim } from "../src/walking";
import { valid, resume } from "../src/persistence";
import {
  bank,
  coordinate,
  nearLine,
  worldBounds,
  type Point,
  type Pose,
  islandLevel,
} from "../src/geography";

// Preserve the ends inside the walkable rectangle, even when the last
// survey segment continues past the world limit. Allow 1 cm for stepping.
function accessible(line: Point[]): Point[] {
  const north = Math.max(line[0]![1], worldBounds.minZ + 0.01);
  const south = Math.min(line.at(-1)![1], worldBounds.maxZ - 0.01);
  return [
    [coordinate(line, north), north],
    ...line.filter(([, z]) => z > north && z < south),
    [coordinate(line, south), south],
  ];
}

test("both greenways and the west-side park road stay on the ground under the arches and curved ramp", () => {
  setReserve(reserveIsland);
  for (const path of [
    accessible(greenway),
    accessible(eastWalk),
    routes.find(([key]) => key === 184970413)![2],
  ]) {
    const [x, z] = path[0]!,
      start: Pose = { x, z, yaw: 0, pitch: 0 };
    const p = { ...start };
    const h = x < -450 ? islandLevel : 0.02;
    let under = 0;
    for (const pt of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
      p.yaw = aim(p, pt);
      const len = Math.hypot(pt[0] - p.x, pt[1] - p.z),
        n = Math.ceil(len / 0.082);
      for (let i = 0; i < n; i++) {
        move(p, 1, 0, len / n);
        if (Math.abs(grade(p.x, p.z, p.under) - h) > 0.001 || islandBlocked(p.x, p.z))
          throw Error("Wrong floor " + JSON.stringify(p));
        if (p.under) {
          under++;
          if (clearance(p.x, p.z)! < h + 2) throw Error("Insufficient headroom");
        }
      }
      expect(Math.hypot(p.x - pt[0], p.z - pt[1])).toBeLessThan(0.001);
    }
    expect(under).toBeGreaterThan(420);
    expect(p.under).toBeUndefined();
  }
});
test("the two east-bank trees remain solid on dry ground off the walking strip", () => {
  for (const [x, z] of [
    [-4.4, -1383.6],
    [11.56, 210],
  ] as const) {
    expect(walkable(x, z)).toBe(true);
    const near = trees.filter((t) => Math.hypot(t.x - x, t.z - z) < 6);
    expect(near).toHaveLength(1);
    const tree = near[0]!;
    expect(tree.x - bank(tree.z)).toBeGreaterThan(1);
    expect(nearLine(tree.x, tree.z, eastWalk, 3.5)).toBe(false);
    expect(walkable(tree.x, tree.z)).toBe(false);
  }
});
test("the deck and greenway at the same GPS point keep independent heights after saving", () => {
  const x = -572,
    z = bridgeCenter(x);
  const deck = grade(x, z);
  expect(deck).toBeGreaterThan(10);
  expect(walkable(x, z)).toBe(true);
  expect(walkable(x, z, true)).toBe(true);
  expect(grade(x, z, true)).toBe(islandLevel);
  const saved = { x, z, yaw: 0, pitch: 0, under: true as const };
  expect(valid(saved)).toBe(true);
  expect(valid({ ...saved, under: false })).toBe(false);
  expect(valid({ ...saved, layer: 1 })).toBe(false);
  expect(valid({ ...saved, under: 1 })).toBe(false);
  const record = resume("", () => ({
    getItem: () => JSON.stringify(saved),
    setItem() {
      throw Error("unchanged");
    },
  }));
  expect(record.pose).toEqual(saved);
  expect(record.write()).toBe(true);
  move(record.pose, 1, 0, 15);
  expect(record.pose.under).toBeUndefined();
  expect(grade(record.pose.x, record.pose.z)).toBe(islandLevel);
  const upper: Pose = { x, z, yaw: 0, pitch: 0 };
  move(upper, 1, 0, 15);
  expect(upper.under).toBeUndefined();
  expect(upper.z).toBeGreaterThan(z - 10);
  expect(bridgeSurface(upper.x, upper.z)).toBeCloseTo(deck);
});
test("piers, low abutments, river water and invented lower floors stay blocked", () => {
  for (const station of bridgePiers) expect(walkable(station.x, station.z, true)).toBe(false);
  for (const x of [-370, -790, -1165, 272]) expect(walkable(x, bridgeCenter(x), true)).toBe(false);
  expect(walkable(43, 10, true)).toBe(false);
});
