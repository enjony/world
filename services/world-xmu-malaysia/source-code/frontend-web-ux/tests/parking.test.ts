import { expect, test } from "bun:test";
import {
  cornerBed,
  cornerFence,
  cornerRows,
  eastCorner,
  d6,
  diningBays,
  eastDrive,
  parked,
  parking,
  visitorCourt,
  visitorRows,
  promenade,
} from "../src/districts";
import { Explorer } from "../src/player";
import { canFollow, lengthOf } from "../src/footpath";
import {
  drivePalms,
  entranceDrive,
  gateCars,
  gateRows,
  innerWalk,
  railLines,
} from "../src/forecourt";
import { boulevard } from "../src/districts";
import { land } from "../src/landform";
import { rise } from "../src/survey";
import { navigation } from "../src/navigation";
import { plantSchedule } from "../src/planting";
import { along, distance, inverse, local, offset, project, type Point } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const { obstacles, plants } = plantSchedule(plan);
const nav = navigation(obstacles);

function expectPassage(path: Point[], radius: number) {
  const first = path[0]!;
  expect(nav.walk(first.x, first.z, radius)).toBe(true);
  for (let i = 1; i < path.length; i++) {
    expect(canFollow(nav, path[i - 1]!, path[i]!, radius)).toBe(true);
  }
}

test("the full east drive and the circular D6 drop-off stay open between samples", () => {
  expect(lengthOf(eastDrive)).toBeGreaterThan(350);
  expectPassage(eastDrive, 1.75);
  const loop = diningBays.map((bay) => offset(bay, 0, -5.46));
  for (const p of loop) expect(distance(d6, p)).toBeCloseTo(32.78, 5);
  expectPassage([...loop, loop[0]!], 1.75);
});

test("the east cross-aisle stays clear between the Furong loop and the double row", () => {
  const island = parking.find(
    (row) => row.kind === "pair" && row.path.some((p) => distance(p, { x: 250, z: -335 }) < 2),
  )!;
  const lane = island.bays.map((bay) => local(bay, 0, island.width / 2 + 3.17));
  expectPassage(lane, 1.75);
});

test("the curved south drive, brick footway and gate returns stay clear beside every new bay", () => {
  const drive = entranceDrive(boulevard[1]!).filter((p) => p.x >= -144 && p.x <= 144 && p.z > 90);
  expect(lengthOf(drive)).toBeGreaterThan(280);
  expectPassage(drive, 1.75);
  expectPassage(innerWalk, 0.65);
  for (const { bays } of gateRows) {
    expectPassage(
      bays.map((p) => local(p, 0, -4.4)),
      0.65,
    );
    for (const bay of bays) expect(land(bay.x, bay.z)).toBeCloseTo(-rise, 2);
  }
  for (const { x, z } of gateCars) {
    expect(nav.landing(x, z, 9)).toBe(false);
    expect(nav.air(x, z, 1.55 - rise)).toBe(false);
    expect(nav.air(x, z, 1.68 - rise)).toBe(true);
  }
  for (const rail of railLines) {
    expect(clearance(drivePalms, rail)).toBeGreaterThan(0.52);
    expect(clearance(gateCars, rail)).toBeGreaterThan(2.55);
    for (let i = 1; i < rail.length; i++) {
      const { x, z } = along(rail[i - 1]!, rail[i]!);
      expect(nav.walk(x, z)).toBe(false);
      expect(nav.air(x, z, 2.15 - rise)).toBe(false);
      expect(nav.air(x, z, 2.21 - rise)).toBe(true);
    }
  }
});

// The closest approach on a bend can fall between vertices of either path.
function clearance(a: Point[], b: Point[]) {
  let closest = Infinity;
  for (let i = 1; i < b.length; i++) {
    const from = b[i - 1]!,
      to = b[i]!;
    const segment = along(from, to);
    const half = distance(from, to) / 2;
    for (const point of a) {
      const { x, z } = inverse(segment, point);
      closest = Math.min(closest, Math.hypot(Math.max(0, Math.abs(x) - half), z));
    }
  }
  return closest;
}

test("islands leave a six-metre main drive and open side aisles", () => {
  for (const { path, width } of parking) {
    const drive = Math.min(clearance(path, eastDrive), clearance(eastDrive, path));
    expect(drive - width / 2).toBeGreaterThan(3);
    for (const other of parking) {
      if (path === other.path) continue;
      const gap = clearance(path, other.path) - (width + other.width) / 2;
      expect(gap).toBeGreaterThan(3.6);
    }
  }
});

test("both sides of the curved islands and the inset pedestrian strips are continuous", () => {
  let positions = 0;
  for (const { width, bays, kind, depth } of parking) {
    for (const side of [-1, 1]) {
      const path = bays.map((bay) => offset(bay, 0, side * (width / 2 + 1.5)));
      for (const p of path) {
        expect(nav.walk(p.x, p.z, 0.58)).toBe(true);
        positions++;
      }
      // Test the entire connecting stride with the larger of the two player radii.
      expectPassage(path, 0.46);
    }
    if (kind === "walk") {
      expectPassage(
        bays.map((bay) => offset(bay, 0, -depth / 2 - 0.7)),
        0.46,
      );
    }
  }
  expect(positions).toBe(672);
  for (const { slots, side } of cornerRows) {
    for (const d of [3.24, 4.14]) {
      const path = slots.map((bay) => offset(bay, 0, -side * d));
      expectPassage(path, 0.58);
      positions += path.length;
    }
  }
  expect(positions).toBe(690);
});

test("bay centres follow the tangent between stripes and cars face across the island", () => {
  const occupied = new Set();
  for (const { path, ends, bays, kind, at } of parking) {
    for (const [i, bay] of bays.entries()) {
      const a = ends[i]!,
        b = ends[i + 1] ?? path.at(-1)!;
      const tangent = along(a, b);
      expect(distance(a, b)).toBeGreaterThan(2.43);
      expect(distance(a, b)).toBeLessThan(2.92);
      expect(distance(tangent, bay)).toBeLessThan(0.06);
      expect(Math.abs(tangent.yaw - bay.yaw)).toBeLessThan(0.04);
      for (const side of kind === "pair" ? [-1, 1] : [1]) {
        const slot = offset(bay, 0, side * at);
        const car = parked.find((p) => distance(p, slot) < 0.01);
        if (!car) continue;
        // Both nose-in and reverse parking align the long axis with the paint.
        expect(Math.abs(Math.sin(car.yaw - tangent.yaw))).toBeLessThan(0.04);
        occupied.add(car);
      }
    }
  }
  expect(occupied.size).toBe(52);
  for (const { frame, slots, width, side } of cornerRows) {
    for (const [i, bay] of slots.entries()) {
      const centre = local(frame, (i + 0.5) * width, 0);
      expect(distance(centre, bay)).toBeLessThan(0.01);
      expect(clearance([local(bay, 0, -side * 2.53)], cornerBed)).toBeGreaterThan(1.25);
      const car = parked.find((p) => distance(centre, p) < 0.01);
      if (!car) continue;
      expect(Math.abs(Math.sin(car.yaw - frame.yaw))).toBeLessThan(0.04);
      occupied.add(car);
    }
  }
  expect(occupied.size).toBe(56);
});

test("the occupied bays follow the surveyed side of the eastern islands", () => {
  // Visible roof centres on the z19 chart, including the two northern
  // single rows. A five-pixel allowance is less than one bay pitch.
  for (const [u, v, colour] of [
    [3279, 1305, "white"],
    [3473, 1418, "red"],
    [3688, 1724, "red"],
    [3707, 1776, "gold"],
    [3768, 1686, "white"],
    [3770, 1732, "gold"],
    [3825, 1672, "red"],
    [3886, 1703, "white"],
  ] as const) {
    const matches = parked.filter((car) => {
      const [x, y] = project(car.x, car.z, 1.15);
      return Math.hypot(x - u, y - v) < 5;
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]!.colour).toBe(colour);
  }
});

test("the Lingyun turn has a pair of trees and a continuous planted divider", () => {
  const trees = plants.filter((p) => p.type === "median").map((p) => inverse(eastCorner, p));
  const strip = trees.filter((p) => p.z > 10 && p.z < 15);
  expect(strip.filter((p) => p.x > -241 && p.x < -236)).toHaveLength(2);
  const divider = strip.filter((p) => p.x > -226 && p.x < -184).sort((a, b) => a.x - b.x);
  expect(divider).toHaveLength(8);
  for (let i = 1; i < divider.length; i++) {
    const span = distance(divider[i - 1]!, divider[i]!);
    expect(span).toBeGreaterThan(5);
    expect(span).toBeLessThan(6);
  }
  // The two separate grass ends still leave room to turn between them.
  expectPassage([local(eastCorner, -232.5, 4), local(eastCorner, -232.5, 20)], 1.75);
});

test("old saves in a newly occupied bay resume on clear ground nearby", () => {
  const player = new Explorer(nav, true);
  // Open ground in the previous layout now contains a car or a tree.
  for (const [x, z] of [
    [153.216, -383.365],
    [181.198, -377.584],
    [161.331, -381.647],
  ] as const) {
    expect(nav.walk(x, z)).toBe(false);
    for (const ride of ["walk", "bike", "fly"] as const) {
      const saved = { x, z, ride, feet: ride === "fly" ? 1.01 : 0, pitch: -0.32, yaw: 1.15 };
      expect(player.restore(saved)).toBe(true);
      const resumed = player.snapshot();
      expect(resumed).toMatchObject({ ride, feet: saved.feet, pitch: saved.pitch, yaw: saved.yaw });
      expect(distance(resumed, saved)).toBeLessThan(3.1);
      expect(nav.walk(resumed.x, resumed.z, 0.58)).toBe(true);
      expect(player.restore(resumed)).toBe(true);
      expect(player.snapshot()).toEqual(resumed);
    }
    const high = { x, z, ride: "fly" as const, feet: 11, yaw: 0, pitch: 0.1 };
    expect(player.restore(high)).toBe(true);
    expect(player.snapshot()).toEqual(high);
    expect(player.restore({ ...high, feet: -3 })).toBe(false);
    expect(player.restore({ ...high, feet: 200 })).toBe(false);
    expect(player.snapshot()).toEqual(high);
  }
});

test("the north fence separates the grounds from a continuous Lingyun aisle and footway", () => {
  const at = (x: number, z: number) => local(eastCorner, x, z);
  for (let x = -556; x < -58; x += 2.9) {
    const rail = at(x, -6.25);
    expect(nav.walk(rail.x, rail.z)).toBe(false);
    expect(nav.air(rail.x, rail.z, 1.65)).toBe(false);
    expect(nav.air(rail.x, rail.z, 2.35)).toBe(true);
  }
  expectPassage([at(-561, -8), at(-46, -8)], 0.58);
  expectPassage([at(-561, -2.95), at(-46, -2.95)], 0.58);
  expectPassage([at(-561, 5.31), at(-127, 5.31)], 1.73);
  expectPassage([at(-560, 17.94), at(-276, 17.94)], 1.75);
});

test("the triangular island leaves a clear turn and the boundary fence protects the verge", () => {
  const point = ([x, z]: number[]) => local(eastCorner, x!, z!);
  const turn = [
    [-30, 5.71],
    [-9, 5.71],
    [-6, 6.39],
    [-1, 10.86],
    [-0.85, 14],
    [-1.24, 26],
    [-2.4, 34],
  ].map(point);
  expectPassage(turn, 1.75);
  expect(clearance(turn, cornerBed)).toBeGreaterThan(1.8);
  for (let i = 1; i < cornerFence.length; i++) {
    const { x, z } = along(cornerFence[i - 1]!, cornerFence[i]!);
    expect(nav.walk(x, z)).toBe(false);
    expect(nav.air(x, z, 1.6)).toBe(false);
    expect(nav.air(x, z, 2.34)).toBe(true);
    expect(nav.landing(x, z, 15)).toBe(false);
  }
  expectPassage(
    [
      [-54, -8],
      [17.8, -8],
      [17.3, 34],
      [15.6, 72],
      [14.6, 116],
      [13.7, 170],
    ].map(point),
    0.58,
  );
  expectPassage(
    [
      [7.5, 172.3],
      [18.8, 172.3],
    ].map(point),
    0.58,
  );
});

test("the conference visitor aisles stay open below the elevated promenade", () => {
  const visitorCars = parked.filter((c) =>
    visitorRows.some((r) => r.slots.some((s) => distance(c, s) < 0.01)),
  );
  expect(visitorCars).toHaveLength(6);
  for (const car of visitorCars) {
    for (const post of promenade) expect(distance(post, car)).toBeGreaterThan(2.7);
  }
  for (const [ax, az, bx, bz] of [
    [4.59, 20, 4.59, -15],
    [20, -1.89, 20, -22],
    [-15, -2.45, 46, -2.45],
    [46, 16, 46, -9],
  ] as const) {
    expectPassage([offset(visitorCourt, ax, az), offset(visitorCourt, bx, bz)], 0.46);
  }
});

test("vehicle colliders follow the body and clear adjacent cars and planted trunks", () => {
  const halfWidth = 0.96,
    halfLength = 2.205;
  for (const [i, car] of parked.entries()) {
    for (const x of [-0.88, 0.88])
      for (const z of [-2.12, 2.12]) {
        const p = offset(car, x, z);
        expect(nav.walk(p.x, p.z, 0)).toBe(false);
      }
    // Navigation uses square trunk bounds. Project them onto the car's local axes.
    const span = Math.abs(Math.cos(car.yaw)) + Math.abs(Math.sin(car.yaw));
    for (const tree of obstacles) {
      if (Math.abs(tree.x - car.x) > 4 || Math.abs(tree.z - car.z) > 4) continue;
      const p = inverse(car, tree);
      expect(Math.max(Math.abs(p.x) - halfWidth, Math.abs(p.z) - halfLength)).toBeGreaterThan(
        tree.r * span,
      );
    }
    for (const other of parked.slice(i + 1)) {
      if (distance(other, car) > 5) continue;
      const p = inverse(car, other);
      const c = Math.abs(Math.cos(car.yaw - other.yaw)),
        s = Math.abs(Math.sin(car.yaw - other.yaw));
      const across = Math.abs(p.x) - halfWidth * (1 + c) - halfLength * s;
      const along = Math.abs(p.z) - halfLength * (1 + c) - halfWidth * s;
      expect(Math.max(across, along)).toBeGreaterThan(0.1);
    }
  }
});
