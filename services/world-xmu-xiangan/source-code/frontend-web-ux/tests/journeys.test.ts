import { describe, expect, test } from "bun:test";
import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { Run, seconds, isProgress, shuttle, gates } from "../journeys";
import {
  approach,
  landmarks,
  places,
  spawn,
  distance,
  findPlace,
  searchPlaces,
  route,
} from "../places";
import { corridors, walkway } from "../walkways";
import { plan } from "../directions";
import { surface } from "../ground";
import { hallFloor, foyerFloor, indoors } from "../entrance-floor";
import { elevation } from "../elevation";
import { gameGround } from "./ground";

import { beds, benches } from "../obstacles";
import { footpaths } from "../footpaths";
const { ground, raw } = await gameGround();
test("literal public paths, old bookmarks and optional views", () => {
  for (const [path, map, color] of [
    ["/", false, false],
    ["/sky_view", true, false],
    ["/sky_view?mode=sandsandbox", true, true],
    ["/campus", true, true],
    ["/sky-view?mode=whitebox", true, false],
    ["/sky-view?mode=sandbox", true, true],
    ["/sky_view/?mode=sandbox", true, true],
    ["/sky_view?mode=other", true, false],
  ] as const)
    expect(route(new URL(path, "https://example.org"))).toMatchObject({ map, color });
  expect(route(new URL("https://example.org/?view=first&place=library"))).toMatchObject({
    view: "first",
    place: "library",
  });
});
test("distinct identifiers, English aliases and searchable Chinese landmarks", () => {
  expect(new Set(places.map((p) => p.key)).size).toBe(places.length);
  expect(searchPlaces("DeWang")).toContain(landmarks[2]);
  expect(searchPlaces("383086")[0]).toBe(findPlace("library"));
  expect(searchPlaces("楼", "宿舍").every((p) => p.category === "宿舍")).toBe(true);
  expect(searchPlaces("", "宿舍").length).toBeGreaterThan(5);
  expect(findPlace("图书馆不存在")).toBeUndefined();
});
test("no roof or water spawns at any selectable site, all stamp destinations reachable", () => {
  const walkable = (x: number, z: number) => {
    const h = ground(x, z);
    return h != null && Math.abs(h - elevation(x, z)) < 1.6;
  };
  expect(places.length).toBeGreaterThanOrEqual(141);
  for (const p of places) {
    const to = approach(p, walkable);
    expect(to, p.name).toBeDefined();
    expect(walkable(to!.x, to!.z)).toBe(true);
    if (landmarks.includes(p)) expect(to, p.name).toEqual(p.landing);
  }
}, 20000);
test("paved median joins the south plaza across both carriageways", () => {
  for (const x of [-61, -55, -50, -45, -39])
    for (let z = 337; z <= 360; z += 0.25) {
      const h = raw(x, z);
      expect(h).not.toBeNull();
      expect(Math.abs(h! - elevation(x, z) - 0.35)).toBeLessThan(0.04);
    }
});
test("verified corridors fit a walking stride with 45cm turning allowance; shuttle has a clear route", () => {
  for (const line of [...corridors, shuttle])
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        length = distance(a, b),
        dx = b.x - a.x,
        dz = b.z - a.z;
      const steps = Math.ceil(length / 0.31);
      for (const offset of [0, -0.45, 0.45]) {
        let h = ground(a.x, a.z);
        for (let j = 0; j <= steps; j++) {
          const x = a.x + (dx * j) / steps + (offset * dz) / length,
            z = a.z + (dz * j) / steps - (offset * dx) / length;
          const next = ground(x, z);
          if (h == null || next == null || Math.abs(next - h) > 1.04)
            throw Error("Blocked at " + [x, z, h, next]);
          h = next;
        }
      }
    }
}, 30000);
test("route planner covers all 15 stamps from the gate and cancels obsolete plans", async () => {
  for (const place of landmarks) {
    const line = await plan(spawn, place.landing!, ground, () => true);
    expect(line.at(-1), place.name).toMatchObject(place.landing!);
  }
  const line = await walkway(landmarks[2].landing!, landmarks[5].landing!, async () => true);
  expect(line).toContain(landmarks[4].landing!);
  expect(await plan(spawn, landmarks[5].landing!, ground, () => false)).toEqual([]);
}, 20000);
test("shortcut segments avoid an impassable strip", async () => {
  const start = { x: -50, z: 280 },
    end = { x: -50, z: 220 };
  const terrain = (x: number, z: number) =>
    Math.abs(x + 50) < 7 && Math.abs(z - 250) < 4 ? null : elevation(x, z);
  const points = await plan(start, end, terrain, () => true);
  expect(points.length).toBeGreaterThan(1);
  expect(points.at(-1)).toEqual(end);
});
test("the glass door must be open to reach the foyer; furniture blocks walking", () => {
  expect(hallFloor(-67, 138, false)).toBeNull();
  expect(hallFloor(-67, 138, true)).toBe(foyerFloor);
  expect(indoors({ x: -67, z: 131 })).toBe(true);
  expect(hallFloor(-67, 131, true)).toBe(foyerFloor);
  expect(hallFloor(-64, 131, true)).toBeNull();
  expect(hallFloor(-67, 118, true)).toBeUndefined();
});
test("a wall in an adjacent cell shortens the camera arm, a clear reverse pan restores it", () => {
  const wall = new Mesh(new BoxGeometry(1, 7, 10), new MeshBasicMaterial());
  wall.position.set(33, 2, -32);
  const probe = surface(wall);
  const start = new Vector3(30, 2, -30);
  expect(probe.clearance(start, new Vector3(35, 2, -33))).toBeLessThan(3);
  expect(probe.clearance(start, new Vector3(26, 2, -30))).toBe(4);
});
test("the camera stays outside the window recess at Aerospace from either shoulder", () => {
  // Both foot positions are reachable when approaching from the lake. The first
  // puts the centre of the camera just inside a gap between the window frames.
  for (const [x, z] of [
    [-125.022, -226.324],
    [-124.952, -226.44],
  ]) {
    const pivot = new Vector3(x, ground(x, z)! + 1.54, z);
    for (const yaw of [3.145, 3.68]) {
      const back = new Vector3(-Math.sin(yaw), Math.tan(0.118), Math.cos(yaw)).setLength(4.35);
      expect(raw.clearance(pivot, pivot.clone().add(back))).toBeLessThan(1.32);
      expect(raw.clearance(pivot, pivot.clone().sub(back))).toBeCloseTo(4.35);
    }
  }
});
test("a narrow post beside the chase line blocks either side across cell boundaries", () => {
  for (const side of [-1, 1]) {
    const post = new Mesh(new BoxGeometry(0.14, 4, 0.2), new MeshBasicMaterial());
    post.position.set(32 + 0.16 * side, 2, 2);
    const probe = surface(post);
    const from = new Vector3(32 - 0.1 * side, 2, 0);
    expect(probe.clearance(from, from.clone().setZ(4))).toBeCloseTo(1.64);
    expect(probe.clearance(from, from.clone().setZ(-4))).toBe(4);
    expect(probe.clearance(from, from)).toBe(0);
  }
});
describe("checkpoint timing", () => {
  test("only ordered visits count, including after a pause", () => {
    const run = new Run(0);
    expect(run.advance(gates[1], 800)).toBeUndefined();
    expect(run.advance(gates[0], 1200)).toBe("pass");
    expect(run.advance(gates[0], 1210)).toBeUndefined();
    run.pause(1500);
    expect(run.advance(gates[1], 1600)).toBeUndefined();
    run.resume(11500);
    expect(run.advance(gates[1], 12400)).toBe("pass");
    expect(run.advance(gates[2], 22000)).toBe("finish");
    expect(run.elapsed(32000)).toBe(12);
    expect(run.active).toBe(false);
  });
  test("expiry, retry, malformed progress and duplicate stamps", () => {
    expect(new Run(0).advance(gates[0], seconds * 1000)).toBe("expired");
    expect(new Run(0).index).toBe(0);
    const record = { best: 20, stamps: ["gate"], photos: [] };
    expect(isProgress(record)).toBe(true);
    for (const value of [
      null,
      {},
      { ...record, best: Infinity },
      { ...record, stamps: ["gate", "gate"] },
      { ...record, photos: ["invalid"] },
    ])
      expect(isProgress(value)).toBe(false);
  });
});

test("gates and furniture block the walker without removing the pavement", () => {
  for (const p of [...beds, ...benches]) expect(ground(p.x, p.z)).toBeNull();
  expect(ground(-50, 343)).not.toBeNull();
  expect(ground(-50, 310)).not.toBeNull();
  expect(ground(-66.5, 310)).toBeNull();
  expect(ground(-67, 89)).toBeNull();
});
test("both lanes and turnarounds stay on dry, walkable campus surfaces", () => {
  for (const { x, z, u, v, length } of footpaths)
    for (const offset of [-0.64, 0, 0.64]) {
      let prev = ground(x, z);
      for (let d = -0.45; d <= length + 0.45; d += 0.34) {
        const a = x + ((u - x) * d + (v - z) * offset) / length,
          b = z + ((v - z) * d - (u - x) * offset) / length;
        const h = ground(a, b);
        if (
          h == null ||
          Math.abs(h - elevation(a, b)) > 1.6 ||
          prev == null ||
          Math.abs(prev - h) > 0.56
        )
          throw Error("Blocked pedestrian lane at " + [a, b, h]);
        prev = h;
      }
    }
}, 20000);
