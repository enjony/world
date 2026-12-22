import { expect, test } from "@playwright/test";
import { museumStops } from "../src/pages/home/museum-tour";

for (const touch of [false, true])
  test.describe(touch ? "touch museums" : "desktop museums", () => {
    test.use(
      touch ? { isMobile: true, hasTouch: true, viewport: { width: 375, height: 812 } } : {},
    );
    test("six exterior stops, walk from above and attach only the current place to feedback", async ({
      page,
    }) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (
          r.url().includes("/api/save") ||
          r.url().includes("/api/issues") ||
          r.url().includes("/api/submit_issue")
        )
          errors.push(r.method() + " " + r.url());
      });
      const click = async (q: string) => (touch ? page.locator(q).tap() : page.locator(q).click());
      await page.goto("/?place=" + encodeURIComponent("厦门大学海洋科技博物馆"));
      await expect(page.locator("#placeStudy")).toHaveValue("scene-museums");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
      for (const [i, site] of museumStops.entries()) {
        if (i) {
          await click("#pause");
          await click("#birdOpen");
          await page.locator("#birdSearch").fill(site.aliases[0]);
          await click("#birdList [data-key=" + site.site + "]");
          const link = (await page.locator("#birdMuseum").isVisible())
            ? "#birdMuseum"
            : "#birdScene";
          await click(link);
        }
        await expect(page.locator("#caption")).toContainText(i * 2 + 1 + " / 12");
        await expect(page.locator("#sceneName")).toHaveText(site.name);
        await expect(page.locator("#sceneBuilding")).toContainText(site.building);
        await click("#nextView");
        await expect(page.locator("#caption")).toContainText(i * 2 + 2 + " / 12");
        await click("#visitSite");
        await expect(page.locator("#location")).toHaveText(site.name);
        const player = await page.evaluate(() => window.game.player);
        expect(player.x).toBeCloseTo(site.views[0][0], 2);
        expect(player.z).toBeCloseTo(site.views[0][2], 2);
        await click("#reportIssue");
        await expect(page.locator("#issueScene")).toHaveText(site.name);
        await click("#issueClose");
      }
      await click("#pause");
      await click("#birdOpen");
      await page.locator("#birdSearch").fill("海洋科技博物馆");
      await click("#birdList [data-key=b382402]");
      await expect(page.locator("#birdScene")).toBeVisible();
      await expect(page.locator("#birdMuseum")).toBeVisible();
      await click("#birdWalk");
      await expect(page.locator("#location")).toHaveText("曾呈奎楼");
      await click("#reportIssue");
      await expect(page.locator("#issueScene")).toHaveText("曾呈奎楼");
      await click("#issueClose");
      await page.evaluate(() => {
        window.game.walkTo({ x: -932, z: -205 }, 0);
      });
      await expect(page.locator("#location")).not.toHaveText("曾呈奎楼");
      expect(errors).toEqual([]);
    });
  });
