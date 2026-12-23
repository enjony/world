import { expect, test } from "bun:test";
import { FollowCamera } from "../src/follow";
import { navigation } from "../src/navigation";
import { Explorer, idle } from "../src/player";
import { Journal, saveKey, viewKey } from "../src/progress";
import { distance, foyer, start } from "../src/survey";

test("a following camera shortens for a thin obstacle and returns without moving the player", () => {
  const full = navigation();
  const player = new Explorer(full);
  const view = new FollowCamera();
  const pose = player.snapshot();
  const a = view.follow(player, 0, 1.7);
  expect(view.visible).toBeTrue();
  expect(distance(a, player)).toBeGreaterThan(3);
  expect(a.yaw).toBe(player.yaw);
  const obstacle = navigation([{ x: player.x + 0.086, z: player.z + 2.53, r: 0.07 }]);
  player.nav = obstacle;
  const b = view.follow(player, 0.02, 1.7);
  expect(distance(b, player)).toBeLessThan(2.3);
  expect(b.z).toBeLessThan(a.z);
  player.nav = full;
  const c = view.follow(player, 0.04, 1.7);
  expect(c.z).toBeGreaterThan(b.z);
  expect(c.z).toBeLessThan(a.z);
  expect(view.settling).toBeTrue();
  for (let i = 3; i <= 90; i++) view.follow(player, i * 0.02, 1.7);
  expect(view.settling).toBeFalse();
  expect(player.snapshot()).toEqual(pose);
  player.nav = navigation([{ x: player.x, z: player.z + 0.84, r: 0.1 }]);
  expect(view.follow(player, 1.82, 1.7)).toEqual(player.eye);
  expect(view.visible).toBeFalse();
  player.nav = full;
  player.steady = true;
  expect(view.follow(player, 1.84, 1.7)).toEqual(a);
});

test("the follow arm respects A3's sliding glass even where the static mesh has an opening", () => {
  const player = new Explorer(navigation(), true);
  const follow = new FollowCamera();
  player.travel({ x: 0, z: foyer.door + 0.79, pitch: 0.08, yaw: Math.PI });
  expect(player.atDoor).toBeTrue();
  expect(follow.follow(player, 0, 1.5)).toEqual(player.eye);
  player.enter();
  expect(follow.follow(player, 0.1, 1.5).z).toBeLessThan(foyer.door);
  expect(player.z).toBe(foyer.door + 0.79);
});
test("actual ground speed reflects acceleration, reverse, blocking, ascent and stopping", () => {
  const player = new Explorer(navigation());
  const input = { ...idle(), forward: 1 };
  player.cycle();
  expect(player.kmh).toBe(0);
  for (let i = 0; i < 12; i++) player.update(input, 0.1);
  expect(player.kmh).toBe(37);
  expect(player.forwardSpeed).toBeGreaterThan(10);
  player.stop();
  player.update({ ...input, forward: -1 }, 0.1);
  expect(player.kmh).toBeGreaterThan(0);
  expect(player.forwardSpeed).toBeLessThan(0);
  player.travel({ x: 0, z: foyer.door + 0.58, pitch: 0, yaw: 0 });
  for (let i = 0; i < 10; i++) player.update(input, 0.1);
  expect(player.blocked).toBeTrue();
  expect(player.kmh).toBe(0);
  player.travel(start);
  player.flight();
  for (let i = 0; i < 10; i++) player.update(idle(), 0.1);
  expect(player.height).toBeGreaterThan(10);
  expect(player.kmh).toBe(0);
});
test("view preferences never replace a position and unavailable storage is harmless", () => {
  const raw = new Map([[saveKey, "kept"]]);
  const journal = new Journal({
    getItem: (key) => raw.get(key) ?? null,
    setItem: (k, v) => raw.set(k, v),
  });
  expect(journal.thirdPerson).toBeFalse();
  expect(journal.rememberView(true)).toBeTrue();
  expect(journal.thirdPerson).toBeTrue();
  expect(raw.get(saveKey)).toBe("kept");
  raw.set(viewKey, "incompatible");
  expect(journal.thirdPerson).toBeFalse();
  const broken = new Journal({
    getItem() {
      throw Error("no storage");
    },
    setItem() {
      throw Error("unavailable");
    },
  });
  expect(broken.thirdPerson).toBeFalse();
  expect(broken.rememberView(true)).toBeFalse();
});
