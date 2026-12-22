import { expect, test } from "bun:test";
import { Game, type Obstacle } from "../src/pages/home/game";
import { map, span } from "../src/pages/home/geography";
import { nearbyObstacles } from "../src/pages/home/obstacle-grid";

test("padded cells retain every possible contact, including negative coordinates and large spans", () => {
  const items: Obstacle[] = [];
  for (let i = -80; i <= 80; i++)
    items.push({ x: i * 17, z: (i % 9) * 32, w: 8, d: 9.5, height: 2 });
  items.push({ x: -24, z: 16, w: 237, d: 135, height: 41 });
  for (const b of items)
    for (const r of [0, 0.16, 0.34, 0.86, 1.05, 6, 8, 12])
      for (const sign of [-1, 1]) {
        const x = b.x + sign * (b.w / 2 + r);
        const z = b.z - sign * (b.d / 2 + r);
        expect(nearbyObstacles(items, x, z, r)).toContain(b);
      }
  expect(nearbyObstacles(items, 0, 0, 0.34).length).toBeLessThan(10);
  expect(nearbyObstacles(items, 0, 0, 12)).toBe(items);
});

test("the district replaces the gate, late furniture extends it, and moving buses stay separate", () => {
  const game = new Game();
  const post = { x: -32, z: -64, w: 0.25, d: 1, height: 3 };
  const probe = () => game.solid(-32.15, -64.2, 0.34, 0.2);
  game.obstacles.push(post);
  expect(probe()).toBe(true);
  game.obstacles = [{ ...post, x: -172 }];
  expect(probe()).toBe(false);
  let drivingPast = true;
  game.busAt = () => drivingPast;
  expect(probe()).toBe(true);
  drivingPast = false;
  expect(probe()).toBe(false);
  game.obstacles.push({ ...post, height: 1 });
  expect(probe()).toBe(true);
  expect(game.solid(-32.15, -64.2, 0.34, 1)).toBe(false);
});

test("one cell includes exactly the same possible collisions after the original box checks", () => {
  const obstacles: Obstacle[] = [];
  const nearby = (x: number, z: number, r: number) => nearbyObstacles(obstacles, x, z, r);
  // Both touching edges and negative cell coordinates are inclusive.
  expect(nearby(-32, 32, 8)).toHaveLength(0);
  obstacles.push({ x: -41, z: 41, w: 2, d: 2, height: 1 });
  expect(nearby(-32, 32, 8)).toContain(obstacles[0]!);
  for (const [, height, outline] of map.buildings)
    obstacles.push({ ...span(outline), height, outline });
  for (const [, outline] of map.water) obstacles.push({ ...span(outline), height: 0.01, outline });
  for (const [i, { x, z, w, d }] of obstacles.entries()) {
    const r = [0, 0.16, 0.86, 1.05, 6, 8, 13][i % 7]!;
    for (const [a, b] of [
      [x, z],
      [x - w / 2 - r, z + d / 2 + r],
      [x + w / 2 + r, z - d / 2 - r],
    ] as const) {
      const touches = (o: Obstacle) =>
        Math.abs(a - o.x) <= o.w / 2 + r && Math.abs(b - o.z) <= o.d / 2 + r;
      expect(nearby(a, b, r).filter(touches)).toEqual(obstacles.filter(touches));
    }
  }
  expect(nearby(-745.8, -510, 1.05).length).toBeLessThan(obstacles.length / 5);
});

test("landing previews follow the staged district, late furniture and current bus positions", () => {
  const game = new Game(),
    staged = new Game();
  const gate = { x: -745, z: -510, w: 2, d: 2, height: 2 };
  const target = { x: gate.x, z: gate.z, yaw: 0.75 };
  const preview = () => game.teleportLanding(target, target.yaw);
  const initial = game.snapshot();
  game.obstacles.push(gate);
  expect(preview()).not.toEqual(target);
  staged.obstacles.push({ ...gate, x: -645 });
  expect(staged.solid(-645, -510, 1)).toBe(true);
  game.obstacles = staged.obstacles;
  expect(game.solid(-645, -510, 1)).toBe(true);
  expect(preview()).toEqual(target);
  let busX = target.x;
  game.busAt = (x, z, r) => Math.hypot(x - busX, z - target.z) < 1 + r;
  expect(preview()).not.toEqual(target);
  busX += 20;
  expect(preview()).toEqual(target);
  game.obstacles.push(gate);
  expect(preview()).not.toEqual(target);
  game.obstacles = [];
  expect(preview()).toEqual(target);
  expect(game.snapshot()).toEqual(initial);
  expect(game.relocations).toBe(0);
});
