import { expect, test } from "bun:test";
import * as T from "three";
import { ringOf } from "../src/blocks";
import {
  findPlace,
  inside,
  nearLine,
  poseOf,
  survey,
  transform,
  type Point,
  type Pose,
} from "../src/geography";
import {
  gatePosts,
  gates,
  lamps,
  marketBlocked,
  registerShop,
  shopFronts,
} from "../src/market-plan";
import { markets } from "../src/markets";
import { aim, Footprints, grade, move, walkable } from "../src/walking";

const source = new URL("../../../data/survey/buildings.ndjson", import.meta.url);
const buildings = new Footprints();
const rows = (await Bun.file(source).text())
  .trim()
  .split("\n")
  .map((r) => {
    const [, height, , flat] = JSON.parse(r);
    const path = ringOf(flat);
    buildings.add(path);
    return { path, height, low: registerShop(path, height) };
  });

test("respect mapped frontages and existing upper stories when streamed twice", () => {
  const fronts = Array.from(shopFronts());
  expect(rows.filter((f) => f.low)).toHaveLength(62);
  expect(fronts.filter((f) => f.height > 11)).toHaveLength(3);
  expect(fronts.reduce((m, f) => m + f.width, 0)).toBeCloseTo(618.49, 1);
  for (const { path, height } of [...rows].reverse()) registerShop(path, height);
  expect(Array.from(shopFronts())).toEqual(fronts);
  for (const f of fronts) {
    const [x, z] = transform(f.x, f.z, f.angle, 0, f.projection);
    expect(marketBlocked(x, z)).toBe(true);
    const [a, b] = transform(f.x, f.z, f.angle, 0, 1);
    expect(buildings.blocked(a, b)).toBe(false);
  }
  for (const { x, z } of lamps) {
    expect(buildings.blocked(x, z)).toBe(false);
    expect(marketBlocked(x, z)).toBe(true);
  }
});

// Check the actual movement function and the dynamic blockers separately,
// without installing permanent obstacles in the other tests' walking world.
function step(p: Pose, metres: number) {
  const n = Math.ceil(metres / 0.093);
  for (let i = 0; i < n; i++) {
    const prev = grade(p.x, p.z);
    move(p, 1, 0, metres / n);
    if (
      !walkable(p.x, p.z) ||
      marketBlocked(p.x, p.z) ||
      buildings.blocked(p.x, p.z) ||
      Math.abs(grade(p.x, p.z) - prev) > 0.12
    )
      throw Error("Blocked pedestrian at " + JSON.stringify(p));
  }
}
function walk(line: Point[]) {
  const [x, z] = line[0]!;
  const p: Pose = { x, z, yaw: 0, pitch: 0 };
  for (const end of [...line.slice(1), ...line.slice(0, -1).reverse()]) {
    p.yaw = aim(p, end);
    step(p, Math.hypot(end[0] - p.x, end[1] - p.z));
    expect(Math.hypot(end[0] - p.x, end[1] - p.z)).toBeLessThan(0.001);
  }
}

test("Taiping and Pozi remain walkable end to end, in both directions", () => {
  walk(survey.taiping);
  walk(survey.pozi);
});

test("initial walking directions lead through the arch and east along Pozi", () => {
  for (const id of ["taiping", "pozi"]) {
    const start = findPlace(id)!,
      p = poseOf(start);
    step(p, 31);
    expect(Math.hypot(p.x - start.x, p.z - start.z)).toBeCloseTo(31, 4);
  }
});

test("both four-post gateways clear the entire street network", async () => {
  const file = new URL("../../../data/survey/streets.ndjson", import.meta.url);
  const streets = (await Bun.file(file).text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as [number, number, Point[]]);
  for (const gate of gates)
    for (const u of gatePosts)
      for (const v of [-1, 1]) {
        const [x, z] = transform(gate.x, gate.z, gate.angle, u, v);
        expect(streets.some(([, width, line]) => nearLine(x, z, line, width / 2 + 1.35))).toBe(
          false,
        );
        expect(buildings.blocked(x, z)).toBe(false);
      }
});

test("Pozi shop windows project beyond every overlapping tower footprint", () => {
  const towers = rows.filter((r) => r.height > 11);
  for (const f of shopFronts()) {
    if (f.height <= 11) continue;
    const mesh = markets(f).finish("Pozi arcade");
    const normal = new T.Vector3(Math.sin(f.angle), 0, -Math.cos(f.angle));
    for (let i = 1; i < 24; i++) {
      const [x, z] = transform(f.x, f.z, f.angle, f.width * (i / 24 - 0.5), 1.2);
      const ray = new T.Raycaster(new T.Vector3(x, 1.53, z), normal, 0, 1.2);
      const hit = ray.intersectObject(mesh)[0]!;
      expect(hit).toBeDefined();
      expect(towers.some(({ path }) => inside(hit.point.x, hit.point.z, path))).toBe(false);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test("all three openings in each gateway are hollow with solid, colliding piers", () => {
  for (const gate of gates) {
    const work = markets(gate);
    expect(work.signs.filter((s) => s.label === "太平老街")).toHaveLength(2);
    const mesh = work.finish("market test");
    mesh.material.side = T.FrontSide;
    const crosses = (u: number, y: number, dir: number) => {
      const [x, z] = transform(gate.x, gate.z, gate.angle, u, dir * 2);
      const ray = new T.Raycaster(
        new T.Vector3(x, y, z),
        new T.Vector3(dir * Math.sin(gate.angle), 0, -dir * Math.cos(gate.angle)),
        0,
        4,
      );
      return ray.intersectObject(mesh).length > 0;
    };
    for (const dir of [-1, 1]) {
      for (const u of gatePosts) {
        expect(marketBlocked(...transform(gate.x, gate.z, gate.angle, u, 0))).toBe(true);
        expect(crosses(u, 1.64, dir)).toBe(true);
      }
      for (const u of [-4.57, 0, 4.57]) {
        walk([
          transform(gate.x, gate.z, gate.angle, u, -3),
          transform(gate.x, gate.z, gate.angle, u, 3),
        ]);
        expect(crosses(u, 1.64, dir)).toBe(false);
        expect(crosses(u, 4.27, dir)).toBe(true);
      }
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test("nearby stalls keep their triangle budget, distant districts contain no market art", () => {
  for (const [x, z] of [...survey.taiping, ...survey.pozi]) {
    const b = markets({ x, z });
    // Reserve 96 triangles per stepped Sculta arm and two per sign plate.
    expect(b.count + 96 * b.mounts.length + 2 * b.signs.length).toBeLessThan(65000);
  }
  expect(markets(findPlace("jiangge")!).count).toBe(0);
});
