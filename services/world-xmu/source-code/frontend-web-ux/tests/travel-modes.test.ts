import { expect, test } from "bun:test";
import { isSaveData } from "../../backend-service/save";
import { Game, distance } from "../src/pages/home/game";
function advance(g: Game, seconds: number, forward = 0, boost = false, lift = 0) {
  for (let t = 0; t < seconds * 60; t++) g.tick(1 / 60, 0, forward, boost, false, lift);
}
test("bike boosts, unfolds wings, restores in flight, dismounts before landing on foot or water", () => {
  const g = new Game();
  g.outfit = 1;
  g.daylight = 2;
  g.toggleBike();
  g.firstPerson = true;
  expect(isSaveData(g.snapshot())).toBe(true);
  advance(g, 1.8, 1, true);
  expect(g.speed).toBeGreaterThan(30);
  expect(g.boosted).toBe(true);
  g.toggleFlight();
  advance(g, 1.3);
  const state = g.snapshot();
  expect(isSaveData(state)).toBe(true);
  expect(isSaveData({ ...state, boating: true })).toBe(false);
  expect(isSaveData({ ...state, outfit: 3 })).toBe(false);
  expect(isSaveData({ ...state, daylight: -1 })).toBe(false);
  const h = new Game();
  h.restore(state);
  expect(h.snapshot()).toEqual(state);
  h.toggleFlight();
  expect(h.falling).toBe(true);
  expect(h.biking || h.boating || h.firstPerson).toBe(false);
  expect(h.toggleBike()).toContain("重新腾云");
  advance(h, 1);
  expect(h.canopy).toBe(1);
  advance(h, 4);
  expect(h.biking || h.flying).toBe(false);
  h.toggleBike();
  expect(h.biking).toBe(true);
  h.toggleFlight();
  advance(h, 1);
  Object.assign(h.player, { x: -1344, z: 540 });
  h.toggleFlight();
  advance(h, 0.8);
  expect(h.falling && !h.biking && !h.boating).toBe(true);
  advance(h, 4.2);
  expect([h.boating, h.flying, h.biking, h.firstPerson]).toEqual([true, false, false, false]);
  h.toggleFlight();
  expect(h.flying && !h.boating).toBe(true);
});
test("a held sprint cannot bank speed against a wall, but steering away still works", () => {
  for (const hz of [30, 60, 120]) {
    for (const ride of [false, true]) {
      const g = new Game();
      const start = { ...g.player };
      g.view = 0;
      if (ride) g.toggleBike();
      g.obstacles.push({ x: start.x, z: start.z - 11, w: 160, d: 2, height: 5 });
      const step = (forward: number) => g.tick(1 / hz, 0, forward, true, false);
      for (let i = 0; i < 2 * hz; i++) step(1);
      const stop = { ...g.player };
      const gap = 10 - distance(start, stop);
      expect(gap).toBeGreaterThanOrEqual(ride ? 1.11 : 0.34);
      expect(gap).toBeLessThan(ride ? 1.15 : 0.38);
      for (let i = 0; i < hz; i++) {
        step(1);
        expect(g.speed).toBe(0);
        expect(g.boosted).toBe(false);
      }
      expect(distance(g.player, stop)).toBe(0);
      // The last substep of a 16.7 ms frame can fit in a hairline gap.
      // It must not relight the exhaust when the full step was blocked.
      g.tick(1 / 30000, 0, 1, true, false);
      expect(g.boosted).toBe(false);
      step(1);
      step(-1);
      expect(g.speed).toBeCloseTo(29 / hz);
      expect(g.boosted).toBe(true);
      for (let i = 1; i < 0.4 * hz; i++) step(-1);
      expect(distance(stop, g.player)).toBeGreaterThan(2);
      expect(distance(stop, g.player)).toBeLessThan(3);
      advance(g, 1);
      expect(g.speed).toBe(0);
      expect(g.boosted).toBe(false);
    }
  }
});

test("a glancing bike can still run along the wall at speed", () => {
  const g = new Game();
  const { x, z } = g.player;
  g.view = 0;
  g.toggleBike();
  g.obstacles.push({ x, z: z - 6, w: 200, d: 2, height: 6 });
  for (let i = 0; i < 120; i++) g.tick(1 / 60, 1, 0.25, true, false);
  expect(g.player.x - x).toBeGreaterThan(40);
  expect(z - g.player.z).toBeLessThan(5);
  expect(g.speed).toBeGreaterThan(30);
  expect(g.boosted).toBe(true);
});

test("a bike glancing almost head on reports its motion along the wall", () => {
  for (const hz of [30, 60, 120]) {
    const g = new Game();
    g.view = 0;
    g.toggleBike();
    g.obstacles.push({ ...g.player, z: g.player.z - 12, w: 120, d: 2, height: 4 });
    const ride = () => g.tick(1 / hz, 0.05, 1, true, false);
    for (let i = 0; i < 2 * hz; i++) ride();
    const start = { ...g.player };
    for (let i = 0; i < hz; i++) ride();
    const along = g.player.x - start.x;
    expect(along).toBeGreaterThan(1.6);
    expect(along).toBeLessThan(2.1);
    expect(g.speed).toBeCloseTo(along, 1);
    g.tick(1 / hz, 0, -1, true, false);
    expect(g.speed).toBeLessThan(3.1);
  }
});

test("a moving mount catches the parked bumper at the same point across frame rates", () => {
  const stops: { x: number; z: number }[] = [];
  for (const hz of [60, 90, 100, 120]) {
    const g = new Game();
    const right = Math.sin(Math.PI / 10),
      forward = Math.cos(Math.PI / 10);
    const tick = (dir: number) => g.tick(1 / hz, dir * right, dir * forward, g.biking, false);
    for (let i = 0; i < 0.16 * hz; i++) tick(1);
    expect(g.speed).toBeGreaterThan(4);
    g.toggleBike();
    for (let i = 0; i < hz; i++) tick(1);
    const stop = { ...g.player };
    stops.push(stop);
    expect(g.speed).toBe(0);
    expect(g.boosted).toBe(false);
    expect(distance(stop, stops[0]!)).toBeLessThan(0.001);
    const gap = (g.car.x - stop.x) * Math.sin(g.car.yaw) - (g.car.z - stop.z) * Math.cos(g.car.yaw);
    expect(gap - 0.78 * forward).toBeCloseTo(2.55, 3);
    for (let i = 0; i < hz / 2; i++) tick(-1);
    expect(distance(stop, g.player)).toBeGreaterThan(3);
    expect(g.boosted).toBe(true);
  }
});

test("a shallow approach slides along either side of a parked car without cutting the corner", () => {
  for (const hz of [60, 100, 120])
    for (const side of [-1, 1]) {
      const g = new Game();
      const start = { ...g.player };
      if (side === -1) {
        const c = Math.cos(g.car.yaw),
          s = Math.sin(g.car.yaw);
        const dx = g.car.x - start.x,
          dz = g.car.z - start.z;
        const lateral = dx * c + dz * s;
        g.car.x -= 2 * lateral * c;
        g.car.z -= 2 * lateral * s;
      }
      const offset = (side * Math.PI) / 12;
      const tick = () => g.tick(1 / hz, Math.sin(offset), Math.cos(offset), g.biking, false);
      for (let i = 0; i < 0.16 * hz; i++) tick();
      g.toggleBike();
      const dx = 0.78 * Math.sin(g.view + offset),
        dz = -0.78 * Math.cos(g.view + offset);
      let clipped = false;
      for (let i = 0; i < hz; i++) {
        const old = { ...g.player };
        tick();
        for (let j = 1; j <= 12; j++) {
          const x = old.x + (g.player.x - old.x) * (j / 12);
          const z = old.z + (g.player.z - old.z) * (j / 12);
          if (g.touchesCar(x + dx, z + dz)) clipped = true;
        }
      }
      expect(clipped).toBe(false);
      expect(g.speed).toBeGreaterThan(20);
      expect(distance(start, g.player)).toBeGreaterThan(14);
    }
});

test("a blocked mount leaves the walker in control and accepts a turn away", () => {
  const g = new Game();
  const right = Math.sin(Math.PI / 4);
  for (let i = 0; i < 60; i++) g.tick(1 / 60, right, right, false, false);
  const stop = g.snapshot();
  expect(g.canEnter).toBe(true);
  expect(g.toggleBike()).toContain("转向");
  expect(g.biking).toBe(false);
  expect(g.canEnter).toBe(true);
  expect(g.snapshot()).toEqual(stop);
  for (let i = 0; i < 15; i++) g.tick(1 / 60, -right, -right, false, false);
  const speed = g.speed;
  expect(speed).toBeGreaterThan(3);
  g.toggleBike();
  expect(g.biking).toBe(true);
  expect(g.speed).toBe(speed);
});

test("a rider next to a wall can load a close save and steer away without dismounting", () => {
  const g = new Game();
  g.view = g.player.yaw = 0;
  const start = { ...g.player };
  g.toggleBike();
  const save = g.snapshot();
  // Recreate a pre-clearance save in which only the front wheel overlaps.
  g.obstacles.push({ x: start.x, z: start.z - 1.4, w: 10, d: 2, height: 5 });
  g.restore(save);
  expect(g.snapshot()).toEqual(save);
  advance(g, 0.5, 1, true);
  expect(g.speed).toBe(0);
  expect(g.player.z).toBe(start.z);
  advance(g, 0.5, -1, true);
  expect(g.biking).toBe(true);
  expect(g.player.z - start.z).toBeGreaterThan(3);
});

test("old coastal journeys resume on foot at their saved departure point", () => {
  for (const [x, z] of [
    [-277, 290],
    [-1257, 175],
  ] as const) {
    const g = new Game();
    const player = { x, z, yaw: Math.PI };
    const saved = { ...g.snapshot(), player, view: Math.PI, pitch: 0.13 };
    expect(isSaveData(saved)).toBe(true);
    g.restore(saved);
    expect(distance(g.player, player)).toBeLessThan(0.01);
    g.interact();
    advance(g, 0.5);
    expect(distance(g.player, player)).toBeLessThan(0.01);
    expect(g.biking || g.flying || g.boating || g.driving).toBe(false);
    advance(g, 0.5, 1);
    expect(distance(g.player, player)).toBeGreaterThan(0.5);
  }
});

test("a hood camera follows a turning car and stays separate from the rider camera", () => {
  const g = new Game();
  g.changeView();
  expect(g.hoodView || g.firstPerson).toBe(false);
  g.interact();
  const previous = g.snapshot();
  expect(previous).not.toHaveProperty("hoodView");
  g.changeView();
  expect(g.hoodView).toBe(true);
  expect(g.firstPerson).toBe(false);
  const snapshot = g.snapshot();
  expect(isSaveData(snapshot)).toBe(true);
  expect(isSaveData({ ...snapshot, firstPerson: true })).toBe(false);
  expect(isSaveData({ ...snapshot, driving: false })).toBe(false);
  expect(isSaveData({ ...snapshot, hoodView: "on" })).toBe(false);
  const h = new Game();
  h.restore(snapshot);
  expect(h.snapshot()).toEqual(snapshot);
  const back = h.suspendTrip();
  expect(h.hoodView || h.driving).toBe(false);
  back();
  expect(h.snapshot()).toEqual(snapshot);
  for (let i = 0; i < 44; i++) h.tick(1 / 60, 0.2, 1, false, false);
  expect(h.view).toBeCloseTo(h.car.yaw);
  expect(h.car.yaw).not.toBeCloseTo(snapshot.car.yaw);
  expect(h.interact()).toContain("停稳");
  expect(h.hoodView).toBe(true);
  h.restore(previous);
  expect(h.hoodView).toBe(false);
  h.changeView();
  expect(h.walkTo(h.player, h.player.yaw)).toBe(true);
  expect(h.hoodView || h.driving).toBe(false);
  expect(isSaveData(h.snapshot())).toBe(true);
  h.restore(snapshot);
  h.interact();
  expect(h.hoodView || h.driving).toBe(false);
  h.toggleBike();
  h.changeView();
  expect(h.firstPerson).toBe(true);
  expect(isSaveData(h.snapshot())).toBe(true);
  h.restore(snapshot);
  h.reset();
  expect(h.hoodView).toBe(false);
  expect(isSaveData(h.snapshot())).toBe(true);
});

test("a held direction stays camera-relative when switching on the road or in flight", () => {
  for (const air of [false, true]) {
    for (const [x, y] of [
      [0.5, 0.5],
      [-0.65, 0],
      [0, -0.7],
    ] as const) {
      const g = new Game();
      if (air) {
        g.toggleFlight();
        advance(g, 1.6);
      }
      const view = g.view;
      const tick = () => g.tick(1 / 60, x, y, false, false);
      for (let i = 0; i < 18; i++) tick();
      for (const equipped of [true, false]) {
        const run = g.speed;
        expect(run).toBeGreaterThan(2);
        g.toggleBike();
        expect(g.biking).toBe(equipped);
        expect(g.view).toBe(view);
        if (equipped || air) expect(g.speed).toBe(run);
        else expect(g.speed).toBeLessThanOrEqual(4.35);
        const before = { ...g.player };
        tick();
        const heading = Math.atan2(g.player.x - before.x, before.z - g.player.z);
        expect(Math.cos(heading - view - Math.atan2(x, y))).toBeCloseTo(1, 5);
        for (let i = 0; i < 6; i++) tick();
      }
      advance(g, 0.5);
      expect(g.speed).toBe(0);
    }
  }
});

test("a stationary mount keeps free look, and the centre control is still explicit", () => {
  const g = new Game();
  g.view += 0.73;
  g.pitch = 0.29;
  g.manualView = 1;
  const { view, pitch } = g;
  g.toggleBike();
  advance(g, 0.25);
  expect([g.view, g.pitch, g.speed]).toEqual([view, pitch, 0]);
  g.recenter();
  expect(g.view).toBe(g.player.yaw);
  expect(g.pitch).toBe(0.16);
  g.toggleBike();
  expect(g.speed).toBe(0);
  expect(g.pitch).toBe(0.025);
});
