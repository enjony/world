import { tracks } from "../src/pages/home/track-plan";
import { expect, test } from "bun:test";
import { footing, passingBus, propulsion, wash } from "../src/pages/home/acoustics";
import { Game } from "../src/pages/home/game";
import { dockOrigin } from "../src/pages/home/training-dock";
import { startCourse, courses } from "../src/pages/home/trial-courses";
import type { Bus } from "../src/pages/home/transit-fleet";

test("the ocean follows the measured shore, not the latitude or inland map limits", () => {
  expect(wash(-325, 291, 0)).toBeCloseTo(1);
  expect(wash(-325, 286, 0)).toBeGreaterThan(0.86);
  expect(wash(-325, 222, 0)).toBeLessThan(0.09);
  expect(wash(-325, 291, 120)).toBe(0);
  expect(wash(400, 291, 0)).toBe(0);
  expect(wash(400, 730, 0)).toBe(0);
  expect(wash(-760, -520, 0)).toBe(0);
});

test("a passing bus is directional, stays on the listener's level and fades at the route edge", () => {
  const p = { x: 0, z: 0 };
  const b = { speed: 6, away: 0, pose: { x: 14, z: 0, y: 2, dx: -1, dz: 0 } } as Bus;
  const side = passingBus(p, 2, 0, [b]);
  expect(side.pan).toBe(1);
  expect(side.approach).toBe(6);
  expect(passingBus(p, 2, Math.PI, [b]).pan).toBeCloseTo(-1);
  expect(passingBus(p, 2, Math.PI / 2, [b]).pan).toBeCloseTo(0);
  expect(passingBus(p, 12, 0, [b]).level).toBe(0);
  expect(passingBus(p, 2, 0, [{ ...b, away: 4 }]).level).toBe(0);
  b.pose.x = -24;
  const far = passingBus(p, 2, 0, [b]);
  expect(far.level).toBeLessThan(side.level);
  expect(far.approach).toBe(-6);
  b.pose.x = 37;
  expect(passingBus(p, 2, 0, [b]).level).toBe(0);
});

test("paving, grass, sand, the training dock and the running surface trigger different steps", () => {
  const g = new Game();
  expect(footing(g)).toBe("paving");
  Object.assign(g.player, { x: -734, z: 142 });
  expect(footing(g)).toBe("grass");
  Object.assign(g.player, { x: -325, z: 286 });
  expect(footing(g)).toBe("sand");
  Object.assign(g.player, dockOrigin);
  expect(footing(g)).toBe("deck");
  expect(startCourse(g, courses[0]!)).toBe(true);
  for (const pt of [g.player, ...courses[0]!.gates]) {
    Object.assign(g.player, pt);
    expect(footing(g)).toBe("track");
  }
  for (const oval of tracks) {
    for (const dir of [-1, 1]) {
      Object.assign(g.player, oval.point(0, dir * (oval.radius + 5)));
      expect(footing(g)).toBe("track");
      Object.assign(g.player, oval.point(dir * (oval.length + oval.radius + 1), 0));
      expect(footing(g)).toBe("track");
      Object.assign(g.player, oval.point(0, 0));
      expect(footing(g)).toBe("grass");
    }
  }
});

test("the coupe, bike, wing, jets and boat sound distinct, with silence on foot and under canopy", () => {
  const g = new Game();
  expect(propulsion(g)).toBeUndefined();
  g.interact();
  const parked = propulsion(g)!;
  for (let i = 0; i < 90; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(propulsion(g)!.highGain).toBeGreaterThan(parked.highGain * 5);
  const idle = {
    driving: false,
    boating: false,
    biking: false,
    flying: false,
    falling: false,
    drive: g.drive,
    speed: 10,
  };
  const modes = [
    { driving: true },
    { boating: true },
    { biking: true },
    { biking: true, flying: true },
    { flying: true },
  ];
  const drives = modes.map((mode) => propulsion({ ...idle, ...mode })!);
  expect(new Set(drives.map((spec) => spec.base)).size).toBe(5);
  for (const spec of drives) {
    expect(spec.base).toBeGreaterThan(30);
    expect(spec.highGain + spec.lowGain).toBeLessThan(0.095);
  }
  expect(
    propulsion({ ...idle, falling: true, flying: true, biking: true, speed: 14 }),
  ).toBeUndefined();
});
