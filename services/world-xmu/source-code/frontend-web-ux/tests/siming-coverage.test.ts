import { test, expect } from "bun:test";
import inventory from "../../../data/survey/xmu-map/source-inventory.json" with { type: "json" };
import coverage from "../../../data/survey/xmu-map/coverage.json" with { type: "json" };
import { verifyCoverage, fixtures, checkWorld } from "./siming-coverage";
import sources from "../../../data/survey/xmu-map/sources.json" with { type: "json" };
import schools from "../../../data/survey/xmu-map/organizations.json" with { type: "json" };

test("review changed OSM snapshots and check university counts and academic assignments", async () => {
  const raw = Bun.file(new URL("../../../data/osm/raw/siming.osm", import.meta.url));
  const hash = new Bun.CryptoHasher("sha256").update(await raw.arrayBuffer()).digest("hex");
  expect(hash, "Review the new snapshot with source-code/terrain/siming-places.py").toBe(
    inventory.raw["siming.osm"],
  );
  const { totals } = sources;
  const keys = Object.keys(inventory.records);
  const ids = (prefix: string) => keys.filter((key) => key.startsWith(prefix));
  expect(sources.campusId).toBe(377507);
  expect(ids("b")).toHaveLength(totals.boundaryRings);
  expect(new Set(ids("b").map((id) => id.split("-")[0])).size).toBe(totals.buildingsOrAreas);
  expect(ids("s")).toHaveLength(totals.scenic);
  expect(ids("p")).toHaveLength(totals.facilities);
  expect(ids("e")).toHaveLength(totals.anniversarySites);
  expect(ids("m")).toHaveLength(totals.anniversaryServices);
  expect(ids("a-")).toHaveLength(totals.academicReferences);
  expect(schools).toHaveLength(totals.academicReferences);
  expect(
    Object.fromEntries(Object.entries(inventory.records).filter(([k]) => k.startsWith("a-"))),
  ).toEqual(
    Object.fromEntries(schools.map(({ id, name, site }) => ["a-" + id, [name, "college", site]])),
  );
});

test("compare every reviewed Siming and OSM source key to its in-game destination", () => {
  verifyCoverage();
  const checks = fixtures();
  expect(checks.filter((s) => s.kind === "roof")).toHaveLength(271);
  expect(checks.filter((s) => s.kind === "gate")).toHaveLength(9);
});

test("new source categories and orphaned service pins require review", () => {
  expect(() =>
    verifyCoverage({
      ...inventory,
      records: { ...inventory.records, b999999: ["新增地点", "area", "unreviewed"] },
    }),
  ).toThrow("missing b999999");
  expect(() =>
    verifyCoverage({ ...inventory, leisure: { ...inventory.leisure, w1234: "sports_hall" } }),
  ).toThrow("missing w1234");
  const bad = structuredClone(coverage);
  bad.records.p389983 = ["host", "b000000"];
  expect(() => verifyCoverage(inventory, bad)).toThrow("p389983 missing destination");
  const wrong = structuredClone(coverage);
  wrong.records.b390057 = ["roof"];
  expect(() => verifyCoverage(inventory, wrong)).toThrow("golf geometry");
  const unlinked = structuredClone(coverage);
  unlinked.records.p389912 = ["transit", "south"];
  expect(() => verifyCoverage(inventory, unlinked)).toThrow("missing platform");
  unlinked.records.p389912 = ["near", "b382411", "not a platform"];
  expect(() => verifyCoverage(inventory, unlinked)).toThrow("missing platform");
});

test("a walkable golf pin and a listing cannot substitute for the real gallery", () => {
  const sites = fixtures().filter((s) => s.kind === "range");
  expect(sites).toHaveLength(1);
  const name = sites[0]!.name;
  const menuOnly = {
    areas: [
      {
        name,
        en: "",
        outline: [
          [0, 0],
          [1, 0],
          [0, 1],
        ] as [number, number][],
      },
    ],
  };
  expect(checkWorld(sites, menuOnly)).toEqual(["b390057 " + name + " 0/3 surfaces"]);
  expect(checkWorld(sites, { ...menuOnly, roofSurface: () => 53 })).toHaveLength(1);
  expect(checkWorld(sites, { areas: [], roofSurface: () => 61 })).toEqual(["b390057 outline"]);
});
