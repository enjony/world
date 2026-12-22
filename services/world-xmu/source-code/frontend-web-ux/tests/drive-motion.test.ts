import { expect, test } from "bun:test";
import { ChaseMotion } from "../src/pages/home/chase-motion";
import { DriveMotion } from "../src/pages/home/drive-motion";
import { Game, type Obstacle } from "../src/pages/home/game";

test("an accelerating car lifts at the front and dips under braking with a bounded return", () => {
  const s = new DriveMotion();
  let speed = 0;
  for (let i = 0; i < 120; i++) {
    s.step(1 / 60, speed, speed + 0.14, 0, false);
    speed += 0.14;
    if (i === 5) expect(s.pitch).toBeGreaterThan(0.003);
  }
  expect(s.pitch).toBeGreaterThan(0.01);
  expect(s.roll).toBe(0);
  expect(s.pull).toBeGreaterThan(0.6);
  for (let i = 0; i < 18; i++) {
    s.step(1 / 60, speed, speed - 0.35, 0, true);
    speed -= 0.35;
  }
  expect(s.pitch).toBeLessThan(-0.01);
  expect(s.brake).toBeGreaterThan(0.95);
  for (let i = 0; i < 60; i++) s.step(1 / 60, 0, 0, 0, false);
  expect(Math.abs(s.pitch)).toBeLessThan(0.00001);
  expect(s.pull).toBeLessThan(0.01);
  expect(s.brake).toBeLessThan(0.01);
});

test("lateral load follows the actual bend in both directions and preserves tyre clearance", () => {
  for (const direction of [-1, 1]) {
    const s = new DriveMotion();
    for (let i = 0; i < 180; i++) {
      const speed = i < 90 ? 23 : -7;
      s.step(1 / 60, speed, speed - 0.35, (direction * Math.sign(speed) * 1.72) / 60, true);
      expect(Math.abs(s.pitch) * 1.42 + Math.abs(s.roll) * 0.87).toBeLessThan(0.033);
      if (i === 60 || i === 165) expect(s.roll * direction).toBeGreaterThan(0.008);
    }
    expect(s.scrub).toBeGreaterThan(0);
    s.reset();
    expect(s.roll).toBe(0);
    expect(s.scrub).toBe(0);
    expect(s.pitch).toBe(0);
  }
});

test("load cues are stable across substeps and never invent a repeated contact", () => {
  for (const hz of [30, 60, 120]) {
    const s = new DriveMotion();
    for (let i = 0; i < hz; i++) s.step(1 / hz, 10, 10, 0.6 / hz, false);
    expect(s.roll).toBeCloseTo(0.0108, 3);
    expect(s.pull).toBeCloseTo(0, 4);
    expect(s.brake).toBeCloseTo(0, 4);
    s.step(1 / hz, 10, 0, 0, false);
    expect(s.hit).toBeCloseTo(10);
    for (let i = 0; i < hz; i++) s.step(1 / hz, 0.1, 0, 0, false);
    expect(s.hit).toBeLessThan(0.002);
  }
});

test("physical contact and trip changes settle the car but keep the normal save format", () => {
  const game = new Game();
  const before = Object.keys(game.snapshot());
  game.interact();
  const car = game.car;
  const wall: Obstacle = {
    x: car.x + Math.sin(car.yaw) * 18,
    z: car.z - Math.cos(car.yaw) * 18,
    w: 4,
    d: 4,
    height: 6,
  };
  game.obstacles.push(wall);
  let hits = 0,
    previous = 0;
  for (let i = 0; i < 280; i++) {
    game.tick(1 / 60, 0, 1, false, false);
    if (game.drive.hit > previous + 0.01) hits++;
    previous = game.drive.hit;
  }
  expect(hits).toBe(1);
  expect(game.speed).toBe(0);
  game.reset();
  expect(game.drive.pitch).toBe(0);
  expect(game.drive.hit).toBe(0);
  expect(Object.keys(game.snapshot())).toEqual(before);
});

test("the chase lens stays level for walking, manual view, first person and reduced motion", () => {
  const lens = new ChaseMotion(),
    g = new Game();
  g.speed = 4.35;
  expect(lens.lens(g, 1 / 60, false)).toBe(0);
  g.interact();
  g.speed = 23;
  expect(lens.lens(g, 1 / 60, false)).toBeLessThan(0.5);
  for (let i = 0; i < 100; i++) lens.lens(g, 1 / 60, false);
  expect(lens.lens(g, 1 / 60, false)).toBeCloseTo(4.6);
  g.manualView = 1.8;
  for (let i = 0; i < 100; i++) lens.lens(g, 1 / 60, false);
  expect(lens.lens(g, 1 / 60, false)).toBe(0);
  g.manualView = 0;
  expect(lens.lens(g, 1 / 60, true)).toBe(0);
  g.firstPerson = true;
  expect(lens.lens(g, 1 / 60, false)).toBe(0);
  g.firstPerson = false;
  for (let i = 0; i < 100; i++) lens.lens(g, 1 / 60, false);
  g.reset();
  expect(lens.lens(g, 1 / 60, false)).toBe(0);
});
test("a wall retracts the boom immediately and the way out is gentle, including at low fps", () => {
  for (const hz of [20, 60, 120]) {
    const l = new ChaseMotion();
    expect(l.clearance(7.3, 7.3, 1 / hz, true)).toBe(7.3);
    expect(l.clearance(7.3, 2.3, 1 / hz, true)).toBe(2.3);
    expect(l.clearance(7.3, 7.3, 1 / hz, true)).toBeCloseTo(2.3 + 13 / hz);
    expect(l.clearance(7.3, 1.3, 1 / hz, true)).toBe(1.3);
    for (let i = 0; i < hz / 2; i++) l.clearance(7.3, 7.3, 1 / hz, true);
    expect(l.clearance(7.3, 7.3, 1 / hz, true)).toBe(7.3);
  }
});
