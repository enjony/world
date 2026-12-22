import { expect, test } from "bun:test";
import { Scene } from "three";
import { canReadInscription, chenWalk } from "../src/pages/home/atlas";
import { chenPlaque } from "../src/pages/home/chen-plaza";
import { Campus } from "../src/pages/home/campus";
import { angleDiff, Game } from "../src/pages/home/game";
import { historic } from "../src/pages/home/historic";
import { monumentSites } from "../src/pages/home/nearby";

const center = monumentSites().find((p) => p.name === "chen-jiageng")!;
const radius = (p: { x: number; z: number }) => Math.hypot(p.x - center.x, p.z - center.z);

test("在铜像前读档，站定可沿花坛骑车，方向键按住时不擅自转向", () => {
  const g = new Game();
  historic(new Campus(new Scene(), g));
  expect(g.walkTo(chenWalk, chenWalk.yaw, chenWalk.pitch)).toBe(true);
  const before = g.snapshot();
  g.restore(before);
  expect(g.framingArrival).toBe(true);
  expect(g.toggleBike(true)).toContain("转向");
  expect(g.snapshot()).toEqual(before);
  g.toggleBike();
  expect(g.biking).toBe(true);
  expect(g.framingArrival).toBe(false);
  expect(g.player.x).toBe(before.player.x);
  expect(g.player.z).toBe(before.player.z);
  expect(g.view).toBe(before.view);
  expect(g.car).toEqual(before.car);
  const { x, z, yaw } = g.player;
  for (const offset of [-0.78, 0, 0.78]) {
    expect(g.clearFootstep(x + offset * Math.sin(yaw), z - offset * Math.cos(yaw))).toBe(true);
  }
  const parked = g.snapshot();
  g.restore(parked);
  expect(g.snapshot()).toEqual(parked);
  g.toggleBike();
  expect(canReadInscription(g)).toBe(true);
  g.restore(before);
  g.busAt = (u, v) => Math.hypot(u - x, v - z) > 0.6;
  expect(g.toggleBike()).toContain("转向");
  expect(g.snapshot()).toEqual(before);
});

test("跟随路线抵达后只转向铜像，原地取景并保留车位", () => {
  const g = new Game();
  const car = { ...g.car };
  expect(canReadInscription(g)).toBe(false);
  const start = { x: chenWalk.x - 0.54, z: chenWalk.z + 0.25 };
  expect(g.walkTo(start, -1.8)).toBe(true);
  expect(canReadInscription(g)).toBe(true);
  g.faceArrival(chenPlaque, chenPlaque.offset, chenWalk.pitch);
  for (let i = 0; i < 190; i++) {
    const before = g.view;
    g.tick(1 / 60, 0, 0, false, false);
    expect(Math.abs(angleDiff(before, g.view))).toBeLessThan(0.045);
  }
  expect(g.player.x).toBeCloseTo(start.x, 5);
  expect(g.player.z).toBeCloseTo(start.z, 5);
  expect(g.view).toBeCloseTo(
    Math.atan2(chenPlaque.x - start.x, start.z - chenPlaque.z) - chenPlaque.offset,
    5,
  );
  expect(g.player.yaw).toBe(g.view);
  expect(g.pitch).toBe(chenWalk.pitch);
  expect(g.car).toEqual(car);
  g.toggleBike();
  expect(canReadInscription(g)).toBe(false);
});

test("转身过程中手动转动镜头或开始走路立即接管视角", () => {
  for (const moving of [true, false]) {
    const g = new Game();
    expect(g.walkTo(chenWalk, -1.8)).toBe(true);
    g.faceArrival(chenPlaque, chenPlaque.offset, chenWalk.pitch);
    g.tick(1 / 60, 0, 0, false, false);
    const view = g.view;
    expect(view).toBeGreaterThan(-1.8);
    if (!moving) g.manualView = 1;
    g.tick(1 / 60, moving ? 1 : 0, 0, false, false);
    g.manualView = 0;
    for (let i = 0; i < 150; i++) g.tick(1 / 60, 0, 0, false, false);
    expect(g.view).toBe(view);
    expect(g.framingArrival).toBe(false);
  }
});

test("步行和冲刺停在不同位置，看向基座正面，读档后保留取景", () => {
  for (const stop of [chenWalk, { x: -988.397, z: -225.815 }, { x: -989.74, z: -226.846 }]) {
    const g = new Game();
    expect(g.walkTo(stop, -0.94)).toBe(true);
    g.faceArrival(chenPlaque, chenPlaque.offset, chenWalk.pitch);
    for (let i = 0; i < 120; i++) g.tick(1 / 60, 0, 0, false, false);
    expect(g.framingArrival).toBe(true);
    expect(g.player.x).toBe(stop.x);
    expect(g.player.z).toBe(stop.z);
    if (stop === chenWalk) expect(g.view).toBeCloseTo(chenWalk.yaw, 6);
    const dx = center.x + Math.sin(center.yaw) * 1.057 - stop.x;
    const dz = center.z + Math.cos(center.yaw) * 1.057 - stop.z;
    expect(Math.atan2(dx, -dz) - g.view).toBeCloseTo(0.247, 3);

    const saved = g.snapshot();
    const resumed = new Game();
    resumed.restore(saved);
    expect(resumed.framingArrival).toBe(true);
    expect(resumed.snapshot()).toEqual(saved);
    resumed.tick(1 / 60, 0, 1, false, false);
    expect(resumed.framingArrival).toBe(true);
    for (let i = 0; i < 55; i++) resumed.tick(1 / 60, 1, 0, false, false);
    expect(resumed.framingArrival).toBe(false);
    expect(resumed.pitch).toBeCloseTo(0.025, 4);

    // Free look, a turn and a change of pitch survive a reload as authored.
    for (const changed of [
      { ...saved, view: saved.view + 0.05 },
      { ...saved, view: 2, player: { ...saved.player, yaw: 2 } },
      { ...saved, pitch: 0.13 },
    ]) {
      resumed.restore(changed);
      expect(resumed.framingArrival).toBe(false);
      expect(resumed.snapshot()).toEqual(changed);
    }
  }
});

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
