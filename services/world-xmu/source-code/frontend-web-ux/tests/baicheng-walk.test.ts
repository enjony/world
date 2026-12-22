import { expect, test } from "bun:test";
import { BaichengWalk, segments, stairs } from "../src/pages/home/baicheng-walk";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { isSaveData } from "../../backend-service/save";
const walk = new BaichengWalk();
const point = (t: number, side = 0) => {
  const u = Math.min(1, Math.max(0, t));
  const tangent = walk.curve.getTangentAt(u);
  const p = walk.curve.getPointAt(u).addScaledVector(tangent, (t - u) * walk.length);
  return { x: p.x - side * tangent.z, z: p.z + side * tangent.x };
};
function start(t: number) {
  const game = new Game();
  game.footbridge = walk;
  const at = point(t);
  Object.assign(game.player, at);
  game.onOverpass = true;
  return game;
}
test("the deck matches the stone treads and the open approaches meet grade at both ends", () => {
  for (const s of [-0.78, 0, 0.78]) {
    let prev = terrainHeight(...coords(point(-0.0001, s)));
    for (let i = 0; i < segments; i++) {
      const t = (i + 0.5) / segments;
      const { x, z } = point(t, s);
      const p = walk.deck(x, z)!;
      const top = i < stairs || i >= segments - stairs ? walk.tread(i) : walk.level(t);
      expect(p.y).toBeCloseTo(top, 3);
      expect(Math.abs(p.y - prev)).toBeLessThan(0.181);
      prev = p.y;
    }
    expect(Math.abs(prev - terrainHeight(...coords(point(1.00001, s))))).toBeLessThan(0.18);
  }
});
function coords(p: { x: number; z: number }): [number, number] {
  return [p.x, p.z];
}
test("the bridge and Huandao Road can share plan coordinates without sharing a floor", () => {
  const g = start(0.5);
  const snapshot = g.snapshot();
  expect(isSaveData(snapshot)).toBe(true);
  expect(g.height).toBeCloseTo(15.3, 2);
  expect(g.toggleBike()).toContain("步行");
  expect(g.biking).toBe(false);
  g.restore({ ...snapshot, onOverpass: undefined });
  expect(g.onFootbridge).toBe(false);
  expect(g.height).toBeLessThan(8);
  expect(g.solid(g.player.x, g.player.z, 1.05)).toBe(false);
  expect(g.toggleFlight()).toContain("桥下");
  expect(g.flying).toBe(false);
  g.restore(snapshot);
  expect(g.onFootbridge).toBe(true);
  expect(g.height).toBeCloseTo(15.3, 2);
  expect(g.toggleFlight()).toContain("喷气");
  g.tick(0.05, 0, 0, false, false);
  expect(g.height).toBeGreaterThan(15.3);
});
test("the viaduct covers the first flight and both rails constrain side movement", () => {
  const g = start(0.07);
  const snapshot = g.snapshot();
  g.restore(snapshot);
  expect(g.onFootbridge).toBe(true);
  g.tick(1 / 60, 0, 0, false, false);
  expect(g.onFootbridge).toBe(true);
  expect(g.toggleFlight()).toContain("桥下");
  expect(g.flying).toBe(false);
  for (const side of [-1, 1]) {
    const g = start(0.5);
    for (let i = 0; i < 30; i++) {
      const p = walk.deck(g.player.x, g.player.z)!;
      g.view = Math.atan2(p.ux, -p.uz);
      g.tick(1 / 30, side, 0, true, false);
      expect(g.onFootbridge).toBe(true);
      expect(g.height).toBeGreaterThan(15);
    }
    const cur = walk.deck(g.player.x, g.player.z)!;
    expect(cur.side * side).toBeCloseTo(0.82, 2);
  }
});

test("a parachute can land on the crest and resume walking without falling through to Huandao Road", () => {
  const at = point(0.5);
  const g = start(0.5);
  g.restore({ ...g.snapshot(), onOverpass: undefined, flightY: 38, biking: true });
  expect(g.toggleFlight()).toContain("桥面");
  for (let i = 0; i < 60; i++) g.tick(1 / 60, 0, 0, false, false);
  expect(g.canopy).toBe(1);
  expect(g.touchdownClearance).toBeCloseTo(g.height - 15.3, 3);
  const saved = g.snapshot();
  expect(isSaveData(saved)).toBe(true);
  g.restore(saved);
  expect(g.snapshot()).toEqual(saved);
  for (let i = 0; i < 600 && g.flying; i++) {
    const last = g.height;
    g.tick(1 / 60, 0, 0, false, false);
    expect(g.height).toBeLessThanOrEqual(last);
    expect(g.height).toBeGreaterThanOrEqual(15.299);
  }
  expect(g.onFootbridge).toBe(true);
  expect(g.biking || g.flying || g.boating).toBe(false);
  expect(g.player.x).toBeCloseTo(at.x, 4);
  expect(g.player.z).toBeCloseTo(at.z, 4);
  expect(g.height).toBeCloseTo(15.3, 3);
  g.restore(g.snapshot());
  const tangent = walk.curve.getTangentAt(0.5);
  g.view = Math.atan2(tangent.x, -tangent.z);
  for (let i = 0; i < 40; i++) g.tick(1 / 60, 0, 1, false, false);
  expect(walk.deck(g.player.x, g.player.z)!.t).toBeGreaterThan(0.53);
  expect(g.onFootbridge).toBe(true);
  g.toggleFlight();
  expect(g.toggleFlight()).toContain("取消");
  expect(g.onFootbridge).toBe(true);
});

test("aiming directly above a railing makes a short glide to the inside of the same tread", () => {
  for (const side of [-1.15, 1.15]) {
    const g = start(0.5),
      p = point(0.5, side);
    g.restore({ ...g.snapshot(), player: { ...p, yaw: 0 }, flightY: 37, onOverpass: undefined });
    expect(g.overBridge).toBe(true);
    g.toggleFlight();
    for (let i = 0; i < 600 && g.falling; i++) g.tick(1 / 60, 0, 0, false, false);
    expect(g.onFootbridge).toBe(true);
    expect(Math.abs(walk.deck(g.player.x, g.player.z)!.side)).toBeLessThanOrEqual(0.82);
    expect(Math.hypot(p.x - g.player.x, p.z - g.player.z)).toBeLessThan(0.8);
  }
});
