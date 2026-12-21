import { expect, test } from "bun:test";
import { Game, type Obstacle } from "../src/pages/home/game";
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
