import { expect, test } from "bun:test";
import { isSaveData } from "../../backend-service/save";
import { Crowd } from "../src/pages/home/crowd";
import { Game, distance } from "../src/pages/home/game";
import { routes } from "../src/pages/home/walking-routes";

// On the avenue inside Danan Gate, beyond the parked car but before the low roof.
function rolling(wing = true, fast = false) {
  const g = new Game();
  Object.assign(g.player, { x: -730, z: -504, yaw: 0 });
  g.view = 0;
  if (wing) g.toggleBike();
  for (let i = 0; i < 32; i++) g.tick(1 / 60, 0, 1, fast, false);
  expect(g.speed).toBeGreaterThan(4);
  return g;
}

for (const hz of [30, 60, 120]) {
  test("a moving takeoff carries a held direction until clear at " + hz + " Hz", () => {
    for (const wing of [true, false]) {
      const g = rolling(wing);
      const y = g.height,
        start = { ...g.player };
      const speed = g.speed;
      g.toggleFlight();
      expect(g.speed).toBeCloseTo(speed, 4);
      for (let i = 0; i < Math.round(0.25 * hz); i++) {
        const before = { ...g.player };
        g.tick(1 / hz, 0, 1, false, false);
        expect(g.speed).toBeGreaterThan(4);
        expect((before.z - g.player.z) * hz).toBeCloseTo(g.speed, 5);
        expect(g.player.x).toBeCloseTo(start.x, 5);
        expect(g.height).toBeGreaterThan(y);
        const save = g.snapshot();
        expect(isSaveData(save)).toBe(true);
        const back = new Game();
        back.restore(save);
        expect(back.snapshot()).toEqual(save);
        back.tick(1 / hz, 0, 0, false, false);
        expect(distance(back.player, g.player)).toBe(0);
        expect(back.height).toBeGreaterThan(g.height);
      }
      for (let i = 0; i < hz; i++) g.tick(1 / hz, 0, 1, false, false);
      expect(g.height).toBeGreaterThan(y + 16);
      expect(g.speed).toBeCloseTo(26);
    }
  });
}

test("changing equipment and steering during a moving takeoff use the same stick", () => {
  const g = rolling();
  g.toggleFlight();
  const start = { ...g.player };
  for (let i = 0; i < 4; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.player.z).toBeLessThan(start.z);
  g.toggleBike();
  const turn = { ...g.player };
  g.tick(1 / 60, -0.6, 0.8, false, false);
  expect(g.player.x).toBeLessThan(turn.x);
  expect((g.player.x - turn.x) / (g.player.z - turn.z)).toBeCloseTo(0.75, 5);
  const released = { ...g.player };
  for (let i = 0; i < 6; i++) g.tick(1 / 60, 0, 0, false, false);
  expect(g.speed).toBe(0);
  expect(distance(g.player, released)).toBe(0);
});

test("a moving takeoff never inherits motion from a parked vehicle or a released stick", () => {
  for (const g of [new Game(), rolling(), rolling(false)]) {
    const stop = { ...g.player };
    g.toggleFlight();
    g.tick(1 / 60, 0, 0, false, false);
    expect(distance(g.player, stop)).toBe(0);
    expect(g.speed).toBe(0);
  }
});

for (const feature of ["car", "wall", "bus", "overhang", "edge", "walker"]) {
  test("a moving takeoff drops horizontal speed before the " + feature, () => {
    const g = rolling(true, true);
    const { x, z } = g.player,
      y = g.height;
    if (feature === "wall") g.obstacles.push({ x, z: z - 2.4, w: 3, d: 0.3, height: 12 });
    if (feature === "car") Object.assign(g.car, { x, z: z - 4.8, yaw: 0 });
    if (feature === "bus") g.busAt = (_x, p, r) => p - r < z - 2.25;
    if (feature === "overhang") g.roofHeight = (_x, p) => (p < z - 2.25 ? y + 11 : 0);
    if (feature === "edge") g.canTravel = (p) => p.z > z - 1.5;
    if (feature === "walker") {
      g.crowd = new Crowd([{ ...routes[0]!, count: 1 }]);
      Object.assign(g.crowd.people[0]!, { x, z: z - 2.6 });
    }
    g.toggleFlight();
    for (let i = 0; i < 8; i++) g.tick(1 / 30, 0, 1, true, false);
    expect(g.player.z).toBeGreaterThan(z - 1.71);
    expect(g.speed).toBe(0);
    expect(g.height).toBeGreaterThan(y + 1);
    expect(g.height).toBeLessThan(y + 1.9);
  });
}

test("a moving takeoff clears the uphill road by Baicheng Gate without a stop", () => {
  for (const hz of [30, 60, 120]) {
    const g = new Game();
    Object.assign(g.player, { x: -283.3, z: 147, yaw: 0 });
    g.view = 0;
    g.toggleBike();
    g.speed = 14;
    let y = g.height;
    const start = { ...g.player };
    g.toggleFlight();
    for (let i = 0; i < hz * 0.2; i++) {
      g.tick(1 / hz, 0, 1, false, false);
      expect(g.height).toBeGreaterThan(y);
      expect(g.height - y).toBeLessThan(12 / hz);
      y = g.height;
      const copy = new Game();
      copy.restore(g.snapshot());
      expect(copy.snapshot()).toEqual(g.snapshot());
    }
    expect(distance(g.player, start)).toBeCloseTo(2.8, 4);
  }
});

test("the training centre dock keeps a vertical takeoff even while moving", () => {
  const g = new Game();
  Object.assign(g.player, { x: 86.755, z: -347.014, yaw: Math.PI / 8 });
  g.view = g.player.yaw;
  const start = { ...g.player };
  g.speed = 4.35;
  g.toggleFlight();
  for (let i = 0; i < 12; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(g.flying).toBe(true);
  expect(distance(g.player, start)).toBe(0);
});
