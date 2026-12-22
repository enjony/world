import { expect, test } from "bun:test";
import { Game, distance } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { isSaveData } from "../../backend-service/save";

const field = { x: -734.5, z: 94.7 };
function drop(g: Game, view = 0, wing = false, at = field) {
  g.restore({
    ...g.snapshot(),
    player: { ...at, yaw: view },
    view,
    biking: wing,
    flightY: terrainHeight(at.x, at.z) + 35,
  });
  g.toggleFlight();
  expect(g.falling && !g.biking && !g.boating).toBe(true);
}
function control(g: Game, x: number, y: number, seconds: number, hz = 60) {
  for (let i = 0; i < seconds * hz && g.falling; i++) g.tick(1 / hz, x, y, false, false);
}

for (const [lateral, forward] of [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
  [1, 1],
  [-1, -1],
] as const) {
  test("view-relative harness and actual touchdown " + [lateral, forward].join(","), () => {
    const view = 1.1,
      g = new Game();
    drop(g, view, true);
    control(g, lateral, forward, 1.8);
    expect(g.canopy).toBe(1);
    expect(g.falling && !g.biking && !g.boating).toBe(true);
    if (lateral) expect(g.glideRight * lateral).toBeGreaterThan(0.65);
    if (forward) expect(g.flightTilt * forward).toBeLessThan(-0.035);
    const saved = g.snapshot();
    expect(isSaveData(saved)).toBe(true);
    expect(saved.resumeWing).toBe(true);
    expect(saved.approachPoint).toEqual({ x: g.player.x, z: g.player.z });
    const restored = new Game();
    restored.restore(saved);
    control(restored, 0, 0, 15);
    expect(distance(restored.player, saved.approachPoint!)).toBeLessThan(0.001);
    control(g, 0, 0, 15);
    const dx = g.player.x - field.x,
      dz = g.player.z - field.z;
    const n = Math.hypot(lateral, forward);
    expect(dx * Math.cos(view) + dz * Math.sin(view)).toBeCloseTo((8.9 * lateral) / n, 0);
    expect(dx * Math.sin(view) - dz * Math.cos(view)).toBeCloseTo((8.9 * forward) / n, 0);
    expect(distance(g.player, restored.player)).toBeLessThan(0.7);
    expect([g.flying, g.biking, g.onRoof, g.boating]).toEqual([false, false, false, false]);
    expect([g.glideRight, g.glideForward, g.flightTilt]).toEqual([0, 0, 0]);
  });
}
test("neutral dead zone, analog travel, reversal, flare and frame rate", () => {
  const run = (right: number, hz: number) => {
    const g = new Game();
    drop(g);
    const intended = g.snapshot().approachPoint!;
    control(g, right, 0, 1.5, hz);
    control(g, 0, 0, 12, hz);
    if (right < 0.08) expect(distance(g.player, intended)).toBeLessThan(0.001);
    return g.player.x - field.x;
  };
  expect(run(0.04, 60)).toBe(0);
  expect(run(0.54, 60) / run(1, 60)).toBeCloseTo(0.5, 2);
  expect(Math.abs(run(1, 30) - run(1, 120))).toBeLessThan(0.2);
  const g = new Game();
  drop(g);
  control(g, 1, 0, 1.2);
  control(g, -1, 0, 2);
  expect(g.player.x).toBeLessThan(field.x);
  while (g.falling && g.touchdownClearance > 0.4) g.tick(1 / 60, -1, 0, false, false);
  const late = { ...g.player };
  expect(g.falling).toBe(true);
  control(g, 1, 0, 2);
  expect(g.flying).toBe(false);
  expect(distance(g.player, late)).toBeLessThan(0.001);
});
test("a wall and unloaded district reject unsafe steering, but a reversal and go-around work", () => {
  const g = new Game();
  g.obstacles.push({ x: field.x + 4, z: field.z, w: 2, d: 120, height: 50 });
  g.canTravel = ({ x }) => x >= field.x - 2;
  drop(g, 0, true);
  control(g, 1, 0, 1.65);
  expect(g.player.x - field.x).toBeGreaterThan(2);
  expect(g.player.x - field.x).toBeLessThan(2.67);
  expect(g.solid(g.player.x, g.player.z, 0.34)).toBe(false);
  control(g, -1, 0, 1.8);
  expect(g.player.x - field.x).toBeGreaterThanOrEqual(-2);
  expect(g.player.x - field.x).toBeLessThan(-1.8);
  g.toggleFlight();
  expect(g.biking && g.flying && !g.falling && !g.canopy).toBe(true);
  expect(g.glideRight).toBe(0);
  g.reset();
  expect(g.glideForward).toBe(0);
});
test("two-foot support follows a pitched roof and stops at the eave", () => {
  const g = new Game();
  g.roofSurface = (x, z) =>
    Math.abs(x - field.x) < 6 && Math.abs(z - field.z) < 9 ? 21 + 0.2 * (x - field.x) : undefined;
  drop(g);
  expect(g.approachingRoof).toBe(true);
  control(g, 1, 0, 15);
  expect(g.onRoof).toBe(true);
  expect(g.player.x - field.x).toBeGreaterThan(5.6);
  expect(g.player.x - field.x).toBeLessThan(5.78);
  expect(g.height).toBeCloseTo(g.roofSurface(g.player.x, g.player.z)!);
  const save = g.snapshot();
  g.restore(save);
  expect(g.onRoof).toBe(true);
});
test("moving over water keeps the watercraft hidden until contact", () => {
  const g = new Game(),
    water = { x: -1300, z: 627 };
  drop(g, 0, false, water);
  control(g, 1, 0, 1.5);
  expect(g.player.x).toBeGreaterThan(water.x + 4);
  expect(g.falling && !g.boating).toBe(true);
  expect(g.snapshot().approachPoint).toBeUndefined();
  control(g, 0, 0, 14);
  expect(g.boating && !g.falling && !g.biking).toBe(true);
});
