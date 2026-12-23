import { expect, test } from "bun:test";
import { Model, Finish } from "../src/kit";
import { waterfront } from "../src/waterfront";
import { distance, local, origin } from "../src/survey";
import {
  bridge,
  bridgeLength,
  spanHeight,
  shore,
  shoreDistance,
  lakeDistance,
  land,
  lakeLevel,
  island,
  islandSpring,
  islandPromenade,
  islandAccess,
  islandRails,
  support,
} from "../src/landform";
import { navigation } from "../src/navigation";
import { canFollow } from "../src/footpath";
import { trip } from "./trips";
import { findPlace } from "../src/places";
import { Explorer } from "../src/player";
import { plantSchedule } from "../src/planting";

test("the signed bank follows the whole survey, including between samples", () => {
  let worst = 0,
    sum = 0;
  for (const [i, p] of shore.entries()) {
    const q = shore[(i + 1) % shore.length]!;
    for (const f of [0, 0.5]) {
      const x = p.x * (1 - f) + q.x * f,
        z = p.z * (1 - f) + q.z * f;
      const error = Math.abs(shoreDistance(x, z));
      worst = Math.max(worst, error);
      sum += error;
      const bank = lakeDistance(x, z);
      if (distance({ x, z }, island) > islandPromenade.inner + 0.46) {
        expect(bank).toBeCloseTo(shoreDistance(x, z), 5);
        expect(Math.abs(land(x, z) - lakeLevel)).toBeLessThan(0.042);
      } else {
        // A station can now lie under the deepened audience-side channel.
        expect(bank).toBeLessThanOrEqual(shoreDistance(x, z));
        expect(land(x, z)).toBeLessThan(lakeLevel + 0.042);
      }
    }
  }
  for (let i = -58; i <= 58; i++) {
    const a = (islandPromenade.angle * i) / 58,
      r = islandPromenade.inner + 0.36;
    const p = local(island, -Math.sin(a) * r, -Math.cos(a) * r);
    expect(lakeDistance(p.x, p.z)).toBeCloseTo(0, 5);
    expect(land(p.x, p.z)).toBeCloseTo(lakeLevel, 5);
  }
  expect(worst).toBeLessThan(0.065);
  expect(sum / (shore.length * 2)).toBeLessThan(0.01);
});

test("the island landing and the flanks of the audience bank have no vertical jumps", () => {
  const nav = navigation();
  for (const side of [-0.9, 0, 0.9]) {
    let height = 0.23;
    for (let i = 0; i < 300; i++) {
      const p = local(island, -4 - i * 0.08, islandAccess.z + side),
        y = support(p.x, p.z);
      expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
      expect(Math.abs(y - height)).toBeLessThan(0.06);
      height = y;
    }
  }
  // Check the fork outside the entrance posts all the way to the
  // first stair. Two cycle lines must clear the rail and the wet edge.
  const branch = [
    [-28.2, -3.95],
    [-25.35, -5.92],
    [-24.4, -6.72],
    [-22, -6.72],
    [-18.54, -7.31],
    [-17.35, -7.77],
    [-16.45, -8.24],
  ] as const;
  for (const side of [-0.53, 0.53]) {
    let height: number | undefined;
    for (let i = 1; i < branch.length; i++) {
      const [x0, z0] = branch[i - 1]!,
        [x1, z1] = branch[i]!;
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.06);
      for (let j = 0; j <= n; j++) {
        const p = local(island, x0 + ((x1 - x0) * j) / n, z0 + ((z1 - z0) * j) / n + side);
        const y = support(p.x, p.z);
        expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
        if (height !== undefined) expect(Math.abs(y - height)).toBeLessThan(0.06);
        height = y;
      }
    }
  }
  for (const { x, z } of islandRails) {
    const p = local(island, x, z);
    expect(nav.walk(p.x, p.z)).toBe(false);
  }
  for (let n = -55; n <= 55; n++) {
    const a = n * 0.02,
      r = (islandPromenade.inner + islandPromenade.outer) / 2;
    const p = local(island, -Math.sin(a) * r, -Math.cos(a) * r);
    expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
    expect(support(p.x, p.z)).toBe(islandPromenade.height);
  }
  for (const a of [-1.39, -1.1, 0.92, 1.25, 1.39]) {
    let height = 0;
    for (let i = 0; i < 350; i++) {
      const r = 17 + i * 0.04,
        p = local(island, -Math.sin(a) * r, -Math.cos(a) * r);
      const y = land(p.x, p.z);
      if (i) expect(Math.abs(y - height)).toBeLessThan(0.06);
      height = y;
    }
  }
});

test("all audience stair treads meet the soil and both bridge returns support the rails", () => {
  const frames = new Set<number>(),
    ends = new Set<string>();
  class Probe extends Model {
    pose = origin;
    override frame(p = origin) {
      this.pose = p;
    }
    override place(...args: Parameters<Model["place"]>) {
      const [, x, y, z, , h, , , finish] = args;
      if (finish !== Finish.Brick) return;
      const p = local(this.pose, x, z),
        ground = land(p.x, p.z);
      expect(y - h / 2).toBeLessThan(ground);
      expect(y + h / 2).toBeGreaterThanOrEqual(ground);
      expect(y + h / 2 - ground).toBeLessThan(0.15);
      frames.add(this.pose.yaw);
    }
    override beam(...args: Parameters<Model["beam"]>) {
      const [a, b] = args;
      if (
        this.pose === bridge &&
        Math.abs(a[0]) === bridgeLength / 2 &&
        a[0] === b[0] &&
        a[1] === spanHeight(a[0]) &&
        b[1] > a[1]
      ) {
        ends.add(Math.sign(a[0]) + "," + Math.sign(a[2]));
      }
    }
  }
  waterfront(new Probe());
  expect(frames.size).toBe(5);
  expect(ends.size).toBe(4);
});

test("four separate fans meet their footings on either side of the island walk", () => {
  const nav = navigation(),
    player = new Explorer(nav);
  const shoes = new Set<string>(),
    fans = new Map<string, number>();
  class Probe extends Model {
    pose = origin;
    override frame(p = origin) {
      this.pose = p;
    }
    override place(...args: Parameters<Model["place"]>) {
      const [, x, y, z, w, h, d] = args;
      if (this.pose !== island || Math.abs(x) !== islandSpring.x || y >= 0) return;
      const p = local(island, x, z);
      expect(y - h / 2).toBeLessThan(land(p.x, p.z));
      expect(y + h / 2).toBeGreaterThanOrEqual(0.18);
      expect(Math.abs(z - islandAccess.z) - d / 2).toBeGreaterThan(islandAccess.half);
      expect(w).toBeGreaterThan(0.23);
      shoes.add(x + "," + z);
    }
    override beam(...args: Parameters<Model["beam"]>) {
      const [a, b] = args;
      if (this.pose !== island) return;
      const [x, y, z] = a[1] < b[1] ? a : b;
      if (Math.abs(x) !== islandSpring.x || Math.abs(y - 0.18) > 1e-6) return;
      const key = x + "," + Math.round(z * 100) / 100;
      fans.set(key, (fans.get(key) ?? 0) + 1);
    }
  }
  waterfront(new Probe());
  expect(shoes.size).toBe(4);
  expect(fans.size).toBe(4);
  for (const x of [-islandSpring.x, islandSpring.x]) {
    for (const z of [islandSpring.z, 0]) {
      expect(shoes.has(x + "," + z)).toBe(true);
      expect(fans.get(x + "," + z)).toBeGreaterThanOrEqual(4);
    }
    for (const [dx, dz, feet] of [
      [0, 0, 0.23],
      [-0.5, 1.2, 1],
      [-1.4, -2, 2.6],
    ] as const) {
      const p = {
        ...local(island, x + Math.sign(x) * dx, islandSpring.z + dz),
        feet,
        ride: "fly",
        yaw: 0.2,
        pitch: 0.1,
      } as const;
      expect(nav.air(p.x, p.z, feet)).toBe(false);
      expect(player.restore(p)).toBe(true);
      expect(distance(player, p)).toBeLessThan(3.01);
      const saved = player.snapshot();
      expect(player.restore(saved)).toBe(true);
      expect(player.snapshot()).toEqual(saved);
    }
  }
  const p = local(island, -islandSpring.x, islandAccess.z);
  expect(nav.air(p.x, p.z, 1.5)).toBe(true);
});

test("walk and cycle around the channel in both directions, including saves at each turn", async () => {
  const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
  const nav = navigation(plantSchedule(plan).obstacles);
  const audience = findPlace("island")!;
  const stage = {
    ...audience,
    code: "stage",
    spawn: { ...audience.spawn, ...local(island, 0, islandAccess.z) },
  };
  expect(canFollow(nav, audience.spawn, stage.spawn, 0.34)).toBe(false);
  for (const [a, b] of [
    [stage, audience],
    [audience, stage],
  ] as const)
    for (const bike of [false, true]) {
      const journey = await trip(nav, a, b, bike);
      expect(journey.distance).toBeGreaterThan(distance(a.spawn, b.spawn));
    }
});

test("saves on the old aisle, banks, widened ribs and new posts recover on the correct side", () => {
  const nav = navigation(),
    player = new Explorer(nav);
  for (const ride of ["walk", "bike", "fly"] as const) {
    for (const [x, z, oldFloor] of [
      [0, -16, 0.23],
      [2.6, -13, 0.23],
      [-2.7, 13, 0.23],
      [-16, -6.4, -0.79],
      [10.8, -2.5, 0.23],
      [-10.8, -2.5, 0.23],
      [-22, -2.4, -0.39],
    ] as const) {
      const p = {
        ...local(island, x, z),
        yaw: 1.27,
        pitch: 0.135,
        feet: oldFloor + (ride === "fly" ? 1 : 0),
        ride,
      };
      expect(player.restore(p)).toBe(true);
      expect(player.ride).toBe(ride);
      expect(player.yaw).toBe(p.yaw);
      expect(player.pitch).toBe(p.pitch);
      expect(distance(player, p)).toBeLessThan(5.1);
      const now = player.snapshot();
      expect(player.restore(now)).toBe(true);
      expect(player.snapshot()).toEqual(now);
    }
  }
  const ramp = {
    ...local(island, -3.6, -25.9),
    feet: 1.2378,
    ride: "fly",
    yaw: 0,
    pitch: 0,
  } as const;
  expect(nav.air(ramp.x, ramp.z, ramp.feet)).toBe(false);
  expect(player.restore(ramp)).toBe(true);
  expect(distance(player, ramp)).toBe(0);
  expect(player.feet).toBeGreaterThan(support(ramp.x, ramp.z));
  const side = { ...ramp, ...local(island, -26.4, -1), feet: 0.02572 };
  expect(nav.air(side.x, side.z, side.feet)).toBe(false);
  expect(player.restore(side)).toBe(true);
  expect(distance(player, side)).toBe(0);
  const post = { ...ramp, ...local(island, -23.8, -2.4), feet: 0.10798 };
  expect(player.restore(post)).toBe(true);
  expect(player.feet).toBeGreaterThan(1.27);
  const water = local(island, 0, -14.5);
  // A coordinate alone cannot establish that a save was on the timber.
  expect(player.restore({ ...water, ride: "walk", feet: 0, yaw: 0, pitch: 0 })).toBe(false);
  expect(player.restore({ ...water, ride: "fly", feet: -42, yaw: 0, pitch: 0 })).toBe(false);
});
