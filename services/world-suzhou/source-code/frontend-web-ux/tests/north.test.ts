import { expect, test } from "bun:test";
import * as T from "three";
import { closest, inside } from "../src/geography";
import { Batch } from "../src/mesh";
import { north } from "../src/region/north";
import type { Landmark } from "../src/region/landmark";
import { advance } from "../src/region/navigation";
import { stops } from "../src/region/stops";
import { streets } from "../src/region/streets";
import { range, unpack } from "../src/region/survey";
import { hiddenBuilding, Surface } from "../src/region/surface";

const find = (id: string) => north.find((place) => place.id === id)!;
const clear = (l: Landmark, x: number, z: number) =>
  !l.solid.some(
    (points) =>
      inside(x, z, points) ||
      points.some((a, i) => closest(x, z, a, points[(i + 1) % points.length]!) < 0.3),
  );

function build(l: Landmark, detail: boolean) {
  const b = new Batch();
  b.surface = 11;
  l.draw(b, detail);
  expect(b.surface).toBe(11);
  return b.finish(l.name);
}

function probe(l: Landmark, metres: number) {
  const [x, z, a] = l.spawn;
  const dir = new T.Vector3(Math.sin(a), 0, -Math.cos(a));
  for (let i = 0; i <= Math.round(metres * 5); i++) {
    if (!clear(l, x + (dir.x * i) / 5, z + (dir.z * i) / 5))
      throw Error(l.name + " blocks its approach at " + i / 5 + " m");
  }
  const mesh = build(l, true);
  const ray = new T.Raycaster(new T.Vector3(x, 1.62, z), dir, 0, 200);
  const hit = ray.intersectObject(mesh)[0];
  expect(hit?.distance ?? Infinity).toBeGreaterThan(metres);
  mesh.geometry.dispose();
  mesh.material.dispose();
  return hit?.distance ?? Infinity;
}

for (const landmark of north)
  test(landmark.name + " has finite, grounded geometry in both levels of detail", () => {
    const counts: number[] = [];
    for (const detail of [false, true]) {
      const mesh = build(landmark, detail);
      const g = mesh.geometry;
      const vertices = g.getAttribute("position"),
        normals = g.getAttribute("normal");
      const bounds = new T.Box3().setFromObject(mesh, true);
      expect(bounds.min.y).toBeCloseTo(0, 3);
      expect(bounds.max.y).toBeGreaterThan(20);
      for (let i = 0; i < vertices.count; i++) {
        const r = Math.hypot(vertices.getX(i) - landmark.x, vertices.getZ(i) - landmark.z);
        const n = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
        if (!(r <= landmark.radius && Math.abs(n - 1) < 1e-5))
          throw Error(landmark.name + " bad vertex " + i);
      }
      counts.push(g.getIndex()!.count / 3);
      g.dispose();
      mesh.material.dispose();
    }
    expect(counts[0]).toBeLessThan(2600);
    expect(counts[1]).toBeGreaterThan(counts[0]!);
    expect(counts[1]).toBeLessThan(25000);
  });

test("the south plaza, extension and original Suzhou North concourse have a straight open route", () => {
  const station = find("suzhou-north");
  expect(station.exclude.some((p) => inside(845.8, -12047, p))).toBe(true);
  expect(probe(station, 182)).toBe(Infinity);
});

test("the museum uses all ten disjoint pavilions and preserves the entry reveal and covered lane", () => {
  const west = find("museum-west");
  expect(west.exclude).toHaveLength(10);
  expect(probe(west, 37.2)).toBeCloseTo(37.92, 1);
  expect(clear(west, -8164, 2583)).toBe(false);
  // Between the eastern pair of exhibition halls and below the glass connector.
  for (let x = -8199; x < -8153; x += 0.5) expect(clear(west, x, 2598.9)).toBe(true);
});

test("the Gusu pagoda rises 48 m and leans north-east above a closed octagonal base", () => {
  const tiger = find("tiger-hill");
  expect(tiger.solid[0]).toHaveLength(8);
  expect(probe(tiger, 44)).toBeLessThan(49);
  const mesh = build(tiger, false);
  const p = mesh.geometry.getAttribute("position");
  const cap = new T.Box3();
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 47.99) cap.expandByPoint(new T.Vector3().fromBufferAttribute(p, i));
  const apex = cap.getCenter(new T.Vector3());
  expect(apex.y).toBeCloseTo(48, 2);
  expect(apex.x).toBeGreaterThan(tiger.x);
  expect(apex.z).toBeLessThan(tiger.z);
  expect(Math.hypot(apex.x - tiger.x, apex.z - tiger.z)).toBeCloseTo(2.8, 1);
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test("the published headings avoid adjacent buildings, canals and generated rail piers", async () => {
  const data = await Bun.file(
    new URL("../../../data/survey/region/blocks.suz", import.meta.url),
  ).arrayBuffer();
  for (const [id, district, distance, removed] of [
    ["suzhou-north", "相城区", 182, 1],
    ["museum-west", "虎丘区", 37.2, 10],
    ["tiger-hill", "姑苏区", 44, 1],
  ] as const) {
    const site = find(id);
    const [x, z, yaw, pitch] = site.spawn;
    expect(stops.find((place) => place.id === id)).toMatchObject({ x, z, yaw, pitch, district });
    const cells = range(x, z, 270).map((key) => unpack(data, key));
    const surface = new Surface(cells, [site]);
    expect(surface.district(site.x, site.z)).toBe(district);
    expect(surface.district(x, z)).toBe(district);
    expect(cells.flatMap((c) => c.buildings.filter((b) => hiddenBuilding(b, [site])))).toHaveLength(
      removed,
    );
    const pose = { x, z, yaw, pitch };
    advance(surface, pose, 1, 0, distance);
    expect(pose.x).toBeCloseTo(x + Math.sin(yaw) * distance, 4);
    expect(pose.z).toBeCloseTo(z - Math.cos(yaw) * distance, 4);
    if (id !== "suzhou-north") continue;
    // Collision permits walking beneath a viaduct. Check its actual piers too.
    const deck = new Batch(),
      ground = new Batch();
    for (const c of cells) streets(ground, deck, c, "walk");
    const mesh = deck.finish("track supports");
    for (const lateral of [-0.3, 0, 0.3]) {
      const eye = new T.Vector3(x + lateral * Math.cos(yaw), 1.62, z + lateral * Math.sin(yaw));
      const ray = new T.Raycaster(
        eye,
        new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)),
        0,
        distance,
      );
      expect(ray.intersectObject(mesh)).toHaveLength(0);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});
