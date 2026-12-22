import { test, expect } from "@playwright/test";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { fieldVisits } from "../src/pages/home/field-trip";

for (const mobile of [false, true]) {
  test.describe(mobile ? "mobile" : "desktop", () => {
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
    test("residential road opens onto the sports complex in the streamed world", async ({
      page,
    }) => {
      const saves: string[] = [],
        errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (r.url().includes("/api/save")) saves.push(r.url());
      });
      const press = (id: string) => (mobile ? page.locator(id).tap() : page.locator(id).click());
      await page.goto("/?place=" + encodeURIComponent("棒垒球场"));
      await expect(page.locator("#caption")).toContainText("1 / 5", { timeout: 30000 });
      const road = Array.from({ length: 5 }, (_, i) => sportsPoint(-1.7, 86 + i * 34));
      const entrances = fieldVisits.map((p, i) => {
        const v = [86, 135, 138, 222][i]!;
        const from = sportsPoint(-1.85, v);
        return i === 2 ? [from, sportsPoint(47, 138), p.walk] : [from, p.walk];
      });
      const blocked = await page.evaluate(
        (paths) => {
          const misses = [];
          for (const path of paths)
            for (let i = 1; i < path.length; i++) {
              const [x, z] = path[i - 1] as [number, number],
                [u, v] = path[i] as [number, number];
              const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) * 4));
              for (let j = 0; j <= n; j++) {
                const a = x + ((u - x) * j) / n,
                  b = z + ((v - z) * j) / n;
                if (window.game.solid(a, b, 0.4)) misses.push([a, b]);
              }
            }
          return misses.slice(0, 8);
        },
        [road, ...entrances],
      );
      expect(blocked).toEqual([]);
      for (const [i, site] of fieldVisits.entries()) {
        if (i) await press("#nextView");
        await expect(page.locator("#caption")).toContainText(i + 1 + " / 5");
        await press("#visitSite");
        await expect(page.locator("#location")).toHaveText(site.name);
        await page.keyboard.press("Escape");
        await press("#sportsTour");
        await page.locator("#birdSearch").fill(site.name);
        await press("#birdList [data-key=" + site.key + "]");
        await expect(page.locator("#birdSource")).toHaveAttribute("href", site.origin.url);
        await press("#birdScene");
        await expect(page.locator("#caption")).toContainText(i + 1 + " / 5");
      }
      expect(errors).toEqual([]);
      expect(saves).toEqual([]);
    });
  });
}
