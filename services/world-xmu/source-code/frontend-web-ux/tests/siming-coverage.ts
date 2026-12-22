import inventory from "../../../data/survey/xmu-map/source-inventory.json" with { type: "json" };
import coverage from "../../../data/survey/xmu-map/coverage.json" with { type: "json" };
import recreation from "../../../data/osm/recreation.json" with { type: "json" };
import { campusPlaces, searchPlaces, type Place } from "../src/pages/home/campus-index";
import { gates } from "../src/pages/home/gates";
import { guideEntries } from "../src/pages/home/scene-guide";
import { stationVisits } from "../src/pages/home/station-tour";
import { museumStops } from "../src/pages/home/museum-tour";
import { map, inside } from "../src/pages/home/geography";
import { terrainHeight } from "../src/pages/home/relief";
import { galleryPoint } from "../src/pages/home/golf-plan";
type Table = Record<string, (string | number)[]>;
type Source = {
  records: Table;
  leisure: Record<string, string>;
  categories: Record<string, string>;
};
type Plan = { records: Table; additional: Table; leisure: Table };

// Throw on unknown and orphan keys in both directions, including future
// non-pitch categories and duplicate IDs resolved by the snapshot exporter.
function sameKeys(left: object, right: object, scope: string) {
  const missing = Object.keys(left).filter((k) => !Object.hasOwn(right, k));
  const extra = Object.keys(right).filter((k) => !Object.hasOwn(left, k));
  if (missing.length || extra.length)
    throw Error(scope + " missing " + missing.join(",") + " extra " + extra.join(","));
}
export function verifyCoverage(
  source: Source = inventory,
  plan: Plan = coverage,
  places: Place[] = campusPlaces,
) {
  const direct = new Map(places.map((p) => [p.key, p]));
  if (direct.size !== places.length) throw Error("duplicate playable site");
  sameKeys(source.records, plan.records, "university");
  sameKeys(source.leisure, plan.leisure, "OSM leisure");
  const base = Object.fromEntries(
    Object.entries(source.records).filter(([key]) => /^[bsp]\d/.test(key)),
  );
  if (Object.keys(plan.additional).some((k) => k in source.records))
    throw Error("duplicate additional site");
  sameKeys({ ...base, ...plan.additional }, Object.fromEntries(direct), "playable");
  function requireSite(key: unknown, sourceKey: string) {
    const p = direct.get(String(key));
    if (!p || p.walk.length !== 2 || ![p.x, p.z, ...p.walk].every(Number.isFinite))
      throw Error(sourceKey + " missing destination " + key);
    return p;
  }
  function label(k: string, p: Place, query: string) {
    if (!query.trim() || !searchPlaces(query, "").some((t) => t.key === p.key))
      throw Error(k + " missing searchable name " + query);
  }
  for (const [key, row] of Object.entries(plan.records)) {
    const [mode, host, reason] = row;
    const [labelText, group, , aliases] = source.records[key]!;
    if (typeof labelText !== "string" || typeof group !== "string")
      throw Error(key + " invalid source");
    const name = String(labelText);
    if (key in base) {
      const p = requireSite(key, key);
      for (const s of [name, ...(aliases ? String(aliases).split(/[／/]/) : [])]) label(key, p, s);
      if (key.startsWith("p")) {
        if (!Object.hasOwn(source.categories, group)) throw Error(key + " unknown service type");
        if (group === "traffic") {
          if (mode !== "transit" || !stationVisits.some((s) => s.key === key && s.id === host))
            throw Error(key + " missing platform");
        } else {
          if (!["host", "near"].includes(String(mode)) || (mode === "near" && !reason))
            throw Error(key + " service needs a host or documented vicinity");
          const target = requireSite(host, key);
          if (
            target.key.startsWith("p") ||
            (mode === "host" && plan.records[target.key]?.[0] !== "roof")
          )
            throw Error(key + " invalid host");
          if (mode === "host" && Math.hypot(p.x - target.x, p.z - target.z) > 120)
            throw Error(key + " host out of area");
        }
        continue;
      }
      const allowed = key.startsWith("b")
        ? ["roof", "gate", "range", "track", "ground", "illustration"]
        : ["lake", "monument", "tunnel"];
      if (!allowed.includes(String(mode))) throw Error(key + " missing geometry classification");
      if (mode === "roof") {
        if (
          row.length !== 1 &&
          (row.length !== 3 ||
            typeof host !== "number" ||
            typeof reason !== "number" ||
            !Number.isFinite(host + reason) ||
            Math.hypot(host - p.x, reason - p.z) > 29)
        )
          throw Error(key + " invalid roof sample");
      } else if (!p.view) throw Error(key + " missing view");
      if (mode === "gate" && !gates.some((g) => g.id === host && p.view === "?gate=" + host))
        throw Error(key + " gate");
      if (mode === "range") label(key, p, "高尔夫球场");
      if (
        mode === "illustration" &&
        (key !== "b390544" || host !== "east-slope" || p.view !== "?scene=" + host)
      )
        throw Error(key + " unreviewed illustration");
      if (mode === "lake" && !map.water.some(([, ring]) => inside(ring, p.x, p.z)))
        throw Error(key + " missing water");
      if (mode === "track" && !map.fields.some(([, ring]) => inside(ring, p.x, p.z)))
        throw Error(key + " missing track");
      continue;
    }
    const site = requireSite(host, key);
    if (key.startsWith("a-")) {
      if (mode !== "college" || !guideEntries.has("college-" + key.slice(2)))
        throw Error(key + " missing college");
      for (const part of name.split("／")) label(key, site, part);
    } else if (mode === "exhibit" && group === "servicePoints") {
      if (!museumStops.some((m) => m.key === key && m.site === host))
        throw Error(key + " missing museum");
      for (const part of name.split("/")) label(key, site, part);
    } else if (mode === "history" && (group === "eventLocations" || group === "servicePoints")) {
      if ("b" + key.slice(1) in base && host !== "b" + key.slice(1))
        throw Error(key + " mismatched historical place");
    } else throw Error(key + " missing source group");
  }
  for (const [k, [mode]] of Object.entries(plan.additional)) {
    const p = requireSite(k, k);
    if (
      (!p.origin && mode !== "dock") ||
      !p.view ||
      !["ground", "dock", "garden"].includes(String(mode))
    )
      throw Error(k + " unreviewed additional site");
    label(k, p, p.name);
  }
  const shapes: Record<string, string> = {};
  for (const [kind, rows] of Object.entries(recreation))
    for (const [k, p] of Object.entries(rows)) {
      if (!p.outer[0] || p.outer[0].length < 3 || k in shapes)
        throw Error(k + " malformed leisure shape");
      shapes[k] = kind;
    }
  const polygons = Object.fromEntries(
    Object.entries(source.leisure).filter(([k]) => !k.startsWith("n")),
  );
  sameKeys(polygons, shapes, "OSM recreation export");
  for (const [key, kind] of Object.entries(source.leisure)) {
    if (!key.startsWith("n") && shapes[key] !== kind) throw Error(key + " leisure class changed");
    const [mode, ref] = plan.leisure[key]!;
    if (mode === "outside" && typeof ref === "string" && ref.trim().length > 1 && !direct.has(ref))
      continue;
    if (mode !== "site") throw Error(key + " missing OSM disposition");
    const site = requireSite(ref, key);
    if (!site.view) throw Error(key + " missing playground view");
    if (kind === "golf_course" && plan.records[site.key]?.[0] !== "range")
      throw Error(key + " golf geometry");
  }
}

// Independent coordinates in coverage.json are reviewed witnesses for
// courtyards or shifted outlines. Do not search around a missing roof during
// the test. A nearby building should never cause it to start passing again.
type Sample = [number, number, number];
type Fixture = {
  key: string;
  name: string;
  kind: string;
  points: Sample[];
  min: number;
  area: boolean;
};
const sample = (x: number, z: number): Sample => [x, z, terrainHeight(x, z)];
export function fixtures() {
  const result: Fixture[] = [];
  const rows: Table = { ...coverage.records, ...coverage.additional };
  for (const { key, name, x, z } of campusPlaces) {
    const [mode, u, v] = rows[key]!;
    const kind = String(mode);
    const area = ["range", "ground", "garden"].includes(kind);
    const points: Sample[] = [];
    let min = 0;
    if (kind === "roof") {
      const a = Number(u ?? x),
        b = Number(v ?? z);
      points.push(
        sample(a, b),
        sample(a + 1.6, b),
        sample(a - 1.6, b),
        sample(a, b + 1.6),
        sample(a, b - 1.6),
      );
      min = points.length;
    } else if (kind === "range") {
      for (const angle of [0.025, 0.345, 0.68]) points.push(sample(...galleryPoint(angle)));
      min = 3;
    } else if (kind === "gate") {
      // Different gates have either an overhead lintel, or two separate
      // posts and an open interval for vehicles in the middle.
      const g = gates.find((g) => g.id === u)!;
      for (let a = -16; a <= 16; a += 2)
        for (let b = -6; b <= 6; b += 2) points.push(sample(g.x + a, g.z + b));
      min = 1;
    }
    if (min || area) result.push({ key, name, kind, area, points, min });
  }
  return result;
}

// This function is also passed to Playwright. Only read the live collision
// index after the full district swap, including the imported GLB.
export function checkWorld(
  rows: Fixture[],
  game: Pick<typeof window.game, "areas" | "roofSurface"> = window.game,
) {
  const missing: string[] = [];
  for (const { key, name, kind, points, min, area } of rows) {
    if (area && !game.areas.some((a) => a.name === name && a.outline.length >= 3))
      missing.push(key + " outline");
    let supported = 0;
    for (const [x, z, base] of points) {
      const y = game.roofSurface?.(x, z);
      if (y !== undefined && Number.isFinite(y) && y - base > (kind === "range" ? 8 : 2.5))
        supported++;
    }
    if (supported < min) missing.push(key + " " + name + " " + supported + "/" + min + " surfaces");
  }
  return missing;
}
