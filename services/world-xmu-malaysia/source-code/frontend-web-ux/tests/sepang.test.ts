import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { canFollow, footpath } from "../src/footpath";
import { navigation } from "../src/navigation";
import { areaOf, findPlace, nearby, search, surroundings } from "../src/places";
import { plantSchedule } from "../src/planting";
import { boundaries, contains, readPlan } from "../src/sepang-plan";
import { readLandscape } from "../src/sepang-verges";
import { decodeSite } from "../src/sepang-models";
import { blocks } from "../../../data/sepang/blocks.json";
import { buildings } from "../../../data/sepang/sites.json";
import library from "../../../data/sepang/library.json";
import study from "../../../models/sepang/study/index.json";
import detail from "../../../models/sepang/detail/index.json";

const bytes = (path: string) => Bun.file(new URL(path, import.meta.url)).arrayBuffer();
const asset = (name: string) => bytes("../src/assets/" + name + ".bin");
const plan = await readPlan(await asset("sepang-region"));

test("the two real parcels on each bearing contain their markers in the game chart", () => {
  const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  expect(Object.keys(plan.blocks)).toHaveLength(16);
  for (const [i, dir] of compass.entries()) {
    const pair = blocks.filter((b) => b.direction === dir);
    expect(pair.map((b) => b.depth)).toEqual([1, 2]);
    expect(pair[0]!.distance).toBeLessThan(pair[1]!.distance);
    for (const b of pair) {
      expect(Math.abs(((b.azimuth - i * 45 + 540) % 360) - 180)).toBeLessThan(22.5);
      const place = findPlace(dir + b.depth)!;
      expect(areaOf(place)).toBe("blocks");
      const { x, z } = place.marker;
      expect(
        plan.blocks[place.code]!.some(
          ([outer, ...holes]) => contains(outer!, x, z) && !holes.some((h) => contains(h, x, z)),
        ),
      ).toBe(true);
    }
  }
  expect(plan.buildings).toHaveLength(1174);
  expect(plan.roads).toHaveLength(999);
});

test("each distinct Blender site has matching study, detail, plate views and portable geometry", async () => {
  expect(new Set(buildings.map((b) => b.way)).size).toBe(10);
  expect(plan.landmarks.map((s) => s[0])).toEqual(buildings.map((b) => b.id));
  const digest = (b: ArrayBuffer) => createHash("sha256").update(new Uint8Array(b)).digest("hex");
  for (const [id, row] of Object.entries(library)) {
    expect(plan.buildings.filter((b) => b[1] === id)).toHaveLength(1);
    expect(findPlace(id)?.category).toBe("建筑");
    for (const [stage, plates] of [
      ["study", study],
      ["detail", detail],
    ] as const) {
      const plate = plates.find((r) => r.id === id)!;
      expect(Object.keys(plate.views)).toEqual(["front", "right", "plan"]);
      for (const view of Object.values(plate.views))
        expect(Math.max(...view.dimensions)).toBe(4608);
      if (stage === "study") expect(row.plate).toBe("study/" + plate.plate);
      const sheet = await bytes("../../../models/sepang/" + stage + "/" + plate.plate);
      expect(digest(sheet)).toBe(plate.sha256);
    }
    const blob = await asset("sepang-" + id);
    expect(digest(blob)).toBe(row.sha256);
    const geometry = await decodeSite(blob, 9);
    expect(geometry.getAttribute("position").count).toBe(row.triangles * 3);
    expect(geometry.getAttribute("siteIndex").getX(0)).toBe(9);
    expect(geometry.boundingSphere?.radius).toBeGreaterThan(10);
    geometry.dispose();
  }
}, 20000);

test("every entrance can be looked up and reached in both directions on foot and by bike", async () => {
  const trees = await readLandscape(await asset("sepang-verges"));
  const nav = navigation(plantSchedule(await asset("planting")).obstacles, {
    clear: boundaries(plan, trees),
  });
  expect(surroundings.filter((p) => areaOf(p) === "life")).toHaveLength(34);
  expect(new Set(surroundings.map((p) => p.code)).size).toBe(60);
  const gate = findPlace("gate")!.spawn;
  for (const p of surroundings) {
    expect(search(p.name)[0]).toBe(p);
    expect(nearby(p.spawn)).toBe(p);
    expect(nav.walk(p.spawn.x, p.spawn.z, 0.65)).toBe(true);
    for (const bike of [false, true]) {
      for (const [from, to] of [
        [gate, p.spawn],
        [p.spawn, gate],
      ] as const) {
        const line = await footpath(nav, from, to, undefined, bike);
        expect(
          line,
          p.code + " from " + nearby(from).code + (bike ? " cycling" : " walking"),
        ).toBeDefined();
        expect(
          line!.slice(1).every((end, i) => canFollow(nav, line![i]!, end, bike ? 0.46 : 0.34)),
          p.code,
        ).toBe(true);
      }
    }
  }
}, 60000);
