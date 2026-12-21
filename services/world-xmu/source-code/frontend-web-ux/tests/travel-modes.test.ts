import { expect, test } from "bun:test";
import { isSaveData } from "../../backend-service/save";
import { Game, distance } from "../src/pages/home/game";
import { tramStops } from "../src/pages/home/tram-ride";
function advance(g: Game, seconds: number, forward = 0, boost = false, lift = 0) {
  for (let t = 0; t < seconds * 60; t++) g.tick(1 / 60, 0, forward, boost, false, lift);
}
test("bike boosts, unfolds wings, restores in flight, lands as a bike or a boat", () => {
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
  expect(h.biking && h.falling).toBe(true);
  advance(h, 1);
  expect(h.canopy).toBe(1);
  advance(h, 4);
  expect(h.biking && !h.flying).toBe(true);
  h.toggleFlight();
  advance(h, 1);
  Object.assign(h.player, { x: -1344, z: 540 });
  h.toggleFlight();
  advance(h, 5);
  expect([h.boating, h.flying, h.biking, h.firstPerson]).toEqual([true, false, false, false]);
  h.toggleFlight();
  expect(h.flying && !h.boating).toBe(true);
});
test("the coastal train can be boarded at either end and always restores at a safe station", () => {
  const g = new Game();
  for (const [i, p] of tramStops.entries()) {
    expect(g.teleport(p, p.yaw)).toBe(true);
    expect(g.atStation).toBe(true);
    g.interact();
    expect(g.tram.active).toBe(true);
    expect(g.toggleFlight()).toContain("电车");
    g.toggleBike();
    expect(g.biking).toBe(false);
    advance(g, 18, 1, true);
    expect(g.tram.progress).toBeGreaterThan(0.3);
    expect(g.height).toBeGreaterThan(16);
    const saved = g.snapshot();
    expect(isSaveData(saved)).toBe(true);
    const h = new Game();
    h.restore(saved);
    expect(h.tram.active).toBe(false);
    expect(distance(p, h.player)).toBeLessThan(0.01);
    advance(g, 22);
    expect(g.tram.active).toBe(false);
    expect(distance(g.player, tramStops[1 - i]!)).toBeLessThan(0.01);
  }
  g.interact();
  g.reset();
  expect(g.tram.active).toBe(false);
});
