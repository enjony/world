import { Mesh, Raycaster, Vector3 } from "three";
import { expect, test } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { surface } from "../play";
const data = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
const { scene } = await new GLTFLoader().parseAsync(data, "");
scene.updateMatrixWorld(true);
const sample = surface(scene);
const height = (x: number, y: number) => sample((x - 500) / 2, (y - 800) / 2);
test("gate opening, posts, lake, bridge and library", () => {
  expect(height(400, 1420)).toBeLessThan(1);
  expect(height(367, 1420)).toBeNull();
  expect(height(300, 610)).toBeNull();
  expect(height(600, 610)).toBeGreaterThan(0);
  expect(height(330, 940)).toBeGreaterThan(40);
});
test("continuous ground from the south gate to the school", () => {
  const path = [
    [400, 1500],
    [400, 1420],
    [369, 1120],
    [447, 1100],
    [450, 790],
    [600, 790],
    [600, 521],
    [625, 404],
    [270, 404],
    [270, 365],
  ];
  let last = 0;
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      [a, b] = path[i];
    const steps = Math.ceil(Math.hypot(a - x, b - y));
    for (let j = 0; j <= steps; j++) {
      const u = x + ((a - x) * j) / steps,
        v = y + ((b - y) * j) / steps;
      const h = height(u, v);
      if (h == null || Math.abs(h - last) > 1.1)
        throw Error("Blocked at " + [u, v, h, last].join(","));
      last = h;
    }
  }
});

test("east entrance and pillars", () => {
  expect(height(1930, 484)).toBeLessThan(1);
  expect(height(1930, 455)).toBeGreaterThan(10);
});
test("east gate and stadium approach via Jingxian Road", () => {
  let last = 0;
  const path = [
    [400, 1500],
    [400, 1420],
    [369, 1120],
    [447, 1100],
    [450, 790],
    [600, 790],
    [940, 802],
    [1370, 805],
    [1298, 640],
    [1298, 484],
    [1930, 484],
    [1600, 484],
    [1600, 210],
    [1630, 210],
  ];
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      [a, b] = path[i];
    const n = Math.ceil(Math.hypot(a - x, b - y));
    for (let j = 0; j <= n; j++) {
      const u = x + ((a - x) * j) / n,
        v = y + ((b - y) * j) / n,
        h = height(u, v);
      if (h == null || Math.abs(h - last) > 1.1)
        throw Error("Blocked at " + [u, v, h, last].join(","));
      last = h;
    }
  }
});

test("raised road markings do not change walking or driving height", () => {
  for (const [x, y, pavement] of [
    [720, 1095, "97a4a2"],
    [1500, 484, "899b9e"],
    [1420, 1295, "899b9e"],
  ] as const) {
    const ray = new Raycaster(
      new Vector3((x - 500) / 2, 140, (y - 800) / 2),
      new Vector3(0, -1, 0),
    );
    const hits = ray.intersectObject(scene, true);
    const top = (name: string) =>
      hits.find(({ object }) => object instanceof Mesh && object.material.name === name)?.point.y;
    const marking = top("fff9db");
    const road = top(pavement);
    if (marking == null || road == null) throw Error(`Missing road layers at ${x},${y}`);
    expect(marking).toBeGreaterThan(road);
    for (const offset of [-2, 0, 2]) expect(height(x, y + offset)).toBeCloseTo(road, 4);
  }
});

test("bridge rails block landing while both sides of the deck remain open", () => {
  for (const y of [555, 570, 613, 650, 671]) {
    for (const x of [585, 615]) expect(height(x, y)).toBeNull();
    for (const x of [588, 600, 612]) expect(height(x, y)).toBeGreaterThan(0);
  }
});

test("indexed surface agrees with full campus rays at cell seams and route obstacles", () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  function compare(x: number, z: number) {
    ray.ray.origin.set(x, 140, z);
    const hit = ray
      .intersectObject(scene, true)
      .find(
        ({ object }) =>
          object instanceof Mesh &&
          !object.name.startsWith("EastLintel") &&
          object.material.name !== "fff9db",
      );
    let expected = null;
    if (
      hit &&
      hit.object instanceof Mesh &&
      hit.object.material.name !== "51baba" &&
      !hit.object.name.startsWith("BridgeRail")
    ) {
      expected = hit.point.y;
      if (hit.object.name.startsWith("XA01") && expected > 10 && Math.abs(z - 310) < 6) {
        expected = [-97, -85.5, -66.5, -34, -15, -3.5].some((post) => Math.abs(x - post) < 3)
          ? null
          : 0.4;
      }
    }
    expect(sample(x, z), "at " + [x, z]).toBe(expected);
  }
  for (let x = -320; x <= 768; x += 32) for (let z = -416; z <= 416; z += 32) compare(x, z);
  for (let i = 0; i < 300; i++) compare(-50 + i * 1.8, 350 - i * 2);
  for (const x of [-97, -66.5, -50, -34, -15]) compare(x, 310);
  for (const x of [42.5, 44, 50, 56, 57.5]) compare(x, -95);
});
