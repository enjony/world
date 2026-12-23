import { test, expect } from "bun:test";
import { grid, summary } from "../reference-grid";
test("Xiang'an z19 candidate grid excludes missing scores from passes", () => {
  expect(new Set(grid.map((t) => t.url)).size).toBe(576);
  expect(summary({}, 0.9).missing).toBe(576);
  const scores = { [grid[0].id]: 0.91 };
  expect(summary(scores, 0.9).passed).toBe(1);
  expect(summary(scores, 0.95).passed).toBe(0);
});
import { similarity } from "../similarity";
import { centers, centerTile } from "../centers";
import { expanded } from "../reference-grid";
test("z19 covers building center tiles and library anchor", () => {
  expect(centerTile(-85, 65)).toBe("19-435197-251268");
  expect(expanded.length).toBe(736);
  expect(new Set(expanded.map((t) => t.id)).size).toBe(736);
  expect(expanded.filter((t) => centers.has(t.id)).length).toBe(centers.size);
});
test("RGB SSIM is exact for the matching crop and rejects opposite colours", () => {
  const a = new Uint8Array(256 * 256 * 4).fill(255),
    b = new Uint8Array(512 * 512 * 4);
  for (let y = 256; y < 512; y++) b.fill(255, (512 * y + 256) * 4, (512 * y + 512) * 4);
  expect(similarity(a, b, 256, 256, 512)).toBe(1);
  expect(similarity(a, b, 0, 0, 512)).toBeLessThan(0.001);
});
