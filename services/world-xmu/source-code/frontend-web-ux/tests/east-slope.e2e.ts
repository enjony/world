import { expect, test } from "@playwright/test";
import { eastKey, eastWalk } from "../src/pages/home/east-slope";

for (const touch of [false, true])
  test.describe(touch ? "touch east slope" : "desktop east slope", () => {
    test.use(
      touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : {},
    );
    test("the plan follows the camera only on request and the forest keeps its walking point", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (/\/api\/(save|issues)|source-inventory\.json|coverage\.json/.test(r.url()))
          errors.push(r.url());
      });
      const press = (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      await page.goto("/?place=" + encodeURIComponent("思明鸟瞰") + "&site=" + eastKey);
      const trace = page.locator("#birdTrace");
      await expect(page.locator("#birdName")).toHaveText("东区综合楼");
      await expect(page.locator("#birdAlias")).toContainText("待核实");
      await expect(trace).toHaveAttribute("d", /^M[\dL,\-]+Z$/);
      const original = await trace.getAttribute("d");
      await press("#birdRotate");
      await expect(trace).not.toHaveAttribute("d", original!);
      await expect(trace).toHaveAttribute("d", /^M[\dL,\-]+Z$/);
      await press("#birdReset");
      await expect(trace).not.toHaveAttribute("d", /.+/);
      await page.locator("#birdSearch").fill("海滨东区林坡");
      await press("#birdList [data-key=" + eastKey + "]");
      await expect(page.locator("#birdSource")).toHaveAttribute("href", /fireBound\/390544$/);
      await press("#birdScene");
      await expect(page.locator("#sceneName")).toContainText("校图示意");
      await press("#nextView");
      await press("#visitSite");
      await expect(page.locator("#location")).toHaveText("海滨东区林坡");
      const g = await page.evaluate(({ x, z }) => {
        const game = window.game;
        return {
          distance: Math.hypot(x - game.player.x, z - game.player.z),
          blocked: game.solid(x, z, 0.38),
          roof: game.roofSurface?.(468, 281),
          trees: game.obstacles.filter(
            (o) => o.x > 390 && o.x < 480 && o.z > 263 && o.z < 317 && o.height > 2 && o.w < 3,
          ).length,
        };
      }, eastWalk);
      expect(g.blocked).toBe(false);
      expect(g.distance).toBeLessThan(0.01);
      expect(g.roof).toBeUndefined();
      expect(g.trees).toBeGreaterThan(20);
      await press("#reportIssue");
      await expect(page.locator("#issueScene")).toHaveText("海滨东区林坡");
      await press("#issueClose");
      expect(errors).toEqual([]);
    });
  });
