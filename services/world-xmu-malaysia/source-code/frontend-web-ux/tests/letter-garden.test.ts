import { expect, test } from "bun:test";
import { medianTree, willow, cypress } from "../src/botany";
import { initials } from "../src/letter-garden";
import { plantSchedule } from "../src/planting";
import { navigation } from "../src/navigation";
import { canFollow } from "../src/footpath";
import { local, ly3, distance } from "../src/survey";

const plan = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const { plants, obstacles } = plantSchedule(plan);
const nav = navigation(obstacles);

test("XMUM has continuous planted strokes and clear routes on both sides", () => {
  const shrubs = plants.filter((p) => p.type === "hedge");
  for (const path of initials)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!,
        b = path[i]!;
      for (let j = 0; j <= 24; j++) {
        const p = { x: a.x + ((b.x - a.x) * j) / 24, z: a.z + ((b.z - a.z) * j) / 24 };
        expect(shrubs.some((t) => distance(p, t) < 0.43)).toBe(true);
        expect(nav.walk(p.x, p.z)).toBe(false);
        expect(nav.landing(p.x, p.z, 2)).toBe(false);
        expect(nav.air(p.x, p.z, 1.4)).toBe(true);
      }
    }
  for (const [x, z, endX, endZ] of [
    [-16, 65, 28, 65],
    [-19, 82, 29, 82],
    [8.2, 65, 8.2, 82],
    [4.2, 56, 4.2, 65],
  ] as const) {
    const a = local(ly3, x, z),
      b = local(ly3, endX, endZ);
    for (const r of [0.34, 0.46]) expect(canFollow(nav, a, b, r)).toBe(true);
  }
  const row = plants.filter((t) => t.type === "willow");
  expect(row).toHaveLength(12);
  for (const p of row) expect(nav.walk(p.x, p.z)).toBe(false);
  const bend = { x: -16, z: -245.61 };
  expect(nav.walk(bend.x, bend.z, 0.46)).toBe(true);
  expect(plants.some((p) => p.type === "bush" && p.size > 1.4 && distance(p, bend) < p.width)).toBe(
    false,
  );
});

test("the street trees retain their crowns, path clearance and rooted leaves at each detail level", () => {
  for (const model of [medianTree, willow, cypress]) {
    const heights = [];
    let previous = 0;
    for (const tier of [0, 1, 2] as const) {
      const tree = model(tier);
      tree.computeBoundingBox();
      const bounds = tree.boundingBox!;
      const count = tree.index!.count / 3;
      expect(count).toBeGreaterThan(previous);
      expect(count).toBeLessThan([250, 950, 1800][tier]!);
      previous = count;
      expect(bounds.min.y).toBeLessThan(0);
      expect(bounds.max.y).toBeGreaterThan(0.92);
      heights.push(bounds.max.y);
      for (const a of Object.values(tree.attributes))
        expect(a.array.every(Number.isFinite)).toBe(true);
      const p = tree.getAttribute("position"),
        tags = tree.getAttribute("botany"),
        uv = tree.getAttribute("uv");
      let minLeaf = Infinity,
        rootDrift = 0;
      for (let j = 0; j < p.count; j++) {
        if (tags.getX(j) > 0) minLeaf = Math.min(minLeaf, p.getY(j));
        if (tags.getX(j) === 0 || uv.getY(j) === 0)
          rootDrift = Math.max(rootDrift, Math.abs(tags.getZ(j)));
      }
      expect(rootDrift).toBe(0);
      // In the parking islands the lowest bough clears a cyclist.
      if (model === medianTree) {
        const shortest = Math.min(...plants.filter((p) => p.type === "median").map((p) => p.size));
        expect(shortest).toBeGreaterThanOrEqual(6.5);
        expect(minLeaf * 6.5).toBeGreaterThan(2);
      } else expect(minLeaf).toBeGreaterThan(0.15);
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.13);
  }
});
