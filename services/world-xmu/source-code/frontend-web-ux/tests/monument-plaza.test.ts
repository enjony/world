import { expect, test } from "bun:test";
import { Scene } from "three";
import { chenWalk } from "../src/pages/home/atlas";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { historic } from "../src/pages/home/historic";
import { monumentSites } from "../src/pages/home/nearby";

const center = monumentSites().find((p) => p.name === "chen-jiageng")!;
const radius = (p: { x: number; z: number }) => Math.hypot(p.x - center.x, p.z - center.z);

for (const high of [false, true]) {
  test("铜像花坛沿圆弧阻挡地面行走，保留步道和上空，high=" + high, () => {
    const g = new Game();
    historic(new Campus(new Scene(), g, high));
    for (let i = 0; i < 48; i++) {
      const theta = (i * Math.PI) / 24;
      const at = (r: number) =>
        [center.x + r * Math.cos(theta), center.z + r * Math.sin(theta)] as const;
      expect(g.solid(...at(4.2), 0.34)).toBe(true);
      expect(g.solid(...at(5.15), 0.34)).toBe(false);
      expect(g.solid(...at(3), 0.34, 1.3)).toBe(false);
    }
    expect(g.solid(center.x, center.z, 0.34, 2)).toBe(true);
    expect(g.walkTo(chenWalk, chenWalk.yaw, chenWalk.pitch)).toBe(true);
    expect(radius(g.player)).toBeCloseTo(radius(chenWalk), 2);
    for (let i = 0; i < 100; i++) g.tick(1 / 60, 0, 1, false, false, 0);
    expect(radius(g.player)).toBeGreaterThan(4.5);
    expect(radius(g.player)).toBeLessThan(radius(chenWalk) - 0.2);
    // At the edge of the flowers the statue should still be framed.
    expect(g.pitch).toBe(chenWalk.pitch);
    for (let i = 0; i < 45; i++) g.tick(1 / 60, 1, 0, false, false);
    expect(g.pitch).toBeCloseTo(0.025, 3);
  });
}

test("走近铜像时手动改变视角优先，不能被到达机位重置", () => {
  const g = new Game();
  historic(new Campus(new Scene(), g));
  expect(g.walkTo(chenWalk, chenWalk.yaw, chenWalk.pitch)).toBe(true);
  g.manualView = 1;
  g.pitch = 0.13;
  g.tick(1 / 60, 0, 1, false, false);
  g.manualView = 0;
  for (let i = 0; i < 45; i++) g.tick(1 / 60, 1, 0, false, false);
  expect(g.pitch).toBe(0.13);
});

test("花坛内的旧步行和停车存档移至附近空地，保留打卡记录", () => {
  const g = new Game();
  historic(new Campus(new Scene(), g));
  g.visited.add(4);
  const base = g.snapshot();
  const old = { x: center.x, z: center.z + 3.7, yaw: 0 };
  for (const driving of [false, true]) {
    const saved = { ...base, driving, [driving ? "car" : "player"]: old };
    g.restore(saved);
    expect(g.driving).toBe(driving);
    expect(g.visited.has(4)).toBe(true);
    expect(radius(g.subject)).toBeGreaterThan(4.5);
    expect(radius(g.subject)).toBeLessThan(8);
    if (!driving) expect(g.car).toEqual(base.car);
    const safe = g.snapshot();
    g.restore(safe);
    expect(g.snapshot()).toEqual(safe);
  }
});
