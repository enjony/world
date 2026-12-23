import { expect, test } from "bun:test";
import * as T from "three";
import { aisles, basket, gallery, hallBay, stand } from "../src/athletics";
import { activity, courts } from "../src/districts";
import { Finish, Model, readComponents } from "../src/kit";
import { navigation } from "../src/navigation";
import { findPlace } from "../src/places";
import { plantSchedule } from "../src/planting";
import { Explorer } from "../src/player";
import { sports } from "../src/sports";
import {
  passageRoof,
  rearWall,
  roomFace,
  roomRoof,
  serviceRooms,
  westPassage,
} from "../src/grandstand";
import { distance, inverse, local, project, type Pose } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const { plants, obstacles } = plantSchedule(plan);
const nav = navigation(obstacles);
const bytes = await Bun.file(
  new URL("../src/assets/architecture.glb", import.meta.url),
).arrayBuffer();
const model = new Model();
sports(model);
const { root } = model.build(
  await readComponents(bytes),
  new T.MeshBasicMaterial({ side: T.FrontSide }),
);

function surface(f: Pose, x: number, y: number, z: number, dy: number, dz: number, range: number) {
  const p = local(f, x, z);
  const ray = new T.Raycaster(
    new T.Vector3(p.x, y, p.z),
    new T.Vector3(Math.sin(f.yaw) * dz, dy, Math.cos(f.yaw) * dz),
    0,
    range,
  );
  const hit = ray.intersectObject(root, true)[0];
  if (!hit) throw Error("Missing sports surface at " + JSON.stringify({ p, y, dy, dz }));
  return hit;
}

test("three courts in each bank have open gate approaches and clear playing surfaces", () => {
  expect(courts).toHaveLength(4);
  expect(courts.filter((f) => f.basketball)).toHaveLength(2);
  for (const f of courts) {
    expect(f.centers).toHaveLength(3);
    const w = f.width / 2;
    expect(
      plants.some((p) => {
        const q = inverse(f, p);
        return Math.abs(q.x) < w && Math.abs(q.z) < f.depth / 2;
      }),
    ).toBe(false);
    for (const s of [-1, 1]) {
      for (let i = -12; i <= 30; i++) {
        const gate = local(f, s * (w + i * 0.1), 0);
        expect(nav.walk(gate.x, gate.z, 0.46)).toBe(true);
      }
      for (const z of [-2, 2]) {
        const p = local(f, s * w, z);
        expect(nav.walk(p.x, p.z)).toBe(false);
      }
    }
    for (const x of f.centers) {
      const p = local(f, x, 0);
      expect(nav.walk(p.x, p.z)).toBe(f.basketball);
    }
  }
});

test("every rim is centred on its glass board, with headroom below but no landing through the hoop", () => {
  for (const f of courts.filter((c) => c.basketball))
    for (const x of f.centers)
      for (const s of [-1, 1]) {
        const board = s * (f.depth / 2 - basket.board),
          ring = s * (f.depth / 2 - basket.rim);
        const face = surface(f, x + 0.48, 3.421, board - s, 0, s, 1.1);
        if (!(face.object instanceof T.InstancedMesh) || face.instanceId === undefined)
          throw Error("Missing board");
        expect(face.object.geometry.getAttribute("illustration").getW(face.instanceId)).toBe(
          Finish.Glass,
        );
        expect(face.distance).toBeCloseTo(0.975, 2);
        const hoop = surface(f, x + 0.239, 3.6, ring, -1, 0, 1);
        expect(hoop.object.name.startsWith("annulus/")).toBe(true);
        expect(hoop.point.y).toBeCloseTo(basket.height + 0.016, 2);
        for (const z of [board, ring]) {
          const p = local(f, x, z);
          expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
          expect(nav.air(p.x, p.z, 2.9)).toBe(false);
          expect(nav.landing(p.x, p.z, 14)).toBe(false);
        }
        const lamp = local(f, f.width / 2 - 2, s * (f.depth / 2 - 0.08));
        expect(nav.air(lamp.x, lamp.z, 9)).toBe(false);
        expect(nav.air(lamp.x, lamp.z, 10.5)).toBe(true);
      }
});

test("the gallery entrance is accessible under the planted balconies and ends at glass", () => {
  const door = surface(activity, hallBay + 0.43, 1.62, 21.9, 0, -1, 4);
  if (!(door.object instanceof T.InstancedMesh) || door.instanceId === undefined)
    throw Error("Missing door");
  expect(door.object.geometry.getAttribute("illustration").getW(door.instanceId)).toBe(
    Finish.RecessedGlass,
  );
  expect(nav.walk(door.point.x, door.point.z, 0)).toBe(false);
  const approach = local(activity, hallBay, 20.81);
  expect(nav.walk(approach.x, approach.z, 0.46)).toBe(true);
  expect(nav.landing(approach.x, approach.z, 19)).toBe(false);
  for (const y of gallery.levels) {
    const bed = plants.filter(
      (p) =>
        p.type === "bush" &&
        Math.abs(p.y - y - 0.75) < 0.02 &&
        Math.abs(inverse(activity, p).z - gallery.trough) < 0.04,
    );
    expect(bed.length).toBeGreaterThan(45);
  }
});

test("each grandstand aisle has both a roof and a solid soffit above the public steps", () => {
  for (const x of aisles) {
    const above = surface(stand, x, 13, -5.4, -1, 0, 9);
    const below = surface(stand, x, 3, -5.4, 1, 0, 9);
    expect(above.point.y).toBeGreaterThan(below.point.y);
    expect(below.point.y).toBeGreaterThan(6);
    const at = local(stand, x, -5.4);
    expect(nav.walk(at.x, at.z)).toBe(true);
    expect(nav.air(at.x, at.z, above.point.y)).toBe(false);
  }
});

test("the former and current sports bookmarks still reopen walking or cycling saves", () => {
  const visitor = new Explorer(nav, true);
  const stops = [
    { x: 302.109061, z: -56.569596, yaw: 0.069813, pitch: 0.19 },
    { x: 260.97159, z: -28.289391, yaw: -0.127758, pitch: 0.01 },
    findPlace("activity")!.spawn,
    findPlace("courts")!.spawn,
    findPlace("field")!.spawn,
  ];
  for (const p of stops)
    for (const ride of ["walk", "bike"] as const) {
      expect(visitor.restore({ ...p, ride, feet: 0 })).toBe(true);
      expect(visitor.ride).toBe(ride);
    }
});

test("five service rooms project past four clear recesses under the grandstand", () => {
  expect(serviceRooms).toHaveLength(5);
  for (const [i, { x, width }] of serviceRooms.entries()) {
    const mid = x - width / 2 + width / (x === 0 ? 8 : 4);
    const glass = surface(stand, mid + 0.34, 1.62, 7, 0, -1, 3);
    expect(inverse(stand, glass.point).z).toBeCloseTo(roomFace - 0.1615, 2);
    expect(nav.walk(glass.point.x, glass.point.z, 0)).toBe(false);
    const cap = surface(stand, mid, 4, 4.36, -1, 0, 2);
    expect(cap.point.y).toBeCloseTo(roomRoof, 2);
    const eave = local(stand, x, roomFace + 0.37);
    expect(nav.walk(eave.x, eave.z, 0.12)).toBe(true);
    expect(nav.air(eave.x, eave.z, 2.96)).toBe(false);
    const next = serviceRooms[i + 1];
    if (!next) continue;
    const gap = (x + width / 2 + next.x - next.width / 2) / 2;
    const p = local(stand, gap, 4.16);
    expect(nav.walk(p.x, p.z, 0.58)).toBe(true);
    expect(inverse(stand, surface(stand, gap, 1.62, 7, 0, -1, 5).point).z).toBeCloseTo(rearWall, 2);
  }
});

test("the curved west approach clears the rider below a closed roof and blocks descent", () => {
  for (const [i, q] of westPassage.entries()) {
    for (const leg of q.legs) {
      const p = local(stand, leg.x, leg.z);
      expect(nav.walk(p.x, p.z, 0)).toBe(false);
      expect(nav.air(p.x, p.z, 1.6)).toBe(false);
    }
    const next = westPassage[i + 1];
    if (!next) continue;
    const x = (q.frame.x + next.frame.x) / 2,
      z = (q.frame.z + next.frame.z) / 2;
    const top = surface(stand, x, 4.7, z, -1, 0, 2.5);
    const bottom = surface(stand, x, 1.69, z, 1, 0, 2.5);
    expect(top.point.y).toBeCloseTo(passageRoof, 2);
    expect(bottom.point.y).toBeCloseTo(passageRoof - 0.207, 2);
    expect(bottom.point.y).toBeGreaterThan(2.85);
    if (i < 6) expect(nav.air(top.point.x, top.point.z, passageRoof + 0.24)).toBe(true);
    const n = Math.ceil(distance(q.centre, next.centre) / 0.1);
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const p = local(
        stand,
        q.frame.x * (1 - t) + next.frame.x * t,
        q.frame.z * (1 - t) + next.frame.z * t,
      );
      // The final strip is the threshold of the closed side entrance.
      if (distance(p, westPassage.at(-1)!.centre) < 0.82) continue;
      expect(nav.walk(p.x, p.z, 0.58)).toBe(true);
      expect(nav.air(p.x, p.z, 0.42)).toBe(true);
      expect(nav.air(p.x, p.z, 2.82)).toBe(false);
      expect(nav.landing(p.x, p.z, 12)).toBe(false);
    }
  }
  const last = westPassage.at(-1)!.centre;
  expect(nav.walk(last.x, last.z)).toBe(false);
});

test("west support feet follow the surveyed curve with trees outside the canopy", () => {
  const footings = [
    [2439, 2496],
    [2455, 2495],
    [2476, 2492],
    [2496, 2489],
    [2513, 2483],
    [2518, 2478],
  ];
  for (const [i, [u, v]] of footings.entries()) {
    const q = westPassage[i]!,
      leg = q.legs[0]!;
    const p = local(stand, leg.x, leg.z),
      [a, b] = project(p.x, p.z);
    expect(Math.hypot(u! - a, v! - b)).toBeLessThan(3);
    for (const tree of plants)
      if (tree.size > 3 && distance(tree, q.centre) < 10) {
        expect(distance(tree, q.centre)).toBeGreaterThan(q.r + tree.width);
      }
  }
  // The sprint extension remains clear all the way around the end of the stand.
  for (let x = -62; x < -34; x += 0.25) {
    const p = local(stand, x, -19.56);
    expect(nav.walk(p.x, p.z, 0.58)).toBe(true);
  }
});
