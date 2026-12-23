import { test, expect } from "bun:test";
import * as T from "three";
import { Model, readComponents } from "../src/kit";
import { dining } from "../src/residences";
import {
  d6,
  d6Apron,
  d6Columns,
  d6Entrance,
  local,
  ly3,
  lySteps,
  lyBow,
  lyBeds,
  type Point,
} from "../src/survey";
import { navigation } from "../src/navigation";
import { support } from "../src/landform";
import { canFollow } from "../src/footpath";
import { findPlace } from "../src/places";
import { plantSchedule } from "../src/planting";

const model = new Model();
dining(model);
const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const { root } = model.build(
  await readComponents(bytes),
  new T.MeshBasicMaterial({ side: T.FrontSide }),
);
const nav = navigation(
  plantSchedule(
    await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer(),
  ).obstacles,
);
const down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.5);

function error(p: Point) {
  const y = support(p.x, p.z);
  down.ray.origin.set(p.x, y + 0.3, p.z);
  const hit = down.intersectObject(root, true)[0];
  if (!hit) throw Error("No solid tread at " + JSON.stringify(p));
  return Math.abs(y - hit.point.y);
}

test("the two flights and landing follow the surface of Ling Yun's stone", () => {
  expect(lySteps).toHaveLength(12);
  expect(lySteps[5]!.depth).toBeGreaterThan(1.5);
  expect(lySteps[0]!.z + lySteps[0]!.depth / 2).toBeCloseTo(32.565, 3);
  expect(lySteps.at(-1)!.z + lySteps.at(-1)!.depth / 2).toBeCloseTo(25.98, 3);
  expect(lyBow(0)).toBe(0);
  expect(lyBow(14)).toBeGreaterThan(0.9);
  expect(lyBow(-14)).toBeCloseTo(lyBow(14), 6);
  for (const { z, depth, height } of lySteps)
    for (const x of [-15, -9, -5, 0, 5, 9, 15]) {
      for (const fraction of [0.01, 0.5, 0.99]) {
        const p = local(ly3, x, z + lyBow(x) + (fraction - 0.5) * depth);
        expect(support(p.x, p.z)).toBeCloseTo(height, 5);
        expect(error(p)).toBeLessThan(0.004);
      }
    }
  for (const p of lyBeds) expect(nav.walk(p.x, p.z)).toBe(false);
});

test("Furong's level apron, radial columns and both front walks agree with collision", () => {
  // Check inside each old riser and on the painted verge from 24 directions.
  for (const radius of [26.8, 27.35, 27.9, 28.45, 29, 29.52])
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      const p = local(d6, radius * Math.sin(a), radius * Math.cos(a));
      expect(support(p.x, p.z)).toBeCloseTo(0.115, 5);
      expect(error(p)).toBeLessThan(0.005);
    }
  const { sides, radius } = d6Apron;
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / sides;
    for (const dist of [-0.01, 0.01]) {
      const arm = radius * Math.cos(Math.PI / sides) + dist;
      const p = local(d6, arm * Math.sin(a), arm * Math.cos(a));
      expect(support(p.x, p.z)).toBeCloseTo(dist < 0 ? 0.115 : 0, 5);
      if (dist < 0) expect(error(p)).toBeLessThan(0.005);
    }
  }
  for (const post of d6Columns) {
    expect(nav.walk(post.x, post.z)).toBe(false);
    for (const s of [-1, 1]) {
      const q = local(post, 0, s * post.d * 0.5);
      expect(support(q.x, q.z)).toBeCloseTo(d6Apron.height, 4);
    }
  }
  for (const [code, face, z] of [
    ["LY3", ly3, 21.6],
    ["D6", d6Entrance, 15.7],
  ] as const) {
    const photo = findPlace(code)!.spawn;
    const doors = local(face, 0, z);
    for (const radius of [0.34, 0.46]) {
      expect(canFollow(nav, photo, doors, radius)).toBe(true);
      expect(canFollow(nav, doors, photo, radius)).toBe(true);
    }
  }
});

// Cast against the production, single-sided parts. A solid cylinder behind
// an apparent window or a detached canopy can otherwise pass the walk tests.
function sightline(frame: typeof ly3, x: number, y: number, z: number, dx: number, dz: number) {
  const from = local(frame, x, z),
    to = local(frame, x + dx, z + dz);
  const direction = new T.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
  return new T.Raycaster(
    new T.Vector3(from.x, y, from.z),
    direction,
    0,
    Math.hypot(dx, dz),
  ).intersectObject(root, true)[0];
}

test("Ling Yun's corner lights admit daylight through both returns between brick piers", () => {
  for (const s of [-1, 1]) {
    expect(sightline(ly3, s * 15.1, 7.58, 22, 0, -11)).toBeUndefined();
    expect(sightline(ly3, s * 22, 7.58, 17, -s * 8, 0)).toBeUndefined();
    expect(sightline(ly3, s * 12.45, 7.58, 22, 0, -2)).toBeDefined();
    expect(sightline(ly3, s * 22, 4.45, 21.6, -s * 2, 0)).toBeDefined();
  }
});

test("both sets of closed doors have a clear centre view when the room replaces its shell", () => {
  for (const [name, frame, front, stop] of [
    ["D6", d6Entrance, 15.11, 15.45],
    ["LY3", ly3, 20.81, 21.4],
  ] as const) {
    const point = local(frame, 0, stop);
    const eye = support(point.x, point.z) + 1.69;
    const inside = local(frame, 0, front - 0.1);
    expect(nav.walk(inside.x, inside.z)).toBe(false);
    const shell = root.getObjectByName(name + " shell");
    expect(shell).toBeInstanceOf(T.InstancedMesh);
    for (const x of [-0.51, -0.04, 0, 0.04, 0.51]) {
      const at = local(frame, x, stop);
      const ray = new T.Raycaster(
        new T.Vector3(at.x, eye, at.z),
        new T.Vector3(-Math.sin(frame.yaw), 0, -Math.cos(frame.yaw)),
        0,
        6,
      );
      const hits = ray.intersectObject(root, true);
      expect(hits[0]?.object === shell).toBe(true);
      expect(hits.every((hit) => hit.object === shell)).toBe(true);
    }
  }
});

test("Furong's dining seats are behind the window frame and in front of the recessed core", () => {
  for (const s of [-1, 1]) {
    const seat = sightline(d6Entrance, s * 2.16, 6.14, 22, 0, -6);
    expect(seat?.distance).toBeCloseTo(3.1, 0);
    const room = sightline(d6Entrance, s * 2.16, 7.47, 22, 0, -10);
    expect(room!.distance).toBeGreaterThan(8);
    expect(room!.distance).toBeLessThan(9.4);
  }
});

test("the open centre bay on the Furong terrace has clear sightlines below its beam", () => {
  // At eye height the front of the loggia in panorama 162 is open from
  // jamb to jamb. The opposite windows are set well behind the canopy.
  for (const x of [-4, -2, 0, 2, 4])
    for (const dx of [-1, 0, 1]) {
      const gap = sightline(d6Entrance, x, 13.07, 23, dx, -8);
      expect(gap).toBeUndefined();
      const inside = sightline(d6Entrance, x, 13.07, 23, dx, -12);
      expect(inside?.distance).toBeGreaterThan(8);
      const beam = sightline(d6Entrance, x, 14.83, 23, dx, -6);
      expect(beam?.distance).toBeLessThan(4.5);
    }
  for (const s of [-1, 1]) {
    const jamb = sightline(d6Entrance, s * 5.4, 13.07, 23, 0, -6);
    expect(jamb?.distance).toBeLessThan(4.5);
  }
});

test("Furong's stone bands share a continuous landing across the walking line", () => {
  const y = d6Apron.height;
  function stone(x: number, z: number) {
    const p = local(d6Entrance, x, z);
    down.ray.origin.set(p.x, y + 0.25, p.z);
    const hit = down.intersectObject(root, true)[0]!;
    expect(hit.point.y).toBeCloseTo(y, 4);
    return (hit.object as T.Mesh).geometry.getAttribute("day").getX(hit.face!.a);
  }
  for (const x of [-3.8, 0, 3.8])
    for (let i = 11; i <= 16; i++) {
      const z = i * 1.49;
      expect(stone(x, z + 0.36) - stone(x, z)).toBeGreaterThan(0.3);
    }
});

test("the outer pairs of Furong roof posts meet the canopy and the terrace", () => {
  for (const x of [-10.6, 6.91])
    for (const s of [-1, 1]) {
      const z = s * 23.7;
      const p = local(d6, x + 0.45, z);
      const roof = new T.Raycaster(
        new T.Vector3(p.x, 16.5, p.z),
        new T.Vector3(0, 1, 0),
        0,
        1,
      ).intersectObject(root, true)[0]!;
      const floor = new T.Raycaster(
        new T.Vector3(p.x, 11.5, p.z),
        new T.Vector3(0, -1, 0),
        0,
        1,
      ).intersectObject(root, true)[0]!;
      for (const y of [roof.point.y - 0.02, floor.point.y + 0.02])
        expect(sightline(d6, x + 0.45, y, z, -0.9, 0)).toBeDefined();
    }
});
