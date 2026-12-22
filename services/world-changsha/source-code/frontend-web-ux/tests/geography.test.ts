import { expect, mock, spyOn, test } from "bun:test";
import { resolve } from "node:path";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { compile } from "../../sculta/compile";
import { embedBuilding } from "../../development-automation/assets";
import { ringOf } from "../src/blocks";
import type { Block, Street } from "../src/district-data";
import { gilt, vermilion, walnut } from "../src/eaves";
import {
  inside,
  islandLevel,
  riverLevel,
  survey,
  transform,
  worldBounds,
  type Point,
  type Vec,
} from "../src/geography";
import { tower } from "../src/jiangge";
import { Batch } from "../src/mesh";
import { park } from "../src/park";
import { galleries, gate, halls, west } from "../src/site";
import { horizon, mountain } from "../src/skyline";
import { southHall } from "../src/south-hall";
import { mount, templates } from "../src/stock";
import { land, shore, waterMesh } from "../src/terrain";
import { Footprints, walkable } from "../src/walking";
import type { Fixtures, Piece } from "../src/workshop";

const root = resolve(import.meta.dir, "../../..");
const source = (name: string) => Bun.file(resolve(root, "data/survey", name));
async function rows<T>(name: string): Promise<T[]> {
  return (await source(name + ".ndjson").text())
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
}
const east = await rows<Block>("buildings"),
  western: Block[] = await source("west.json").json();

// Geofabrik Hunan 2026-12-21, sequence 882. The last two columns come from
// independent PROJ WGS84 inverse geodesics (distance * sin(az), -distance * cos(az)).
// The scene instead uses a tangent plane and rounds each component to 0.1 m.
const controls = [
  ["pavilion", 1304229071, 112.9629092, 28.1883047, -14.836562, 16.889339],
  ["gate", 1382705166, 112.9662304, 28.1986171, 311.243357, -1125.961467],
  ["islandRamp", 184970421, 112.9565771, 28.1961754, -636.541052, -855.37877],
  ["eastRamp", 1524178560, 112.9614414, 28.1990298, -158.944492, -1171.694974],
  ["pozi", 544924642, 112.9661605, 28.1939538, 304.393721, -609.162151],
  ["taiping", 445814171, 112.9663065, 28.1988232, 318.714314, -1148.802216],
  ["island", 173270489, 112.959534, 28.203886, -346.198422, -1709.876176],
] as const;

test("the Du Fu origin, shore and streets preserve east-positive X and south-positive Z", () => {
  expect(survey.origin).toEqual([112.9630603, 28.1884571]);
  for (const [field, id, lon, lat, u, v] of controls) {
    const [x, z] = survey[field][0]!;
    expect(survey.ids[field]).toBe(id);
    expect(x).toBeCloseTo((lon - survey.origin[0]!) * survey.factors[0]!, 1);
    expect(z).toBeCloseTo((survey.origin[1]! - lat) * survey.factors[1]!, 1);
    expect(Math.hypot(x - u, z - v)).toBeLessThan(0.1);
  }
  // Independent baselines between OSM nodes (no endpoint used by controls above).
  for (const [[x, z], [u, v], length, azimuth] of [
    [survey.southLanes[0]!, survey.southLanes.at(-1)!, 1305.262146, 92.424086], // 317110875 → 317110876
    [survey.west[14]!, survey.eastRamp[7]!, 1250.352099, 88.112601], // 9303561843 → 13892440038
    [survey.taiping[5]!, survey.pozi[12]!, 463.290227, 203.29469], // 13772616706 → 13772616774
    [survey.islandRamp[1]!, survey.xihu[8]!, 1230.199044, 138.94817], // 12083621949 → 12097223140
  ] as const) {
    expect(Math.abs(Math.hypot(u - x, v - z) - length)).toBeLessThan(0.15);
    const bearing = ((Math.atan2(u - x, z - v) * 180) / Math.PI + 360) % 360;
    expect(Math.abs(bearing - azimuth)).toBeLessThan(0.005);
  }
  // Footprint centroids in the same independent geodesic frame.
  expect(inside(0, 0, survey.pavilion)).toBe(true);
  for (const [model, hull, x, z] of [
    [gate, survey.gate, 317.801872, -1124.858957],
    [halls[0]!, survey.square, 13.570844, 59.917925],
    [halls[1]!, survey.round, 26.775362, -61.279244],
  ] as const) {
    expect(inside(model.x, model.z, hull)).toBe(true);
    expect(Math.hypot(model.x - x, model.z - z)).toBeLessThan(0.055);
  }
});

function area(ring: Point[]) {
  return (
    ring.reduce((sum, [x, z], i) => {
      const [u, v] = ring[(i + 1) % ring.length]!;
      return sum + x * v - u * z;
    }, 0) * 0.5
  );
}

test("all building corners fit the streaming envelopes, dry bank and surveyed height classes", async () => {
  // Bun has no Vite manifest. Import only the spatial queries, without requesting a tile.
  mock.module("virtual:changsha-models", () => ({ default: {} }));
  const { strip, footprints, range } = await import("../src/district-data");
  const { town } = await import("../src/town");
  const material = new T.MeshBasicMaterial();
  const city = town(
    material,
    () => {},
    () => {},
  );
  const shores: Point[][] = [
    [...survey.shore, [3150, 616], [3150, -4426]],
    [...survey.west, [-3500, -2540], [-3500, 592]],
  ];
  const ids = new Set<number>();
  const tally = Array.from({ length: 8 }, () => ({ tag: 0, levels: 0, type: 0 }));
  expect(footprints.length).toBe(7);
  for (const [i, buildings] of [east, western].entries()) {
    for (const [id, height, method, flat] of buildings) {
      const ring = ringOf(flat);
      const band = i === 0 ? strip(ring[0]![1]) : 7;
      if (ids.has(id) || flat.length % 2 || !(height > 0 && height <= 452) || !(area(ring) > 0))
        throw Error("Malformed OSM footprint " + id);
      ids.add(id);
      tally[band]![method]++;
      for (const [x, z] of ring) {
        if (!inside(x, z, shores[i]!)) throw Error("Building over the river " + id);
        if (i === 0 && range(band, { x, z }) !== 0)
          throw Error("Unreachable edge of block " + id + " in band " + band);
        const key = i === 0 ? band : 8;
        if (!city.needed({ x, z, pitch: 0, yaw: 0 }, 42).includes(key))
          throw Error("Missing streaming request for " + id + " in strip " + key);
      }
    }
  }
  // On the bridge, the longer lookahead must reach the western parcels
  // before the immediate request radius does.
  const crossing = { x: -960, z: -1210, yaw: 0, pitch: 0 };
  expect(city.needed(crossing, 42)).not.toContain(8);
  expect(city.needed(crossing, 222)).toContain(8);
  material.dispose();
  expect(tally.map(({ tag, levels, type }) => [tag, levels, type])).toEqual([
    [2, 0, 165],
    [1, 1, 414],
    [13, 1, 300],
    [6, 4, 320],
    [0, 2, 737],
    [1, 0, 436],
    [0, 0, 88],
    [37, 10, 437],
  ]);
  // town skips peaks. The permanent skyline must own all of them, at the same heights.
  expect(await source("peaks.json").json()).toEqual(east.filter(([, height]) => height > 140));
  expect(east.filter(([id]) => id === 527545451 || id === 527545453).map(([, h]) => h)).toEqual([
    315, 452,
  ]);
  const roads = await rows<Street>("streets");
  expect(new Set(roads.map(([id]) => id)).size).toBe(236);
  expect(
    roads.every(
      ([, width, line]) => width > 0 && line.length >= 2 && line.flat().every(Number.isFinite),
    ),
  ).toBe(true);
});

function transect(line: Point[], z: number) {
  const xs: number[] = [];
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1]!,
      [u, v] = line[i]!;
    if (y > z !== v > z) xs.push(x + ((u - x) * (z - y)) / (v - y));
  }
  return xs.sort((a, b) => a - b);
}
const down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.35);
function surface(mesh: T.Mesh, x: number, y: number, z: number) {
  down.ray.origin.set(x, y + 0.11, z);
  return down.intersectObject(mesh, false)[0]?.point.y;
}
test("the rendered water stops on both banks, leaves the island dry and respects the small stone quay", () => {
  const b = new Batch(),
    w = new Batch(),
    mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  land(b);
  waterMesh(w);
  const ground = b.finish("banks", mat),
    water = w.finish("channel", mat);
  const position = water.geometry.getAttribute("position"),
    index = water.geometry.index!;
  const a = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3();
  let squareMetres = 0;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i));
    c.fromBufferAttribute(position, index.getX(i + 1));
    d.fromBufferAttribute(position, index.getX(i + 2));
    squareMetres += c.sub(a).cross(d.sub(a)).length() / 2;
  }
  const channel: Point[] = [...shore, [-134, 2840], [-1610, 2840], ...survey.west, [-774, -3250]];
  expect(
    Math.abs(squareMetres - (Math.abs(area(channel)) - Math.abs(area(survey.island)))),
  ).toBeLessThan(0.25);
  // Cast 6 cm to either side of all four edges, including just before and
  // just after the terrace. Reference intersections use the raw OSM shore.
  for (const z of [
    -1453, -1360, -1155, -808, -693, -454, -135, -71.5, -53, -19.2, -17.75, -11.14, 0.065, 7.4,
    17.72, 18.3, 77.6, 225, 329,
  ]) {
    const eastEdge = Math.abs(z) < 17.96 ? west - 0.25 : transect(survey.shore, z)[0]!;
    const cross = [...transect(survey.west, z), ...transect(survey.island, z), eastEdge];
    expect(cross.length).toBe(4);
    for (const [i, edge] of cross.entries())
      for (const sign of [-1, 1]) {
        const x = edge + 0.06 * sign,
          river = (i % 2 === 0) === (sign === 1);
        const high = surface(ground, x, i === 1 || i === 2 ? islandLevel : 0, z),
          low = surface(water, x, riverLevel, z);
        if ((low !== undefined) !== river || (high === undefined) !== river)
          throw Error("Shore clipping at " + [x, z]);
        if (river) expect(low).toBeCloseTo(-6.3, 4);
      }
  }
  ground.geometry.dispose();
  water.geometry.dispose();
  mat.dispose();
});

// No DOM image decoding in Bun. Geometry, hierarchy and transforms go
// through the runtime Three.js parser. The asset tests cover texture bytes.
const loader = new GLTFLoader().register(() => ({
  name: "geometry-only",
  loadTexture: () => Promise.resolve(new T.Texture()),
}));
async function parse(bytes: Uint8Array) {
  return (await loader.parseAsync(new Uint8Array(bytes).buffer, "")).scene;
}
function dimensions(model: T.Object3D, expected: readonly number[]) {
  const b = new T.Box3().setFromObject(model, true),
    size = b.getSize(new T.Vector3()).toArray();
  expected.forEach((value, i) => expect(size[i]!).toBeCloseTo(value, 5));
  return b;
}

function faces(mesh: T.Mesh) {
  const g = mesh.geometry,
    p = g.getAttribute("position"),
    index = g.index;
  const count = index?.count ?? p.count;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const vertex = (target: T.Vector3, i: number) =>
    target.fromBufferAttribute(p, index?.getX(i) ?? i);
  let collapsed = 0;
  for (let i = 0; i < count; i += 3) {
    vertex(a, i);
    vertex(b, i + 1);
    vertex(c, i + 2);
    const area = b.sub(a).cross(c.sub(a)).length() * 0.5;
    if (!Number.isFinite(area)) throw Error("Non-finite face " + i / 3 + " in " + mesh.name);
    if (area < 1e-11) collapsed++;
  }
  return { total: count / 3, collapsed };
}

test("both roof ridges cover the T-shaped south hall and the stone footings reach the ground", () => {
  const parcel = east.find(([id]) => id === 1548347941)!;
  const shell = southHall(parcel).finish("south wing");
  expect(faces(shell).collapsed).toBe(0);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  function hits(x: number, z: number) {
    ray.ray.origin.set(x, 18, z);
    return ray.intersectObject(shell, false).map((hit) => hit.point.y);
  }
  const corners = ringOf(parcel[3]);
  expect(corners.length).toBe(8);
  for (const [x, z] of corners) {
    const at = hits(x, z);
    expect(at[0]!).toBeGreaterThan(7);
    expect(at.at(-1)!).toBeCloseTo(0, 3);
  }
  expect(hits(-3.55, 85.87)[0]!).toBeCloseTo(12.103, 3);
  expect(hits(-2.78, 100.06)[0]!).toBeCloseTo(11.571, 3);
  // Check that the ridge intersection does not expose the lower flat roof.
  for (let z = 88; z < 100; z += 0.5) expect(hits(-2.7, z)[0]!).toBeGreaterThan(8.6);
  shell.geometry.dispose();
  shell.material.dispose();
});

test("every south hall rafter sits inside both the fascia and the curved purlin", () => {
  const beams = spyOn(Batch.prototype, "beam");
  try {
    const wing = southHall(east.find(([id]) => id === 1548347941)!);
    expect(wing.count).toBeLessThan(39000);
    const members = (color: number, width: number) =>
      beams.mock.calls.filter(([, , w, , tint]) => tint === color && w === width);
    const rafters = members(vermilion, 0.093);
    const fascia = members(vermilion, 0.18);
    const purlins = members(walnut, 0.261);
    expect(rafters).toHaveLength(300);
    expect(purlins).toHaveLength(40);
    // The inscribed cylinder stays inside each rectangular beam even
    // when it slopes. Require real engagement away from the cut ends.
    function seated(p: Vec, supports: typeof fascia) {
      const end = new T.Vector3(...p);
      return supports.some(([a, b, w, h]) => {
        const axis = new T.Line3(new T.Vector3(...a), new T.Vector3(...b));
        const t = axis.closestPointToPointParameter(end, false);
        return (
          t > 0 && t < 1 && axis.at(t, new T.Vector3()).distanceTo(end) < Math.min(w, h) / 2 - 0.003
        );
      });
    }
    for (const [toe, heel] of rafters) {
      expect(seated(toe, fascia)).toBe(true);
      expect(seated(heel, purlins)).toBe(true);
    }
  } finally {
    beams.mockRestore();
  }
});

test("the gallery frames the south hall door and the paving meets its closed threshold", () => {
  const parcel = east.find(([id]) => id === 1548347941)!;
  const shell = southHall(parcel).finish("south wing");
  const footprints = new Footprints();
  footprints.add(ringOf(parcel[3]));
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const garden = park(mat, mat);
  const solids = [shell, garden.children[0]!];
  const path = galleries[0]!;
  const [x, z] = path.at(-1)!,
    [a, b] = path.at(-2)!;
  const angle = Math.atan2(z - b, x - a);
  const ray = new T.Raycaster();
  for (const offset of [-0.091, 0.091]) {
    // The first object visible on each side of the centreline should
    // be a gilded handle, even from behind the final gallery columns.
    const [u, v] = transform(x, z, angle, -2, offset);
    ray.ray.origin.set(u, 1.4, v);
    ray.ray.direction.set(Math.cos(angle), 0, Math.sin(angle));
    const hit = ray.intersectObjects(solids, false)[0]!;
    expect(hit.object === shell).toBe(true);
    const color = new T.Color().fromBufferAttribute(
      shell.geometry.getAttribute("color"),
      hit.face!.a,
    );
    expect(color.getHex()).toBe(gilt);
  }
  ray.ray.direction.set(0, -1, 0);
  for (const offset of [-0.85, 0, 0.85]) {
    for (const along of [0.02, 0.13, 0.24, 0.32, 0.41, 0.49]) {
      const [u, v] = transform(x, z, angle, along, offset);
      ray.ray.origin.set(u, 0.5, v);
      const hit = ray.intersectObjects(solids, false)[0]!;
      const step = along >= 0.41;
      expect(hit.point.y).toBeCloseTo(step ? 0.214 : 0.0455, 4);
      expect(footprints.blocked(u, v)).toBe(step);
      if (!step) expect(walkable(u, v)).toBe(true);
    }
  }
  garden.traverse((q) => {
    if (q instanceof T.Mesh) q.geometry.dispose();
  });
  mat.dispose();
  shell.geometry.dispose();
  shell.material.dispose();
});

test("Yuelu stays beyond the walk and each detailed strip replaces only its own skyline", async () => {
  const grid = await source("yuelu.json").json();
  const ridge = mountain();
  ridge.geometry.computeBoundingBox();
  const box = ridge.geometry.boundingBox!;
  expect(grid.rows.length).toBe(59);
  expect(grid.rows.every((row: number[]) => row.length === 32 && row.every(Number.isFinite))).toBe(
    true,
  );
  expect(grid.datum + riverLevel).toBeCloseTo(26.5, 3);
  expect(faces(ridge)).toEqual({ total: 31 * 58 * 2, collapsed: 0 });
  expect(box.max.x).toBeLessThan(worldBounds.minX);
  expect(box.max.y).toBe(265);
  expect(box.max.x - box.min.x).toBe(31 * 80);
  expect(box.max.z - box.min.z).toBe(58 * 80);
  ridge.geometry.dispose();
  ridge.material.dispose();

  const outlines: number[][][] = await source("outlines.json").json();
  const counts = outlines.map((rows) => rows.length);
  expect(counts).toEqual([12, 8, 25, 12, 10, 14, 6, 0, 189]);
  const root = new T.Group();
  const material = new T.MeshBasicMaterial();
  const replace = horizon(root, material);
  const triangles = () => root.children.reduce((n, item) => n + faces(item as T.Mesh).total, 0);
  let remaining = 276;
  expect(triangles()).toBe(remaining * 12);
  // The street-only index 7 has no silhouettes. Repeated notification
  // after a foreground request overtakes prefetch must be harmless.
  for (const i of [5, 7, 4, 8, 2, 1, 0, 6, 3]) {
    replace(i);
    replace(i);
    remaining -= counts[i]!;
    expect(triangles()).toBe(remaining * 12);
  }
  expect(root.children.length).toBe(0);
  material.dispose();
});

test("four Kenney CC0 buildings fit their actual parcels after mounting, with the same grade and heights", async () => {
  // The originals include coincident triangles. Record effective triangle
  // counts separately so a source update cannot silently lose usable faces.
  const assets = [
    [1557985209, "building_d", [0.84, 1.293, 0.9], 1100, 13],
    [1554824432, "building_k", [2.083588, 1.47, 0.942], 2960, 71],
    [1558235183, "building_skyscraper_a", [1.36, 2.88, 1.36], 1292, 10],
    [1558235184, "building_skyscraper_c", [1.28, 4.08, 1.387891], 1704, 15],
  ] as const;
  const directory = resolve(root, "models/kenney");
  expect(await Bun.file(resolve(directory, "License.txt")).text()).toContain(
    "Creative Commons Zero, CC0",
  );
  expect(templates.size).toBe(assets.length);
  const ground = new Batch();
  land(ground);
  const mesh = ground.finish("dry land");
  for (const [id, key, size, tris, collapsed] of assets) {
    expect(templates.get(id)).toBe(key);
    const row = [...east, ...western].find(([k]) => k === id)!;
    const hull = ringOf(row[3]);
    expect(hull.length).toBe(4);
    const name = key.replaceAll("_", "-");
    const scene = await parse(await embedBuilding(resolve(directory, name + ".glb")));
    const bounds = dimensions(scene, size);
    const original = scene.getObjectByName(name + "_1") as T.Mesh;
    expect(original.isMesh).toBe(true);
    expect(faces(original)).toEqual({ total: tris, collapsed });
    const building = mount(scene, row);
    const world = new T.Box3().setFromObject(building, true);
    expect(world.min.y).toBeCloseTo(0.003, 5);
    expect(world.max.y - world.min.y).toBeCloseTo(row[1], 5);
    // Transform the four local corners instead of measuring the rotated
    // world AABB. Each must match a different OSM corner.
    const available = [...hull];
    for (const x of [bounds.min.x, bounds.max.x])
      for (const z of [bounds.min.z, bounds.max.z]) {
        const q = building.children[0]!.localToWorld(new T.Vector3(x, bounds.min.y, z));
        const match = available.findIndex(([u, v]) => Math.hypot(u - q.x, v - q.z) < 0.12);
        expect(match).toBeGreaterThanOrEqual(0);
        available.splice(match, 1);
        expect(surface(mesh, q.x, q.y, q.z)).toBeCloseTo(0, 2);
      }
    const attached = building.getObjectByName(name + "_1") as T.Mesh;
    const pos = attached.geometry.getAttribute("position"),
      q = new T.Vector3();
    let feet = 0;
    for (let i = 0; i < pos.count; i++) {
      q.fromBufferAttribute(pos, i).applyMatrix4(attached.matrixWorld);
      if (Math.abs(q.y - world.min.y) < 1e-5) feet++;
    }
    expect(feet).toBeGreaterThan(3);
    original.geometry.dispose();
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});

// Keep real, level deck faces for the support probes. A ray through a
// column side or another ornament must not count as support. Indexing
// just these faces also avoids testing the entire roof for every probe.
function decks(shell: T.Mesh, levels: number[]) {
  const pos = shell.geometry.getAttribute("position"),
    ix = shell.geometry.index!;
  const flat: number[] = [];
  for (let i = 0; i < ix.count; i += 3) {
    const a = ix.getX(i),
      b = ix.getX(i + 1),
      c = ix.getX(i + 2),
      y = pos.getY(a);
    if (
      y === pos.getY(b) &&
      y === pos.getY(c) &&
      levels.some((level) => Math.abs(level - y) < 0.03)
    )
      flat.push(a, b, c);
  }
  const geo = new T.BufferGeometry().setAttribute("position", pos);
  geo.setIndex(flat);
  return new T.Mesh(geo, shell.material);
}

test("the Sculta metre kit uses the intended names, Y pivots and supported placements", async () => {
  // Measured width, height and depth in Three.js, base pivot Y, triangle count.
  const expected: Record<Piece, readonly [number, number, number, number, number]> = {
    shaft: [0.19, 0.84, 0.19, 0, 28],
    bud: [0.294, 0.316, 0.279611, 0.79, 240],
    plinth: [0.8, 0.337, 0.8, 0, 320],
    gong: [1.02, 0.366, 0.162, -0.17, 60],
    ang: [1.145, 0.431, 0.156, -0.22, 20],
    tail: [1.151, 1.22, 0.398, 0, 72],
    coin: [0.312, 0.312, 0.057, -0.156, 96],
    bell: [0.332, 0.401, 0.332, 0, 240],
    finial: [0.7, 1.25, 0.7, 0, 336],
  };
  const kit = await parse((await compile()).bytes);
  const names = (Object.keys(expected) as Piece[]).sort();
  const parts: T.Mesh[] = [];
  kit.traverse((item) => {
    if (item instanceof T.Mesh) parts.push(item);
  });
  expect(parts.map((q) => q.name).sort()).toEqual(names);
  for (const part of parts) {
    const [width, height, depth, y, tris] = expected[part.name as Piece];
    const box = dimensions(part, [width, height, depth]);
    expect(box.min.y).toBeCloseTo(y, 5);
    expect(faces(part)).toEqual({ total: tris, collapsed: 0 });
    part.geometry.dispose();
  }
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const groups = [tower().build("Du Fu", mat), park(mat, mat)];
  const used = new Set<Piece>();
  for (const [index, group] of groups.entries()) {
    const shell = group.children[0] as T.Mesh;
    expect(faces(shell).collapsed).toBe(0);
    const { mounts } = group.userData.fixtures as Fixtures;
    for (const m of mounts) {
      used.add(m.part);
      if (!(m.size > 0 && [m.size, m.angle, ...m.p].every(Number.isFinite)))
        throw Error("Invalid mount " + m.part);
    }
    const bases = mounts.filter((q) => q.part === "plinth");
    expect(bases.length).toBe(index === 0 ? 78 : 81);
    const floors = decks(shell, [...new Set(bases.map((q) => q.p[1]))]);
    let shelterPillars = 0;
    for (const {
      p: [x, y, z],
      size,
    } of bases) {
      const shelter =
        index === 1 && halls.some((h) => Math.abs(Math.hypot(x - h.x, z - h.z) - h.r) < 0.001);
      if (shelter) shelterPillars++;
      const check = (u: number, v: number) => {
        const top = surface(floors, u, y, v);
        if (top === undefined || top < y - 0.005 || top > y + 0.025)
          throw Error("Unsupported plinth at " + [u, y, v] + ", deck " + top);
      };
      check(x, z);
      if (shelter)
        for (let k = 0; k < 16; k++) {
          const angle = (k * Math.PI) / 8;
          check(x + 0.4 * size * Math.cos(angle), z + 0.4 * size * Math.sin(angle));
        }
    }
    if (index === 1) expect(shelterPillars).toBe(10);
    floors.geometry.dispose();
    group.traverse((q) => {
      if (q instanceof T.Mesh) q.geometry.dispose();
    });
  }
  expect([...used].sort()).toEqual(names);
  mat.dispose();
});
