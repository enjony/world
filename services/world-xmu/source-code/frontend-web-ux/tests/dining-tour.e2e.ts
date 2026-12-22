import { test, expect } from "@playwright/test";
import { diningStops } from "../src/pages/home/dining-tour";
import { campusPlaces } from "../src/pages/home/campus-index";

for (const touch of [false, true])
  test.describe(touch ? "touch dining" : "desktop dining", () => {
    test.use(
      touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : {},
    );
    test("the hillside steps, entrance and dining pins share scene, walk and feedback labels", async ({
      page,
    }) => {
      test.setTimeout(90000);
      const press = (s: string) => (touch ? page.locator(s).tap() : page.locator(s).click());
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (/\/api\/(issues|save)/.test(r.url())) errors.push(r.method());
      });
      await page.goto("/?place=" + encodeURIComponent("南光食堂"));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
      await expect(page.locator("#sceneName")).toHaveText("南光餐厅");
      await expect(page.locator("#caption")).toContainText("5 / 10");
      await press("#visitSite");
      for (const [i, item] of diningStops.entries()) {
        for (const key of item.keys) {
          await press("#pause");
          await press("#birdOpen");
          await page.locator("#birdSearch").fill(item.aliases[0]);
          await press("#birdList [data-key=" + key + "]");
          await expect(page.locator("#birdName")).toHaveText(item.name);
          await expect(page.locator("#birdScene")).toBeVisible();
          if (key === item.keys[0]) {
            await press("#birdScene");
            await expect(page.locator("#caption")).toContainText(2 * i + 1 + " / 10");
            await press("#nextView");
            await expect(page.locator("#sceneName")).toHaveText(item.name);
            await press("#visitSite");
          } else await press("#birdWalk");
          const spot = campusPlaces.find((p) => p.key === key)!;
          const { x, z } = await page.evaluate(() => window.game.player);
          expect(x).toBeCloseTo(spot.walk[0]!, 2);
          expect(z).toBeCloseTo(spot.walk[1]!, 2);
          await expect(page.locator("#location")).toHaveText(item.name);
          await press("#reportIssue");
          await expect(page.locator("#issueScene")).toHaveText(item.name);
          await press("#issueClose");
        }
      }
      expect(errors).toEqual([]);
    });
  });
