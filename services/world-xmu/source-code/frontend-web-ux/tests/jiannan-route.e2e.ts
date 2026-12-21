import { expect, test } from "@playwright/test";
import { map, type Pair } from "../src/pages/home/geography";
import { standPoint } from "../src/pages/home/shangxian";
import { canteen } from "../src/pages/home/nanguang-plan";
import { entrances } from "../src/pages/home/college-steps";

const path = (k: number) => map.roads.find(([id]) => id === k)![3];
const along = (s: number, d: number): Pair => {
  const p = standPoint(s, d);
  return [p.x, p.z];
};
function approach([x, z, a]: readonly number[], depth: number): Pair {
  return [x! + Math.sin(a!) * depth, z! + Math.cos(a!) * depth];
}
const door = [canteen.x, canteen.z, canteen.yaw] as const;
const turn = path(151338236)[1]!;
const viaDining: Pair[] = [
  along(-4, 28.85),
  along(-4, 5.12),
  ...path(425103825).slice(5, 9).reverse(),
  ...path(425103824).slice().reverse(),
  ...path(152570658).slice(9, 17),
  ...path(301007740).slice(1),
  ...path(152570627).slice(7, -1),
  approach(door, 10),
  approach(door, 1.15),
  approach(door, 10),
  ...path(152570677).slice().reverse(),
  turn,
  ...path(301007744),
];

for (const mobile of [false, true])
  test.describe(mobile ? "phone" : "desktop", () => {
    if (mobile)
      test.use({
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
    test("上弦场、建南后山、南光餐厅和留学生宿舍之间的步行路线连续", async ({ page }) => {
      test.setTimeout(120000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") errors.push("unexpected save");
      });
      await page.goto("/");
      await expect(page.locator("#world")).toHaveAttribute(
        "data-quality",
        mobile ? "mobile" : "high",
      );
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 30000,
      });
      await page.waitForFunction(() => !!window.game);
      const paths = [
        viaDining,
        path(301007738),
        path(301007743),
        path(151338236),
        path(425104201),
        ...Object.values(entrances).map((f) => [approach(f, 9), approach(f, 3.35)]),
      ];
      const result = await page.evaluate((paths) => {
        const g = window.game;
        let ticks = 0,
          distance = 0,
          maxStep = 0;
        const gains: number[] = [];
        for (const route of paths) {
          for (const points of [route, route.slice().reverse()]) {
            const [x, z] = points[0]!;
            if (!g.teleport({ x, z }) || Math.hypot(g.player.x - x, g.player.z - z) > 0.05)
              throw Error("No approach at " + [x, z]);
            const level = g.height;
            for (const [x, z] of points.slice(1)) {
              const d = () => Math.hypot(x - g.player.x, z - g.player.z);
              const length = d();
              for (let i = 0; i < Math.ceil(length * 40) + 25 && d() > 0.055; i++) {
                const h = g.height;
                g.view = Math.atan2(x - g.player.x, g.player.z - z);
                g.tick(1 / 60, 0, 1, false, false);
                if (g.boating || g.underground || g.onRoof || g.solid(g.player.x, g.player.z, 0.34))
                  throw Error("Wrong surface at " + JSON.stringify(g.player));
                const step = Math.abs(g.height - h);
                if (step > 0.18)
                  throw Error("Abrupt step " + step + " at " + JSON.stringify(g.player));
                maxStep = Math.max(maxStep, step);
                ticks++;
              }
              if (d() > 0.055)
                throw Error("Blocked on way to " + [x, z] + " at " + JSON.stringify(g.player));
              distance += length;
            }
            gains.push(g.height - level);
          }
        }
        return { ticks, distance, maxStep, gains };
      }, paths);
      console.log({ mobile, ...result });
      expect(result.distance).toBeGreaterThan(1200);
      expect(result.maxStep).toBeGreaterThan(0.15);
      for (let i = 0; i < result.gains.length; i += 2) {
        expect(Math.abs(result.gains[i]! + result.gains[i + 1]!)).toBeLessThan(0.04);
        expect(Math.abs(result.gains[i]!)).toBeGreaterThan(0.5);
      }
      expect(errors).toEqual([]);
    });
  });
