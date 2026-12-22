import { afterAll, beforeAll, expect, test } from "bun:test";
import * as T from "three";
import { findPlace, local, museumGate, type Point } from "../src/geography";
import { Glass } from "../src/finishes";
import { museumBuildings, museumPoint as at } from "../src/museum-plan";
import { components, museumShell, roofPlan } from "../src/museum-shell";
import { details } from "../src/museum";
import { Work } from "../src/workshop";
import { distance } from "../src/mesh";

function area(p: Point[]) {
  return Math.abs(T.ShapeUtils.area(p.map((q) => new T.Vector2(...q))));
}

test("the museum gate matches its map corners and independently projected OSM coordinates", () => {
  const ring = museumBuildings.find(([id]) => id === 1498433165)![1];
  const [a, b, c, d] = [0, 3, 9, 8].map((i) => ring[i]!) as [Point, Point, Point, Point];
  const x = (a[0] + b[0] + c[0] + d[0]) / 4,
    z = (a[1] + b[1] + c[1] + d[1]) / 4;
  const yaw = Math.atan2(b[1] - a[1] + d[1] - c[1], b[0] - a[0] + d[0] - c[0]);
  expect(Math.hypot(x - museumGate.x, z - museumGate.z)).toBeLessThan(0.001);
  expect(yaw).toBeCloseTo(museumGate.angle, 6);
  // Four raw OSM node geodesics before planar rounding. See not-code/geography.md.
  expect(Math.hypot(x + 601.164499, z + 1095.625563)).toBeLessThan(0.11);
  expect(Math.abs(360 + (yaw * 180) / Math.PI - 345.263233)).toBeLessThan(0.03);
  const p = findPlace("museum")!;
  expect(Math.abs(local(p.x, p.z, museumGate, yaw)[0])).toBeLessThan(0.01);
});

test("roof folds conserve each surveyed footprint and respect its height interval", () => {
  expect(new Set(components.map(([id]) => id)).size).toBe(239);
  for (const part of components) {
    const [id, ring, top, base, rise] = part;
    const { rims, level } = roofPlan(part);
    expect(rims.length).toBeGreaterThan(0);
    const delta = Math.abs(rims.reduce((sum, p) => sum + area(p), 0) - area(ring));
    if (delta > 0.0001)
      throw Error("Roof coverage at " + id + " changed by " + delta + " square metres");
    const elevations = rims.flat().map(level);
    expect(Math.min(...elevations)).toBeGreaterThanOrEqual(Math.max(base, top - rise) - 0.00001);
    expect(Math.max(...elevations)).toBeLessThanOrEqual(top + 0.00001);
  }
});

const material = new T.MeshBasicMaterial({ side: T.FrontSide });
let model: T.Mesh;
beforeAll(() => {
  const batch = new Work();
  museumShell(batch, true);
  details(batch);
  model = batch.finish("Only the architectural faces", material);
});
afterAll(() => {
  model.geometry.dispose();
  material.dispose();
});
function first(p: Point, y: number, target: Point) {
  const ray = new T.Raycaster(
    new T.Vector3(p[0], y, p[1]),
    new T.Vector3(target[0] - p[0], 0, target[1] - p[1]).normalize(),
  );
  return ray.intersectObject(model)[0]!;
}

test("the central axis is open through the gate and has a recessed circular screen", () => {
  for (const u of [-3.54, 0, 3.54]) {
    expect(first(at(u, 9), 1.615, at(u, -22)).distance).toBeGreaterThan(31);
  }
  const bore = first(at(0.28, -19), 1.407, at(0.28, -27));
  const surround = first(at(1.16, -19), 1.407, at(1.16, -27));
  expect(surround.distance).toBeCloseTo(3.967, 2);
  expect(bore.distance).toBeGreaterThan(surround.distance + 3.6);
  expect(bore.distance).toBeLessThan(8);
  const down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  for (const [v, top] of [
    [0, 8.2],
    [-11, 0.065],
    [-20, 5.65],
  ] as const) {
    const [x, z] = at(0.03, v);
    down.ray.origin.set(x, 25, z);
    expect(Math.abs(down.intersectObject(model)[0]!.point.y - top)).toBeLessThan(0.16);
  }
});

test("the three lanterns have twelve recessed diamond panes on outward facing walls", () => {
  const panels = components.filter(([, , top, , , shape]) => shape === "flat" && top > 16);
  expect(panels).toHaveLength(12);
  for (const [, ring, top, , rise] of panels) {
    const edges = ring
      .map((p, i) => [p, ring[(i + 1) % ring.length]!] as const)
      .sort(([a, b], [c, d]) => distance(c, d) - distance(a, b));
    const mid = ([a, b]: readonly [Point, Point]): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const front = mid(edges[0]!),
      back = mid(edges[1]!);
    const eye: Point = [front[0] * 3 - back[0] * 2, front[1] * 3 - back[1] * 2];
    const centre = top - rise - 1.43;
    const opaque = first(eye, centre + 0.77, back);
    const pane = first(eye, centre, back);
    expect(pane.distance - opaque.distance).toBeGreaterThan(0.2);
    expect(pane.distance - opaque.distance).toBeLessThan(0.56);
    expect(model.geometry.getAttribute("finish").getX(pane.face!.a)).toBe(Glass);
  }
});
