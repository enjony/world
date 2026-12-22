import { test, expect } from "@playwright/test";
import { stationVisits } from "../src/pages/home/station-tour";
import { campusPlaces } from "../src/pages/home/campus-index";

for (const touch of [false, true])
  test.describe(touch ? "mobile bus stops" : "desktop bus stops", () => {
    test.use(
      touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : {},
    );
    test("seven university bus pins lead to the actual shelters and report the chosen stop", async ({
      page,
    }) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (r.url().includes("/api/save")) errors.push("save");
      });
      const press = (q: string) => (touch ? page.locator(q).tap() : page.locator(q).click());
      await page.goto("/?place=" + encodeURIComponent("南普陀站"));
      await expect(page.locator("#world")).toHaveAttribute("data-transit", "ready");
      for (const [i, v] of stationVisits.entries()) {
        if (i) await press("#nextView");
        await expect(page.locator("#sceneName")).toHaveText(v.name);
        await expect(page.locator("#sceneBuilding")).toContainText(v.lines.length + " 条模拟线路");
      }
      await press("#visitSite");
      await expect(page.locator("#location")).toHaveText("曾厝垵西路站");
      for (const v of stationVisits) {
        await press("#pause");
        await press("#birdOpen");
        await press("#birdDirectory");
        await page.locator("#birdFilter").selectOption("交通");
        await page.locator("#birdSearch").fill(v.name);
        await press("#birdList [data-key=" + v.key + "]");
        const p = campusPlaces.find((p) => p.key === v.key)!;
        await expect(page.locator("#birdName")).toHaveText(p.name);
        await expect(page.locator("#birdScene")).toBeVisible();
        if (v.id === "mansion") await expect(page.locator("#birdAlias")).toContainText("旧址");
        await press("#birdWalk");
        await expect(page.locator("#location")).toHaveText(p.name);
        const arrival = await page.evaluate(() => {
          const g = window.game;
          return {
            player: g.player,
            solid: g.solid(g.player.x, g.player.z, 0.34),
            inVehicle: g.biking || g.driving || g.flying || g.boating,
          };
        });
        expect(arrival.solid || arrival.inVehicle, v.name).toBe(false);
        expect(arrival.player.x).toBeCloseTo(v.point.x, 1);
        expect(arrival.player.z).toBeCloseTo(v.point.z, 1);
        expect(arrival.player.yaw).toBeCloseTo(v.yaw, 2);
        await press("#reportIssue");
        await expect(page.locator("#issueScene")).toHaveText(p.name);
        await press("#issueClose");
      }
      await press("#pause");
      await press("#busOpen");
      await page.locator("#busPlatform").selectOption("mansion");
      await press("#busGo");
      await expect(page.locator("#location")).toHaveText("名仕站");
      await press("#reportIssue");
      await expect(page.locator("#issueScene")).toHaveText("名仕站");
      expect(errors).toEqual([]);
    });
  });
