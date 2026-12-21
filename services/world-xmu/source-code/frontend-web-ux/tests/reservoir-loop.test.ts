import { expect, test } from "bun:test";
import { directView, dockRequested, viewpointName } from "../src/pages/home/model-transfer";
import { Game, distance } from "../src/pages/home/game";
import { map, span, waterHeight, type Pair } from "../src/pages/home/geography";
import { reservoirCircuit, reservoirLink } from "../src/pages/home/reservoir-loop";
import { dockCameraBlocked, dockPoint, dockHeight } from "../src/pages/home/training-dock";

function start([x, z]: Pair) {
  const game = new Game();
  for (const [, outline] of map.water)
    game.obstacles.push({ ...span(outline), height: 0.01, outline });
  expect(game.teleport({ x, z })).toBe(true);
  expect(game.player).toMatchObject({ x, z });
  return game;
}

function walk(g: Game, [x, z]: Pair) {
  const target = { x, z };
  const length = distance(target, g.player);
  const limit = Math.ceil(length * 32) + 30;
  let max = 0;
  for (let n = 0; n < limit; n++) {
    if (distance(g.player, target) < 0.048) break;
    g.view = Math.atan2(x - g.player.x, g.player.z - z);
    const last = g.height;
    g.tick(1 / 60, 0, 1, false, false);
    max = Math.max(max, Math.abs(last - g.height));
    if (g.boating || g.solid(g.player.x, g.player.z, 0.34))
      throw new Error("Unexpected water or obstacle at " + JSON.stringify(g.player));
  }
  expect(distance(g.player, target), "Walking to " + JSON.stringify(target)).toBeLessThan(0.048);
  return max;
}
function uv(u: number, v: number): Pair {
  const { x, z } = dockPoint(u, v);
  return [x, z];
}

test("the dam, upper gate and existing western footpath form a walkable circuit", () => {
  expect(reservoirCircuit.at(-1)).toEqual(reservoirCircuit[0]!);
  const g = start(reservoirCircuit[0]!);
  let length = 0,
    step = 0;
  for (const [i, p] of reservoirCircuit.slice(1).entries()) {
    length += Math.hypot(p[0] - g.player.x, p[1] - g.player.z);
    const dy = walk(g, p);
    // The original west-bank timber walk has two 10.5 cm sills.
    if (i < reservoirLink.length - 1) expect(dy).toBeLessThan(0.055);
    step = Math.max(step, dy);
  }
  expect(length).toBeGreaterThan(1200);
  expect(length).toBeLessThan(1400);
  expect(step).toBeLessThan(0.11);
});

test("from the gate a walker can enter both rooms and reach the central gangway dry", () => {
  const g = start(uv(-15.76, -7.21));
  const step = walk(g, uv(-8.41, -7.21));
  expect(step).toBeCloseTo(0.145, 3);
  for (const [u, v] of [
    [-8.41, -11.4],
    [-6.08, -11.4],
    [-6.08, -18.75],
    [-6.08, -24.75],
    [-6.08, -18.75],
    [-2.1, -18.75],
    [-0.65, -15.5],
    [-0.65, -6.73],
    [-0.65, -2.1],
  ] as const) {
    expect(walk(g, uv(u, v))).toBeLessThan(0.055);
    expect(waterHeight(g.player.x, g.player.z)).toBeUndefined();
  }
  expect(dockHeight(g.player.x, g.player.z)).toBeCloseTo(0.27, 4);
});

test("the covered entrance has two separate solid returns and independent doors", () => {
  const g = start(uv(-6.08, -18.75));
  for (const v of [-17.65, -19.85]) {
    for (const u of [-8.42, -7.5, -4.71]) {
      const p = dockPoint(u, v);
      expect(g.solid(p.x, p.z, 0.34)).toBe(true);
    }
    const p = dockPoint(-6.08, v);
    expect(g.solid(p.x, p.z, 0.34)).toBe(false);
  }
  for (const v of [-12, -18.75, -23]) {
    const p = dockPoint(-6.08, v);
    expect(g.solid(p.x, p.z, 0.34)).toBe(false);
    expect(dockHeight(p.x, p.z)).toBeCloseTo(0.51, 5);
  }
});

test("direct links from the map and legacy camera names open the same four dock views", () => {
  for (const place of [
    "水上运动中心",
    "思源谷水上运动中心",
    "情人谷水上训练基地",
    "水上训练基地",
    "水上运动基地",
  ]) {
    const search = new URLSearchParams({ place, angle: "3" });
    expect(directView(search)).toBe(true);
    expect(dockRequested(search)).toBe(true);
    expect(viewpointName(search)).toBe("情人谷水上训练基地");
  }
  const paired = new URLSearchParams({ place: "思源谷 · 水上训练基地" });
  expect(viewpointName(paired)).toBe("思源谷 · 水上训练基地");
  expect(dockRequested(paired)).toBe(false);
  expect(directView(paired)).toBe(true);
  expect(directView(new URLSearchParams())).toBe(false);
});

test("the chase camera stays below the roof and on the player side of walls and glazing", () => {
  for (const [u, v, y, blocked] of [
    [-4.2, -15.3, 2.1, true],
    [-4.2, -18.75, 2.1, false],
    [-7.95, -17.65, 2, true],
    [-6.08, -17.65, 2, false],
    [-6.08, -17.65, 2.78, true],
    [-6.08, -23, 3.42, true],
    [-6.08, -23, 5, false],
    [-6.08, -23, 2, false],
    [-15.76, -7.21, 1.8, true],
    [-15.76, -7.21, 4, false],
  ] as const) {
    const p = dockPoint(u, v);
    expect(dockCameraBlocked(p.x, p.z, y)).toBe(blocked);
  }
});
