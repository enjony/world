import { test, expect } from "bun:test";
import { canonicalPath, render } from "../src/entry-server";
import { distance, Game } from "../src/pages/home/game";

test("sprint caps at 10 m/s on straight and diagonal input, walking remains 4.35 m/s", () => {
  for (const lateral of [0, 1]) {
    const g = new Game();
    g.view = 0;
    for (let i = 0; i < 60; i++) g.tick(1 / 60, lateral, 1, false, false);
    expect(g.speed).toBe(4.35);
    for (let i = 0; i < 60; i++) g.tick(1 / 60, lateral, 1, true, false);
    const start = { ...g.player };
    for (let i = 0; i < 60; i++) g.tick(1 / 60, lateral, 1, true, false);
    expect(g.speed).toBe(10);
    expect(distance(g.player, start)).toBeCloseTo(10, 6);
    for (let i = 0; i < 60; i++) g.tick(1 / 60, lateral, 1, false, false);
    expect(g.speed).toBe(4.35);
  }
});

test("the standalone and shared server homepage routes agree", () => {
  expect(canonicalPath("/")).toBe("/");
  expect(canonicalPath("/index.html")).toBe("/");
  expect(canonicalPath("/other")).toBeNull();
  expect(render({ path: "/", year: 2026 }).html).toContain('id="world"');
  expect(render({ path: null, year: 2026 }).head).toContain("noindex");
});

test("blocked spawn after a map change resets positions and retains stamps", () => {
  const game = new Game();
  game.obstacles.push({ x: -760, z: -514, w: 10, d: 10, height: 10 });
  game.restore({ ...game.snapshot(), visited: [0, 2], car: { x: -760, z: -514, yaw: 0 } });
  expect(game.car).toEqual(new Game().car);
  expect([...game.visited]).toEqual([0, 2]);
});
