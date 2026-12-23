import { expect, test } from "bun:test";
import * as T from "three";
import { exchange, exchangePorch, exchangeTerrace } from "../src/districts";
import { Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { plantSchedule } from "../src/planting";
import { Explorer, idle } from "../src/player";
import { inverse, local, offset, type Pose } from "../src/survey";
import { westernCampus } from "../src/west";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const nav = navigation(plantSchedule(plan).obstacles);
const porch = exchangePorch,
  terrace = exchangeTerrace;

test("the recessed entrance is reachable on foot and by bike, up to the glass", () => {
  for (const ride of ["walk", "bike"]) {
    const player = new Explorer(nav, true);
    player.travel({ ...offset(porch.front, 2.5, 2), pitch: 0 });
    if (ride === "bike") player.cycle();
    const forward = { ...idle(), forward: 1 };
    for (let k = 0; k < 220; k++) player.update(forward, 1 / 60);
    const p = inverse(porch.front, player);
    expect(p.x).toBeCloseTo(2.5, 3);
    expect(p.z).toBeGreaterThan(-porch.setback);
    expect(p.z).toBeLessThan(-porch.setback + 0.65);
  }
});

test("the covered walks exclude every column and still admit a bicycle", () => {
  for (const { front, posts, postZ } of [porch, porch.rear, terrace]) {
    for (const x of posts) {
      const p = local(front, x, postZ);
      expect(nav.walk(p.x, p.z)).toBe(false);
    }
    for (let x = posts[0]!; x <= posts[posts.length - 1]!; x += 0.25) {
      const p = local(front, x, postZ - 1.6);
      expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
      expect(nav.landing(p.x, p.z, 15)).toBe(false);
    }
  }
});

test("the single-sided soffits meet the flight ceiling and both stairs link to their wings", async () => {
  const model = new Model();
  westernCampus(model);
  const bytes = await Bun.file(
    new URL("../src/assets/architecture.glb", import.meta.url),
  ).arrayBuffer();
  const { root } = model.build(
    await readComponents(bytes),
    new T.MeshBasicMaterial({ side: T.FrontSide }),
  );
  function surface(frame: Pose, x: number, z: number, y: number, dir: number) {
    const p = local(frame, x, z);
    const ray = new T.Raycaster(new T.Vector3(p.x, y, p.z), new T.Vector3(0, dir, 0));
    const hit = ray.intersectObject(root, true)[0];
    if (!hit) throw Error("Uncovered bay at " + x + ", " + z);
    return hit.point.y;
  }
  for (const [frame, x, z] of [
    [porch.front, 0, -2],
    [porch.front, 4.1, -2],
    [porch.rear.front, 3, 1],
    [terrace.front, 3, 3],
    [terrace.corner, 2, 10.4],
  ] as const) {
    const p = local(frame, x, z),
      h = surface(frame, x, z, 1, 1);
    expect(h).toBeGreaterThan(5.8);
    expect(nav.air(p.x, p.z, h - 2.05)).toBe(true);
    expect(nav.air(p.x, p.z, h - 1.85)).toBe(false);
  }
  for (const x of [0, 2.5, -2.5])
    expect(Math.abs(surface(porch.front, x, -3.6, 1, -1))).toBeLessThan(0.01);
  for (const x of [-16, 17]) expect(surface(porch.front, x, -4.6, 30, -1)).toBeCloseTo(19.94, 1);
  for (const wing of [exchange[0]!, ...exchange.slice(2)]) {
    const top = surface(wing.front, 0, -7.24, 30, -1);
    const edge = surface(wing.front, 0, -1.34, 30, -1);
    expect(top).toBeGreaterThan(26);
    expect(edge).toBeGreaterThan(20);
    expect(edge).toBeLessThan(22);
  }
});
