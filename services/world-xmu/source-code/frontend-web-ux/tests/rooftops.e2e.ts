import { test, expect } from "@playwright/test";
import { tunnelYaw, tunnelZ, tunnelFloor } from "../src/pages/home/relief";

for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "keyboard", () => {
    if (mobile) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test.beforeEach(async ({ page }) => {
      await page.goto("/");
      await expect(page).toHaveTitle("厦大漫游");
      await expect(page.locator("#menu h1")).toHaveText("厦大漫游");
      await expect(page.locator("#hud")).toBeVisible();
      await expect(page.locator("#save")).toBeEnabled();
    });
    test("飞翼开伞落至屋面，存读档，再起飞", async ({ page }, info) => {
      test.setTimeout(60000);
      const canvas = page.locator("#world");
      const flight = page.locator("#flight");
      const p = mobile ? { x: -719, z: 14 } : { x: -757, z: -337 };
      const y = await page.evaluate(({ x, z }) => {
        const g = window.game;
        const roof = g.roofSurface!(x, z)!;
        g.restore({
          ...g.snapshot(),
          player: { x, z, yaw: Math.PI / 2 },
          view: Math.PI / 2,
          pitch: 0.33,
          flightY: roof + 17,
          biking: true,
        });
        return roof;
      }, p);
      expect(y).toBeGreaterThan(25);
      const trigger = () => (mobile ? flight.tap() : page.keyboard.press("f"));
      await expect(flight).toContainText("屋顶降落");
      await trigger();
      await expect(canvas).toHaveAttribute("data-pose", "Drop");
      await expect(canvas).toHaveAttribute("data-canopy", "landing");
      await expect(page.locator("#bike")).toBeHidden();
      await page.screenshot({ path: info.outputPath("approach.jpg") });
      await expect(canvas).toHaveAttribute("data-surface", "roof", { timeout: 15000 });
      await expect(canvas).toHaveAttribute("data-canopy", "closed");
      await expect(canvas).toHaveAttribute("data-pose", "Idle");
      await expect(page.locator("#bike")).toBeHidden();
      await page.screenshot({ path: info.outputPath("roof.jpg") });
      if (!mobile)
        expect(
          await page.evaluate(
            ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z),
            p,
          ),
        ).toBeGreaterThan(0.8);
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(y, 3);
      await page.locator("#pause").click();
      await page.locator("#save").click();
      await expect(page.locator("#saveStatus")).toContainText("已保存");
      await page.reload();
      await expect(canvas).toHaveAttribute("data-surface", "roof", { timeout: 20000 });
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(y, 3);
      await trigger();
      await expect(canvas).toHaveAttribute("data-travel", "jet");
      await page.waitForFunction((h) => window.game.height > h + 10, y);
      expect(await page.pageErrors()).toEqual([]);
    });
    test("骑行穿过芙蓉隧道并保持地下层", async ({ page }, info) => {
      test.setTimeout(45000);
      const canvas = page.locator("#world");
      const x = mobile ? 817 : -210;
      const yaw = ((mobile ? -1 : 1) * Math.PI) / 2 - tunnelYaw;
      const start = { x, z: tunnelZ(x), yaw, direction: mobile ? -1 : 1 };
      await page.evaluate((p) => window.game.teleport(p, p.yaw), start);
      if (mobile) await page.locator("#bike").tap();
      else await page.keyboard.press("b");
      await expect(canvas).toHaveAttribute("data-travel", "bike");
      const midway = await page.evaluate(({ direction }) => {
        const g = window.game;
        for (let n = 0; n < 1600 && (g.player.x - 187) * direction < 0; n++)
          g.tick(1 / 60, 0, 1, true, false);
        g.restore(g.snapshot());
        return { x: g.player.x, y: g.height, under: g.underground };
      }, start);
      expect(Math.abs(midway.x - 187)).toBeLessThan(1);
      expect(midway.under).toBe(true);
      expect(midway.y).toBe(tunnelFloor);
      await expect(canvas).toHaveAttribute("data-surface", "tunnel");
      await expect(canvas).toHaveAttribute("data-headlights", "low");
      await expect(canvas).toHaveAttribute("data-pose", "Bike");
      await expect(page.locator("#flight")).toBeHidden();
      await expect(page.locator("#bike")).toBeVisible();
      await page.screenshot({ path: info.outputPath("tunnel.jpg") });
      const end = await page.evaluate(({ direction }) => {
        const g = window.game;
        for (let n = 0; n < 1500 && (direction > 0 ? g.player.x < 816 : g.player.x > -209); n++)
          g.tick(1 / 60, 0, 1, true, false);
        return { x: g.player.x, bike: g.biking, under: g.underground };
      }, start);
      expect((end.x - start.x) * start.direction).toBeGreaterThan(1025);
      expect(end.bike && !end.under).toBe(true);
      await expect(canvas).toHaveAttribute("data-headlights", "off");
      await expect(page.locator("#flight")).toBeVisible();
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}
