import { expect, test } from "bun:test";
import { Scene } from "three";
import { chenWalk } from "../src/pages/home/atlas";
import { Game, distance, stops } from "../src/pages/home/game";
import { tunnelZ } from "../src/pages/home/relief";
import {
  WalkingGuide,
  walkingRoute,
  walkingSurvey,
  walkClear,
} from "../src/pages/home/walking-route";

function settle(nav: WalkingGuide) {
  for (let i = 0; i < 500 && nav.state === "planning"; i++) nav.update();
  expect(nav.state).toBe("ready");
}

test("a direction to the lake clears the parked car without changing the walk or vehicle", () => {
  const g = new Game();
  const state = g.snapshot();
  const plan = walkingSurvey(g);
  expect(walkClear(plan, g.player, g.car, true)).toBe(false);
  const guide = new WalkingGuide(g, 1);
  settle(guide);
  expect(guide.remaining).toBeGreaterThan(g.landmarkDistance(1));
  expect(walkClear(plan, g.player, guide.aim!, true)).toBe(true);
  expect(g.snapshot()).toEqual(state);
  const scene = new Scene();
  guide.project(scene, true);
  const child = scene.getObjectByName("步行导航");
  expect(child?.visible).toBe(true);
  guide.project(scene, false);
  expect(child?.visible).toBe(false);
  guide.project(scene, true);
  expect(scene.children.length).toBe(1);
  const here = { ...g.player };
  g.obstacles.push({ x: here.x + 800, z: here.z + 100, w: 2, d: 4, height: 2 });
  guide.update();
  expect(guide.state).toBe("planning");
  settle(guide);
  guide.dispose();
  expect(scene.children.length).toBe(0);
});

test("a directory pin ends at its own approach without adding a stamp or moving the player", () => {
  const g = new Game();
  const before = g.snapshot();
  const nav = new WalkingGuide(g, chenWalk);
  settle(nav);
  expect(nav.remaining!).toBeGreaterThanOrEqual(distance(g.player, chenWalk) - 0.001);
  expect(g.snapshot()).toEqual(before);
  const near = { x: g.player.x + 3, z: g.player.z };
  const local = new WalkingGuide(g, near);
  settle(local);
  expect(local.aim).toEqual(near);
  expect(local.remaining).toBeCloseTo(3, 4);
});

test("following only steers deliberate forward input and lets the player and camera take over", () => {
  const g = new Game();
  const guide = new WalkingGuide(g, 1);
  settle(guide);
  const origin = { ...g.player };
  expect(guide.steer(0, 1, 1 / 60, false)).toBeUndefined();
  guide.toggleFollow();
  expect(g.player).toEqual(origin);
  expect(guide.steer(0, 0, 1 / 60, false)).toBeUndefined();
  g.view += 1;
  const before = g.view;
  const tilted = guide.steer(0.015, 0.5, 1 / 60, true)!;
  expect(g.view).toBe(before);
  expect(Math.hypot(tilted.x, tilted.y)).toBeCloseTo(Math.hypot(0.015, 0.5), 8);
  expect(Math.atan2(tilted.x, tilted.y)).toBeCloseTo(-1, 8);
  guide.steer(0, 1, 1 / 60, false);
  expect(g.view).toBeLessThan(before);
  expect(before - g.view).toBeLessThan(0.05);
  expect(guide.steer(0.4, 1, 1 / 60, false)).toBeUndefined();
  expect(guide.following).toBe(false);
  guide.toggleFollow();
  g.manualView = 1.8;
  expect(guide.steer(0, 1, 1 / 60, false)).toBeUndefined();
  expect(guide.following).toBe(false);
  guide.toggleFollow();
  expect(guide.steer(0, -1, 1 / 60, false)).toBeUndefined();
  expect(guide.following).toBe(false);
  expect(g.player).toEqual(origin);
});

test("blocked starts have a direct bearing until the player returns to a path", () => {
  const g = new Game();
  g.obstacles = [{ ...g.player, w: 2, d: 2, height: 2 }];
  const guide = new WalkingGuide(g, 1);
  for (let i = 0; i < 500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("direct");
  expect(guide.aim).toBeUndefined();
  g.obstacles = [];
  g.player.x += 14;
  guide.update();
  settle(guide);
  g.player.z += 60;
  guide.update();
  expect(guide.state).toBe("planning");
});

test("a tunnel start exits at a portal, never through a path over the tunnel", () => {
  const g = new Game();
  g.player = { x: 200, z: tunnelZ(200), yaw: 0 };
  expect(g.underground).toBe(true);
  for (const id of [0, 17]) {
    const route = walkingRoute(g, id);
    let value = route.next();
    while (!value.done) value = route.next();
    const first = value.value?.[0];
    expect(first?.x).toBe(id === 0 ? -201 : 808);
    expect(distance(first!, g.subject)).toBeGreaterThan(300);
  }
  expect(walkingRoute(g, stops.length).next().value).toBeUndefined();
});
