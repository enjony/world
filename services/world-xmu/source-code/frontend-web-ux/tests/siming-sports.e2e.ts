import { expect, test } from "@playwright/test";

for (const phone of [false, true]) {
  test.describe(phone ? "touch" : "desktop", () => {
    test.use(
      phone
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
          }
        : {},
    );
    test("sports directory leads to the physical courts and back to the saved player", async ({
      page,
    }) => {
      const errors: string[] = [],
        saves: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (r.url().includes("/api/save")) saves.push(r.url());
      });
      const select = (id: string) => (phone ? page.locator(id).tap() : page.locator(id).click());
      await page.goto("/?place=" + encodeURIComponent("东苑体育场"));
      await expect(page.locator("#sceneName")).toHaveText("东苑球场", { timeout: 30000 });
      await expect(page.locator("#world")).toHaveAttribute(
        "data-quality",
        phone ? "mobile" : "high",
      );
      const blocked = await page.evaluate(() => {
        const bad: number[] = [];
        for (let v = 3; v >= -73; v -= 0.25) {
          const x = -407.7 + 35 * Math.cos(0.183) + v * Math.sin(0.183);
          const z = -178 - 35 * Math.sin(0.183) + v * Math.cos(0.183);
          if (window.game.solid(x, z, 0.4)) bad.push(v);
        }
        return bad;
      });
      expect(blocked).toEqual([]);
      for (const [query, key, title] of [
        ["风雨球馆", "b382448", "风雨球场"],
        ["东苑羽毛球场", "b1441416", "东苑球场"],
      ] as const) {
        const titleBefore = await page.locator("#sceneName").innerText();
        await select("#visitSite");
        await expect(page.locator("#location")).toHaveText(titleBefore);
        await page.keyboard.press("Escape");
        await select("#sportsTour");
        await page.locator("#birdSearch").fill(query);
        await expect(page.locator("#birdList button")).toHaveCount(1);
        await select("#birdList [data-key=" + key + "]");
        await expect(page.locator("#birdName")).toContainText(title);
        await select("#birdScene");
        await expect(page.locator("#sceneName")).toHaveText(title);
        await select("#nextView");
        await expect(page.locator("#caption")).toContainText("2 / 3");
      }
      await select("#visitSite");
      await expect(page.locator("#location")).toHaveText("东苑球场");
      const state = await page.evaluate(() => window.game.snapshot());
      expect(
        await page.evaluate(
          () =>
            window.game.driving || window.game.biking || window.game.boating || window.game.flying,
        ),
      ).toBe(false);
      await page.goto("/");
      await expect(page.locator("#location")).toHaveText("东苑球场", { timeout: 30000 });
      expect(await page.evaluate(() => window.game.player)).toEqual(state.player);
      expect(saves).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}
