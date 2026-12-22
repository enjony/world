import { expect, test } from "bun:test";
import * as T from "three";
import park from "../../../data/survey/park.json" with { type: "json" };
import { findPlace, inside, islandLevel, survey, worldBounds, type Point } from "../src/geography";
import { inPark } from "../src/views";
import { bridgeBlocked, bridgeSurface } from "../src/bridge-plan";
import {
  beds,
  footprints,
  galleryPosts,
  gate,
  gazebos,
  houses,
  islandBlocked,
  lanterns,
  orchard,
  pier,
  pillars,
  rails,
  rectangle,
  reserveIsland,
  routes,
  seats,
} from "../src/island-plan";
import { island } from "../src/island";
import { greenway, trees } from "../src/planting";
import { walkable } from "../src/walking";

function sampleRoute(line: Point[], side: number, check: (x: number, z: number) => void) {
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1]!,
      [u, v] = line[i]!;
    const dx = u - x,
      dz = v - z,
      d = Math.hypot(dx, dz),
      n = Math.ceil(d / 0.23);
    for (let j = 0; j <= n; j++)
      check(x + (dx * j) / n + (side * dz) / d, z + (dz * j) / n - (side * dx) / d);
  }
}

test("the park detail zone includes the playable shore, ramp and bridge stop", () => {
  for (const line of [survey.island, survey.islandRamp]) {
    sampleRoute(line, 0, (x, z) => {
      if (z < worldBounds.minZ || z > worldBounds.maxZ) return;
      if (!inPark({ x, z, yaw: 0, pitch: 0 })) throw Error("Park disappears at " + [x, z]);
    });
  }
  expect(inPark(findPlace("bridge")!)).toBe(true);
  expect(inPark(findPlace("jiangge")!)).toBe(false);
  expect(inPark({ x: -1128, z: -1110, yaw: 1.52, pitch: 0 })).toBe(false);
});

test("the landing, avenue and all park paths stay clear of island obstacles", () => {
  expect(routes.length).toBe(16);
  const spot = findPlace("island")!;
  expect(islandBlocked(spot.x, spot.z)).toBe(false);
  function unobstructed(x: number, z: number) {
    if (islandBlocked(x, z)) throw new Error("Park obstruction at " + [x, z]);
  }
  for (const side of [-2.5, 0, 2.5]) {
    sampleRoute(survey.islandRamp, side, unobstructed);
    sampleRoute(greenway, side, unobstructed);
  }
  for (const [id, , line] of routes) {
    for (const side of [-0.7, 0, 0.7])
      sampleRoute(line, side, (x, z) => {
        unobstructed(x, z);
        if (!reserveIsland(x, z)) throw new Error("Tree space on path " + id + " at " + [x, z]);
      });
  }
  // Include the bridge rails in the check at the oblique landing.
  const nearbyTrees = trees.filter(
    (t) => Math.abs(t.x + 635) < 55 && Math.abs(t.z + 852) < 60 && !reserveIsland(t.x, t.z),
  );
  for (const side of [-1, 0, 1])
    sampleRoute(greenway, side, (x, z) => {
      if (Math.abs(z + 854) > 35) return;
      if (
        bridgeBlocked(x, z) ||
        bridgeSurface(x, z) !== undefined ||
        nearbyTrees.some((t) => Math.hypot(x - t.x, z - t.z) < 0.268 * t.size + 0.256)
      )
        throw new Error("Landing obstruction at " + [x, z]);
    });
});

test("the service lane stops short of the closed ramp rail without moving its surveyed origin", () => {
  const surveyed = park.paths.find(([id]) => id === 1304683695)![2] as Point[];
  const rendered = routes.find(([id]) => id === 1304683695)![2];
  const [x, z] = surveyed[0]!,
    [u, v] = rendered[0]!;
  expect([x, z]).toEqual([-640.2, -853.6]);
  expect(bridgeBlocked(x, z)).toBe(true);
  expect(Math.hypot(u - x, v - z)).toBeCloseTo(1.55, 6);
  expect(rendered.slice(1)).toEqual(surveyed.slice(1));
  expect(walkable(u, v)).toBe(true);
  expect(islandBlocked(u, v)).toBe(false);
});

test("gate, belvederes, pier and timber crossing have open floors and solid supports", () => {
  expect(footprints.length).toBe(9);
  expect(gazebos.length).toBe(3);
  const customs = houses.find((q) => q.id === 1025997507)!;
  expect(-Math.sin(customs.angle)).toBeGreaterThan(0.95);
  expect(customs.height).toBe(10);
  for (const q of [gate, ...gazebos, rectangle(pier)]) {
    expect(islandBlocked(q.x, q.z)).toBe(false);
    expect(reserveIsland(q.x, q.z)).toBe(true);
  }
  const fixed: Point[] = [
    ...orchard,
    ...galleryPosts,
    ...rails.flat(),
    ...[gate, ...gazebos].flatMap(pillars),
    ...[...houses, ...seats, ...beds, ...lanterns].map(({ x, z }): Point => [x, z]),
  ];
  for (const [x, z] of fixed) {
    expect(islandBlocked(x, z)).toBe(true);
    expect(reserveIsland(x, z)).toBe(true);
  }
  expect(islandBlocked(-710, -754)).toBe(true);
  expect(islandBlocked(-714.7, -737.2)).toBe(false);
  expect(islandBlocked(0, 0)).toBe(false);
  expect(reserveIsland(0, 0)).toBe(false);
});

test("park mesh stays inside the shore, has headroom and fits the geometry budget", () => {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const root = island(material, material);
  expect(root.children.length).toBe(2);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (const item of root.children as T.Mesh[]) {
    const geo = item.geometry,
      index = geo.index!,
      p = geo.getAttribute("position");
    expect(index.count / 3).toBeLessThanOrEqual(geo.getAttribute("sway") ? 20000 : 65000);
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i);
      if (!Number.isFinite(a.y) || !inside(a.x, a.z, survey.island) || a.y > islandLevel + 10.15)
        throw new Error("Unexpected park vertex " + a.toArray());
    }
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(p, index.getX(i));
      b.fromBufferAttribute(p, index.getX(i + 1));
      c.fromBufferAttribute(p, index.getX(i + 2));
      if (!(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-16))
        throw new Error("Degenerate face " + i / 3);
    }
    if (!geo.getAttribute("sway")) {
      for (const q of [gate, ...gazebos]) {
        const ray = new T.Raycaster(
          new T.Vector3(q.x, islandLevel + 0.25, q.z),
          new T.Vector3(0, 1, 0),
        );
        const hit = ray.intersectObject(item)[0]!;
        expect(hit.distance).toBeGreaterThan(2.5);
        expect(hit.distance).toBeLessThan(5);
      }
    }
    geo.dispose();
  }
  material.dispose();
});
