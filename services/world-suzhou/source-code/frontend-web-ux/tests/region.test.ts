import { expect, test, beforeAll } from "bun:test";
import { fileURLToPath } from "node:url";
import { surveyFiles } from "../../development-automation/region-assets";
import { bank, places, poseOf, worldBounds, type Pose, type Point } from "../src/geography";
import { grade, walkable } from "../src/walking";
import { fixtures } from "../src/region/gate-courts";
import { westEntry } from "../src/region/gate-axis";
import { gate, onSite, quay, solid } from "../src/region/gate-plan";
import { gateAxis, gateSide, navigationStops, stopAt } from "../src/region/stops";
import { insideCourt } from "../src/region/courts";
import { advance } from "../src/region/navigation";
import { sites } from "../src/region/sites";
import { allPlaces, inTown, lookup, regions, selectDestination, stops } from "../src/region/stops";
import { Surface, links, rise, roadLevel } from "../src/region/surface";
import { decode, unpack, range, slot, districtNames, type Cell } from "../src/region/survey";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const cells = new Map<number, Cell>();
let models: Awaited<ReturnType<typeof sites>>;
const around = (x: number, z: number, r = 975) =>
  new Surface(
    range(x, z, r)
      .map((id) => cells.get(id))
      .filter((c): c is Cell => !!c),
    models,
  );
beforeAll(async () => {
  const { index, files } = surveyFiles(root, "blocks");
  for (const [ids, [url]] of index) {
    const buffer = Uint8Array.from(files.get(url)!).buffer;
    for (const id of ids) cells.set(id, unpack(buffer, id));
  }
  models = await sites(0, 0, 70000);
}, 30000);

test("all survey layers round-trip with distinct cache URLs, cells and source counts", () => {
  for (const layer of ["overview", "horizon", "blocks"] as const) {
    const { files, source } = surveyFiles(root, layer);
    expect(Buffer.concat([...files.values()]).equals(source)).toBe(true);
    expect([...files.values()].every((bytes) => bytes.length > 0 && bytes.length < 100000)).toBe(
      true,
    );
    expect([...files.keys()].every((name) => /[-][\da-f]{8}\.bin$/.test(name))).toBe(true);
    if (layer === "overview") {
      expect(
        decode(source)
          .districts.map((d) => d.name)
          .sort(),
      ).toEqual([...districtNames].sort());
      expect(() => decode(source.subarray(0, 100))).toThrow();
    }
  }
  let mapped = 0,
    estimated = 0,
    hills = 0,
    holes = 0;
  for (const cell of cells.values()) {
    if (!cell.districts.length) throw Error("No boundary polygons in " + cell.id);
    if (cell.relief) hills++;
    for (const b of cell.buildings) {
      if (!Number.isFinite(b.x) || !Number.isFinite(b.z) || !(b.height > 0) || b.path.length < 3)
        throw Error("Bad building " + cell.id);
      if (b.estimated) estimated++;
      else {
        mapped++;
        holes += b.holes.length;
      }
    }
  }
  expect({ cells: cells.size, mapped, estimated, hills, holes }).toEqual({
    cells: 1200,
    mapped: 36525,
    estimated: 142649,
    hills: 151,
    holes: 252,
  });
}, 30000);

test("all 37 arrivals have unique deep links and each district is playable", () => {
  expect(allPlaces.length).toBe(37);
  expect(new Set(allPlaces.map((p) => p.id)).size).toBe(allPlaces.length);
  expect(places.every(inTown)).toBe(true);
  expect(models.length).toBe(13);
  expect(regions.map((r) => r.name)).toEqual([...districtNames]);
  for (const name of districtNames) {
    expect(stops.filter((s) => s.district === name).length).toBeGreaterThanOrEqual(4);
    expect(models.some((m) => lookup(m.id)?.district === name)).toBe(true);
  }
  for (const s of stops) {
    expect(selectDestination("?place=" + encodeURIComponent(s.name))).toBe(s);
    expect(inTown(s)).toBe(false);
    const ground = around(s.x, s.z);
    expect(ground.district(s.x, s.z)).toBe(s.district);
    expect(ground.walkable(s.x, s.z)).toBe(true);
    const p = poseOf(s);
    advance(ground, p, 1, 0, 5);
    expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeCloseTo(5, 3);
    expect(ground.walkable(p.x, p.z, p.under)).toBe(true);
  }
  for (const m of models.filter((m) =>
    ["orient", "yan", "scac", "bay", "tiger-hill"].includes(m.id),
  )) {
    const [x, z, yaw] = m.spawn;
    expect(insideCourt(m, x + 13 * Math.sin(yaw), z - 13 * Math.cos(yaw))).toBe(true);
  }
}, 15000);

test("the east gate axis is open on foot to Xingguang Street, and the west plaza leads to the recessed entrance", () => {
  const site = models.find((m) => m.id === "orient")!;
  expect(gate).toEqual(gateAxis);
  const a = around(gate.x, gate.z);
  expect(new Set(navigationStops.map((s) => s.id)).size).toBe(allPlaces.length);
  for (const [side, distance] of [
    ["east", 370],
    ["west", 304 - westEntry - 2],
  ] as const) {
    const arrival = selectDestination("?place=orient&side=" + side)!;
    expect(arrival.id).toBe("orient");
    const p = poseOf(arrival);
    expect(a.walkable(p.x, p.z)).toBe(true);
    expect(gateSide(p)).toBe(side);
    advance(a, p, 1, 0, 13);
    expect(insideCourt(site, p.x, p.z)).toBeTrue();
    advance(a, p, 1, 0, distance - 13);
    expect(Math.hypot(arrival.x - p.x, arrival.z - p.z)).toBeCloseTo(distance, 2);
    expect(gateSide(p)).toBe(side);
    expect(stopAt(p)?.id).toBe("orient");
    expect(a.walkable(p.x, p.z)).toBeTrue();
    expect(a.walkable(p.x + 3 * Math.sin(p.yaw), p.z - 3 * Math.cos(p.yaw))).toBeFalse();
  }
  const before = new Surface([...a.cells.values()], [{ ...site, solid }]);
  for (const ring of fixtures) {
    const x = (ring[0]![0] + ring[2]![0]) / 2,
      z = (ring[0]![1] + ring[2]![1]) / 2;
    expect(before.walkable(x, z)).toBeTrue();
    expect(before.grade(x, z)).toBeLessThan(0.058);
    expect(ring.every((point) => before.walkable(...point))).toBeTrue();
    expect(a.walkable(x, z)).toBeFalse();
  }
  expect(a.sample(...onSite(0, 70)).name).toBe("星光街");
  expect(a.sample(...onSite(0, -110)).name).toBe("星港街");
  expect(a.sample(...onSite(0, -312)).wet).toBe(true);
});

test("both waterfront blocks are solid and leave the lakeside promenade and cross path open", () => {
  const site = models.find((m) => m.id === "orient")!;
  const area = around(gate.x, gate.z);
  const pass = (a: Point, b: Point) => {
    const [x, z] = onSite(...a),
      [u, v] = onSite(...b);
    const pose = { x, z, yaw: Math.atan2(u - x, z - v), pitch: 0 };
    expect(area.walkable(x, z)).toBeTrue();
    const length = Math.hypot(u - x, v - z);
    advance(area, pose, 1, 0, length);
    expect(Math.hypot(pose.x - u, pose.z - v)).toBeLessThan(0.02);
    advance(area, pose, -1, 0, length);
    expect(Math.hypot(pose.x - x, pose.z - z)).toBeLessThan(0.02);
  };
  const arrival = selectDestination("?place=orient&side=quay")!;
  expect(gateSide(arrival)).toBe("quay");
  expect(area.walkable(arrival.x, arrival.z)).toBeTrue();
  expect(Math.hypot(arrival.x - 4723.2, arrival.z + 349.59)).toBeLessThan(0.02);
  const walk = poseOf(arrival);
  advance(area, walk, 1, 0, 97);
  expect(Math.hypot(walk.x - arrival.x, walk.z - arrival.z)).toBeCloseTo(97, 2);
  expect(stopAt(walk)?.id).toBe("orient");
  pass(quay(-59, 206), quay(-59, 491));
  pass(quay(-59, 382), quay(18, 382));
  for (const [u, v] of [
    [114.17, -264.5],
    [198.28, -411.47],
    [206.8, -182.4],
  ] as Point[]) {
    const a = area.sample(...onSite(u, v));
    expect(a.landmark).toBe(site);
    expect(a.building).toBeUndefined();
    expect(a.clear).toBe(false);
  }
});

test("cross the park boundary under the viaduct without jumping onto it, then return", () => {
  const p = poseOf(lookup("ganjiang")!);
  const a = around(p.x, p.z);
  let under = 0;
  for (const forward of [1, -1]) {
    for (let i = 0; i < 60; i++) {
      advance(a, p, forward, 0, 1);
      if (p.under) {
        under++;
        expect(a.grade(p.x, p.z)).toBeGreaterThan(3);
      }
      expect(a.grade(p.x, p.z, p.under)).toBeLessThan(0.16);
      expect(a.walkable(p.x, p.z, p.under)).toBe(true);
    }
    expect(a.district(p.x, p.z)).toBe(forward === 1 ? "苏州工业园区" : "姑苏区");
  }
  expect(under).toBeGreaterThan(30);
  const pier: [number, number] = [1479, 72.92];
  expect(a.sample(...pier, true).pier).toBe(true);
  expect(a.walkable(...pier, true)).toBe(false);
  expect(a.walkable(...pier)).toBe(true);
});

test("Baodai Bridge is walkable from either bank through the turn and the crown is a landing", () => {
  const start = lookup("baodai")!;
  const a = around(start.x, start.z);
  const way = cells
    .get(slot(start.x, start.z))!
    .ways.find((w) => w.name === "宝带桥" && w.span > 300)!;
  const p: Pose = poseOf(start);
  function walkTo([x, z]: Point) {
    p.yaw = Math.atan2(x - p.x, p.z - z);
    advance(a, p, 1, 0, Math.hypot(x - p.x, z - p.z));
    expect(Math.hypot(x - p.x, z - p.z)).toBeLessThan(0.05);
    expect(p.under).toBeUndefined();
  }
  const first = links(way)[0]!,
    last = links(way).at(-1)!;
  const crown = way.span / 2;
  const x = first.a[0] + ((first.b[0] - first.a[0]) * crown) / first.length;
  const z = first.a[1] + ((first.b[1] - first.a[1]) * crown) / first.length;
  expect(a.walkable(x, z)).toBe(true);
  expect(a.grade(x, z)).toBeCloseTo(roadLevel(way) + rise(way, crown), 4);
  expect(a.grade(x, z)).toBeGreaterThan(2.8);
  expect(a.walkable(x + 1.96, z)).toBe(false);
  expect(a.sample(x + 15, z).wet).toBe(true);
  walkTo(first.a);
  for (const e of links(way)) walkTo(e.b);
  expect(a.grade(...last.b)).toBeLessThan(0.15);
  for (const e of links(way).reverse()) walkTo(e.a);
  expect(a.grade(...first.a)).toBeLessThan(0.15);
});

test("the Pingjiang towpath crosses the legacy boundary both ways", () => {
  const z = worldBounds.maxZ;
  const p = { x: bank(z - 5).road, z: z - 5, yaw: 0, pitch: 0 };
  const a = around(p.x, p.z);
  const surface = {
    grade: (x: number, z: number) => (inTown({ x, z }) ? grade(x, z) : a.grade(x, z)),
    walkable: (x: number, z: number) => (inTown({ x, z }) ? walkable(x, z) : a.walkable(x, z)),
  };
  for (const forward of [1, -1]) {
    for (let i = 0; i < 10; i++) {
      const x = bank(p.z + forward).road;
      p.yaw = Math.atan2(x - p.x, -forward);
      advance(surface, p, 1, 0, Math.hypot(x - p.x, 1));
    }
    expect(inTown(p)).toBe(forward < 0);
    expect(p.z).toBeCloseTo(z + 5 * forward, 3);
  }
});

test("pins cannot escape the survey or land a walker in open water", () => {
  expect(selectDestination("?at=1807,6071")).toMatchObject({ id: "pin", x: 1807, z: 6071 });
  for (const q of ["200000,90", "700,NaN", "0,0,2", "0.9999,-8", "-68000,0"])
    expect(selectDestination("?at=" + q)).toBeUndefined();
  const lake: [number, number] = [-41000, 16000];
  const a = around(...lake);
  expect(a.district(...lake)).toBe("吴中区");
  expect(a.nearestLand(...lake)).toBeUndefined();
});
