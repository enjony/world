import { test, expect } from "bun:test";
import { canonicalPath, gameTitle, siteOrigin } from "../src/shared/site";
import { distance, Game } from "../src/pages/home/game";

test("sprint caps at 10 m/s on straight and diagonal input, walking remains 4.35 m/s", () => {
  for (const lateral of [0, 1]) {
    const g = new Game();
    // Test flat-ground speed on the level running track.
    Object.assign(g.player, { x: -734, z: 116 });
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

test("only the two homepage paths start the game", () => {
  expect(canonicalPath("/")).toBe("/");
  expect(canonicalPath("/index.html")).toBe("/");
  for (const path of ["/other", "/404.html", "/campus.html", "/api/version"])
    expect(canonicalPath(path)).toBeNull();
});

test("the static entry loads controls and models from JavaScript", async () => {
  const html = await Bun.file(new URL("../index.html", import.meta.url)).text();
  expect(html).toContain("<title>" + gameTitle + "</title>");
  expect(html).toContain('rel="canonical" href="' + siteOrigin + '/"');
  expect(html).toContain('id="startup" role="status"');
  expect(html).toContain('src="/src/entry-client.tsx"');
  expect(html).not.toMatch(/\.glb|\.bin|page-state|id="world"|id="hud"|<!--app-/);
  const missing = await Bun.file(new URL("../404.html", import.meta.url)).text();
  expect(missing).toContain("noindex");
  expect(missing).toContain('href="/"');
  expect(missing).not.toMatch(/<script|\.glb|\.bin/);
});

test("blocked spawn after a map change resets positions and retains stamps", () => {
  const game = new Game();
  game.obstacles.push({ x: -760, z: -514, w: 10, d: 10, height: 10 });
  game.restore({ ...game.snapshot(), visited: [0, 2], car: { x: -760, z: -514, yaw: 0 } });
  expect(game.car).toEqual(new Game().car);
  expect([...game.visited]).toEqual([0, 2]);
});
