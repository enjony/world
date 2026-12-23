import { test, expect } from "bun:test";
import sites from "../sites.json";
import roads from "../roads.json";
import { inPond, northPond } from "../lakeside";
import { elevation } from "../elevation";
import { surface } from "../play";
import { furongReturn } from "../extension";
test("north pond stays level and the causeway clears both shores", () => {
  for (const [x, z] of northPond) expect(elevation(x, z)).toBeCloseTo(17);
  expect(inPond(145, -561)).toBe(true);
  expect(inPond(230, -450)).toBe(true);
  for (const { points } of roads)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i];
      const n = Math.ceil(Math.hypot(u - x, v - z));
      for (let j = 0; j <= n; j++) {
        const a = x + ((u - x) * j) / n,
          b = z + ((v - z) * j) / n;
        if (a > 80 && a < 340 && b < -435 && b > -660) expect(inPond(a, b)).toBe(false);
      }
    }
});
const buildings = sites.filter((t) => t.kind === "academic" || t.kind === "hall");
function local(t: (typeof sites)[number], x: number, z: number) {
  const a = t.angle ?? 0;
  return [
    Math.abs((x - t.x) * Math.cos(a) - (z - t.z) * Math.sin(a)),
    Math.abs((x - t.x) * Math.sin(a) + (z - t.z) * Math.cos(a)),
  ];
}
function separated(t: (typeof sites)[number], u: (typeof sites)[number]) {
  const [x, z] = local(t, u.x, u.z);
  const a = (t.angle ?? 0) - (u.angle ?? 0),
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  return x >= (t.w + c * u.w + s * u.d) / 2 + 2 || z >= (t.d + s * u.w + c * u.d) / 2 + 2;
}
test("campus source IDs and building clearance", () => {
  expect(new Set(sites.filter((t) => t.id > 0).map((t) => t.id)).size).toBe(132);
  expect(new Set(sites.map((t) => [t.id, t.x, t.z].join(","))).size).toBe(136);
  expect(buildings.length).toBe(114);
  for (const t of buildings) {
    expect(t.w).toBeGreaterThan(0);
    expect(t.d).toBeGreaterThan(0);
    for (const u of buildings)
      if (t !== u) {
        expect(separated(t, u) || separated(u, t), t.name + " / " + u.name).toBe(true);
      }
  }
});
const wings=buildings.flatMap(t=>furongReturn(t)??[]);
test("Furong returns clear neighbouring halls",()=>{
  expect(wings.length).toBe(2);
  for(const t of wings)for(const u of buildings)
    if(t.id!==u.id)expect(separated(t,u)||separated(u,t),t.name+" / "+u.name).toBe(true);
});
test("expanded roads leave clearance around new building envelopes", () => {
  const envelopes=buildings.concat(wings);
  expect(roads.length).toBe(17);
  for (const { points, width } of roads)
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, d] = points[i];
      const steps = Math.ceil(Math.hypot(c - a, d - b) * 2);
      for (let j = 0; j <= steps; j++) {
        const x = a + ((c - a) * j) / steps,
          z = b + ((d - b) * j) / steps;
        for (const t of envelopes) {
          const [dx, dz] = local(t, x, z);
          if (dx < (t.w + width) / 2 + 2 && dz < (t.d + width) / 2 + 2)
            throw Error(t.name + " road overlap");
        }
      }
    }
});

test("every extension has geometry and the north yard keeps its three separate buildings", async () => {
  const { Group, MeshStandardMaterial } = await import("three");
  const { extendCampus } = await import("../extension");
  const seen = new Set<(typeof sites)[number]>();
  const heights = new Map<number, number>();
  const model = new Group();
  extendCampus(
    model,
    () => new MeshStandardMaterial(),
    (site, g) => {
      seen.add(site);
      if (![390470, -2, 384275].includes(site.id)) return;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      for (const point of [min, max]) {
        expect(Math.abs(point.x - site.x)).toBeLessThanOrEqual(site.w / 2);
        expect(Math.abs(point.z - site.z)).toBeLessThanOrEqual(site.d / 2);
      }
      heights.set(site.id, Math.max(heights.get(site.id) ?? 0, max.y - elevation(site.x, site.z)));
    },
  );
  expect(buildings.filter((site) => !seen.has(site))).toEqual([]);
  expect(heights.get(390470)).toBeCloseTo(5.47);
  expect(heights.get(-2)).toBeCloseTo(4.4);
  expect(heights.get(384275)).toBeCloseTo(21.6);
  const sample = surface(model);
  const pool = sites.find((t) => t.id === 383143)!;
  const waterBase = elevation(pool.x, pool.z);
  for (const v of [-46, 28]) {
    const ridge = sample(pool.x, pool.z + v)!;
    expect(ridge - waterBase).toBeGreaterThan(18);
    expect(ridge - sample(pool.x + 37, pool.z + v)!).toBeGreaterThan(3);
  }
  // The opening between the two roof spans exposes the shared foundation.
  expect(sample(pool.x + 24, pool.z - 22.5)! - waterBase).toBeCloseTo(0.06);
  for (let z = -490; z <= -468; z += 0.5) {
    const h = sample(pool.x, z);
    expect(h).not.toBeNull();
    expect(Math.abs(h! - elevation(pool.x, z))).toBeLessThan(0.55);
  }
  expect(model.getObjectByName("Golf_c54d4b:roof")?.userData.visualProxy).toBe(true);
  for (let i = 0; i < 22; i++) {
    const a = -0.93 + 1.02 * (i + 0.5) / 22;
    const x = -369 + 97 * (Math.sin(a) - Math.sin(-0.93));
    const z = -791 + 97 * (Math.cos(a) - Math.cos(-0.93));
    expect(sample(x, z)! - elevation(x, z)).toBeCloseTo(0.33, 2);
  }
  const gym = sites.find((t) => t.id === 383144)!;
  const base = elevation(gym.x, gym.z);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      const rise = (5.05 * (30 - i)) / 30;
      expect(sample(gym.x, gym.z + side * (44.5 + i * 0.34) * 1.3)! - base).toBeCloseTo(rise, 2);
      for (const v of [-22, 22])
        expect(
          sample(gym.x + side * (42.5 + i * 0.34) * 1.36, gym.z + v * 1.3)! - base,
        ).toBeCloseTo(rise, 2);
    }
  }
  expect(sample(gym.x, gym.z)! - base).toBeGreaterThan(23);
  const first = sites.find((t) => t.id === 383133)!;
  const second = sites.find((t) => t.id === 383134)!;
  const a = first.angle!;
  for (const u of [-22, 0, 22])
    for (let i = 0; i <= 40; i++) {
      const x = first.x + u * Math.cos(a) + ((second.x - first.x) * i) / 40;
      const z = first.z - u * Math.sin(a) + ((second.z - first.z) * i) / 40;
      expect(sample(x, z)! - elevation(x, z)).toBeGreaterThan(3);
    }
});

test("Siyuan roof and western annexes stay inside the cleared footprint", async () => {
  const { Group, MeshStandardMaterial } = await import("three");
  const { extendCampus } = await import("../extension");
  const site = sites.find((s) => s.id === -1)!;
  const heights = new Set<number>();
  extendCampus(
    new Group(),
    () => new MeshStandardMaterial(),
    (s, g) => {
      if (s !== site) return;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      for (const p of [min, max]) {
        expect(Math.abs(p.x - site.x)).toBeLessThanOrEqual(site.w / 2);
        expect(Math.abs(p.z - site.z)).toBeLessThanOrEqual(site.d / 2);
      }
      heights.add(Math.round(max.y - elevation(site.x, site.z)));
    },
  );
  expect(heights.has(16)).toBe(true);
  expect(heights.has(11)).toBe(true);
});
