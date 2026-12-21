import { expect, test } from "bun:test";
import { east, west, terrainHeight } from "../src/pages/home/relief";
import { stops } from "../../backend-service/landmarks";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";

test("both reservoir approaches rise gradually without a height jump at the tunnel crossing", () => {
  for (const [path, length] of [
    [west.slice(0, 23), 634],
    [east, 860],
  ] as const) {
    let run = 0;
    let previous = terrainHeight(...path[0]!);
    expect(previous).toBeLessThan(0.1);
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
    expect(previous).toBeCloseTo(39.6, 1);
  }
});

test("the first 13 saved landmark indices still refer to the same places", () => {
  const saved = { ...new Game().snapshot(), visited: Array.from({ length: 13 }, (_, i) => i) };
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
  ]);
});
