import { test, expect } from "@playwright/test";
import { map } from "../src/pages/home/geography";

const ways = [127162568, 479151596, 479151597, 479151598];
const streets = ways.map((id) => {
  const [, width, , road] = map.roads.find(([source]) => source === id)!;
  // Begin at the fork inside the north gate. The gate piers belong
  // to the southern approach, outside the residential streets.
  const start = id === 127162568 ? road.findIndex(([x, z]) => x === 1161.2 && z === -425.8) : 0;
  if (start < 0 || start + 1 >= road.length) throw Error("Missing residential junction");
  return { id, width, points: road.slice(start) };
});

for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "desktop", () => {
    test.use(
      mobile
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
          }
        : {},
    );
    test("north residences leave the bends and both travel lanes clear", async ({ page }) => {
      await page.goto("/?place=" + encodeURIComponent("海韵北区教工住宅") + "&angle=5");
      await expect(page.locator("#caption")).toContainText("5 / 5");
      await expect(
        page.locator("#placeStudy option").filter({ hasText: /海韵北区.*住宅$/ }),
      ).toHaveCount(1);
      await page.locator("#visitSite").click();
      await expect(page.locator("#hud")).toBeVisible();
      const complete = await page.evaluate((routes) => {
        const g = window.game;
        let complete = 0;
        for (const { id, points, width } of routes) {
          // Include level streets and the inside of each bend. A test of
          // only the grades or centreline missed balconies over the road.
          for (let i = 1; i < points.length; i++) {
            const [x, z] = points[i - 1]!,
              [u, v] = points[i]!;
            const d = Math.hypot(u - x, v - z);
            const n = Math.ceil(d * 2);
            for (let j = 0; j <= n; j++) {
              const a = x + ((u - x) * j) / n,
                b = z + ((v - z) * j) / n;
              for (let offset = 1 - width / 2; offset <= width / 2 - 1; offset++) {
                const px = a + (offset * (v - z)) / d,
                  pz = b - (offset * (u - x)) / d;
                if (g.solid(px, pz, 0.52)) throw Error("Narrow road " + id + " near " + [px, pz]);
              }
            }
          }
          for (const road of [points, points.slice().reverse()]) {
            const [x, z] = road[0]!,
              [u, v] = road[1]!;
            g.reset();
            g.interact();
            if (!g.driving || !g.teleport({ x, z }, Math.atan2(u - x, z - v)))
              throw Error("Car start " + id);
            for (const [a, b] of road.slice(1)) {
              for (let i = 0; i < 4000; i++) {
                const dx = a - g.car.x,
                  dz = b - g.car.z;
                if (Math.hypot(dx, dz) <= 2.9) break;
                const turn = Math.atan2(dx, -dz) - g.car.yaw;
                g.tick(
                  1 / 60,
                  Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 4)),
                  g.speed < 5 ? 1 : 0,
                  false,
                  false,
                );
              }
              if (!g.driving || Math.hypot(a - g.car.x, b - g.car.z) > 2.9)
                throw Error("Drive blocked on " + id + " near " + [g.car.x, g.car.z]);
            }
            complete++;
          }
        }
        return complete;
      }, streets);
      expect(complete).toBe(8);
    });
  });
}
