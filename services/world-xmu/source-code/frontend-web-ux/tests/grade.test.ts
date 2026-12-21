import { stairFlights, stairSurface } from "../src/pages/home/hillside-steps";
import { surfaceRoads } from "../src/pages/home/paving";
import { artsApproach, diningFrame } from "../src/pages/home/haibin-plan";
import { collegeFrames } from "../src/pages/home/college-scenes";
import { expect, test } from "bun:test";
import { east, west, terrainHeight } from "../src/pages/home/relief";
import { stops } from "../../backend-service/landmarks";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";

test("both reservoir approaches rise gradually without a height jump at the tunnel crossing", () => {
  for (const [path, length] of [
    [west.slice(0, 23), 634],
    [east, 856],
  ] as const) {
    let run = 0;
    let previous = terrainHeight(...path[0]!);
    const start = previous;
    expect(start).toBeCloseTo(length === 634 ? 13.12 : 23.46, 1);
    let steepest = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1]!,
        [a, b] = path[i]!;
      const distance = Math.hypot(a - x, b - z),
        n = Math.ceil(distance);
      for (let j = 1; j <= n; j++) {
        const h = terrainHeight(x + ((a - x) * j) / n, z + ((b - z) * j) / n);
        steepest = Math.max(steepest, (Math.abs(h - previous) * n) / distance);
        previous = h;
      }
      run += distance;
    }
    expect(Math.round(run)).toBe(length);
    expect(steepest).toBeLessThan(0.13);
    expect(previous).toBeCloseTo(50.6, 1);
    expect(previous - start).toBeGreaterThan(length === 634 ? 37 : 27);
  }
});

test("all 19 previous landmark IDs survive a save made before the Water Sports Center", () => {
  const saved = { ...new Game().snapshot(), visited: Array.from({ length: 19 }, (_, i) => i) };
  expect(isSaveData(saved)).toBe(true);
  const g = new Game();
  g.restore(saved);
  expect([...g.visited].map((i) => stops[i]!.name)).toEqual([
    "大南校门",
    "芙蓉湖",
    "建南大会堂",
    "南普陀寺",
    "世茂双子塔",
    "白城沙滩",
    "颂恩楼",
    "上弦场",
    "群贤校门",
    "群贤楼群",
    "白城校门",
    "演武场",
    "三家村广场",
    "情人谷",
    "艺术学院",
    "法学院",
    "芙蓉隧道",
    "厦大学生公寓",
    "厦大海韵校区",
  ]);
  expect(g.nearest(true)).toBe(19);
  expect(stops[19]?.name).toBe("水上运动中心");
});

test("side stairs meet the kerb without adding a step across Lingyun Road", () => {
  const [x, z] = west[4]!;
  const foot = stairFlights.find((f) => f.id === 425103821)!;
  expect(Math.hypot(foot.x - x, foot.z - z)).toBeGreaterThanOrEqual(4);
  for (const flight of stairFlights) {
    expect(flight.run).toBeGreaterThan(0);
    expect(flight.run).toBeLessThanOrEqual(0.43);
    for (const [i, h] of flight.tops.entries())
      if (i > 0) expect(Math.abs(h - flight.tops[i - 1]!)).toBeLessThan(0.16);
  }
  for (let i = -38; i <= 38; i++) {
    const a = x + i * 0.1,
      b = z + i * 0.014,
      ground = terrainHeight(a, b);
    expect(stairSurface(a, b, ground)).toBe(ground);
  }
});

test("the upper road, dining hall, Law platform and Arts approach retain distinct levels", () => {
  const [lx, lz] = collegeFrames.law;
  const [ax, az] = collegeFrames.arts;
  expect(terrainHeight(-168.5, 221.7) - terrainHeight(-173, 232)).toBeCloseTo(10, 0);
  expect(terrainHeight(diningFrame.x, diningFrame.z)).toBeCloseTo(20.7, 1);
  expect(terrainHeight(lx, lz)).toBeCloseTo(24.7, 1);
  expect(terrainHeight(lx, lz) - terrainHeight(ax, az)).toBeCloseTo(7.7, 1);
  expect(surfaceRoads.filter(([id]) => id === artsApproach[0])).toHaveLength(1);
  const path = artsApproach[3];
  let height = terrainHeight(...path[0]!);
  expect(height).toBeCloseTo(21, 1);
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1]!,
      [a, b] = path[i]!;
    const d = Math.hypot(a - x, b - z),
      n = Math.ceil(5 * d);
    for (let j = 1; j <= n; j++) {
      const next = terrainHeight(x + ((a - x) * j) / n, z + ((b - z) * j) / n);
      expect(next - height).toBeLessThan(0.0001);
      expect(((height - next) * n) / d).toBeLessThan(0.06);
      height = next;
    }
  }
  expect(height).toBeCloseTo(17, 1);
});
