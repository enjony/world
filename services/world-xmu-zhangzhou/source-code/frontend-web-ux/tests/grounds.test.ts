import { expect, test } from "bun:test";
import { decode, Land } from "../src/land";
import { Navigation } from "../src/navigation";
import { plantings } from "../src/plantings";
import { islands, lamps, seats } from "../src/site-plan";
import { local, toLocal, wings, type Pose } from "../src/survey";

const land = new Land(
  decode(await Bun.file(new URL("../src/assets/land.bin", import.meta.url)).arrayBuffer()),
);
type Footprint = Pose & { w: number; d: number };
const sites: Footprint[] = [
  ...islands,
  ...seats.map((x) => ({ ...x, w: 1.9, d: 0.68 })),
  ...lamps.map((x) => ({ ...x, w: 0.32, d: 0.32 })),
];

function separate(a: Footprint, b: Footprint) {
  const p = toLocal(a, b);
  const u = Math.abs(Math.cos(a.yaw - b.yaw)),
    v = Math.abs(Math.sin(a.yaw - b.yaw));
  return 2 * Math.abs(p.x) > a.w + u * b.w + v * b.d || 2 * Math.abs(p.z) > a.d + v * b.w + u * b.d;
}

test("seats, lamps and retaining edges have level ground and distinct footprints", () => {
  const nav = new Navigation(land);
  for (const [i, s] of sites.entries()) {
    for (const x of [-0.5, 0, 0.5])
      for (const z of [-0.5, 0, 0.5]) {
        const p = local(s, x * s.w, z * s.d);
        expect(land.contains(p) && !land.water(p.x, p.z)).toBe(true);
        expect(land.ground(p.x, p.z)).toBeCloseTo(0, 3);
      }
    expect(nav.support(s.x, s.z)).toBeNull();
    for (const other of [...sites.slice(i + 1), ...wings]) {
      expect(
        separate(s, other) || separate(other, s),
        "Overlapping grounds at " + s.x + "," + s.z + " near " + other.x + "," + other.z,
      ).toBe(true);
    }
  }
});

test("every island carries rooted plants and their taller crowns clear the buildings", () => {
  for (const seed of [517, 1321]) {
    const trees = plantings(land, seed);
    for (const s of islands) {
      const row = trees.filter((t) => {
        const p = toLocal(s, t);
        return Math.abs(p.x) < s.w / 2 && Math.abs(p.z) < s.d / 2;
      });
      expect(row.filter((t) => t.species === s.species)).toHaveLength(s.count);
      expect(row.filter((t) => t.species === "shrub").length).toBeGreaterThan(4);
      for (const t of row) {
        expect(t.y).toBe(s.h);
        if (t.species === "shrub") continue;
        for (const wing of wings) {
          const p = toLocal(wing, t);
          const d = Math.hypot(
            Math.max(0, Math.abs(p.x) - wing.w / 2),
            Math.max(0, Math.abs(p.z) - wing.d / 2),
          );
          expect(d, wing.id).toBeGreaterThan(t.radius);
        }
      }
    }
  }
});
