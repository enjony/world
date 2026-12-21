import { expect, test } from "@playwright/test";
import { kindergartenScene } from "../src/pages/home/kindergarten";
import { edgeZ } from "../src/pages/home/kindergarten-bank";
import { gate, site, steps } from "../src/pages/home/kindergarten-steps";
import { terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";

for (const phone of [false, true]) {
  test.describe(phone ? "phone" : "desktop", () => {
    test.use(
      phone
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1",
          }
        : { viewport: { width: 1280, height: 800 } },
    );
    test("kindergarten street, entrance and sea views lead to a walk on the upper road", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("/?scene=kindergarten&angle=4");
      await expect(page.locator("#sceneName")).toHaveText("厦大幼儿园", { timeout: 30000 });
      await expect(page.locator("#sceneBuilding")).toContainText("白城园区");
      await expect(page.locator("#world")).toHaveAttribute(
        "data-quality",
        phone ? "mobile" : "high",
      );
      await expect(page.locator("#placeStudy")).toHaveValue("scene-kindergarten");
      await expect(page.locator("#caption")).toContainText("4 / 4");
      for (const index of [0, 1, 2, 3]) {
        const next = page.locator("#nextView");
        if (phone) await next.tap();
        else await next.click();
        await expect(page.locator("#sceneGuide")).toHaveAttribute("data-angle", String(index));
        await expect(page.locator("#visitSite")).toBeVisible();
      }
      if (phone) await page.locator("#visitSite").tap();
      else await page.locator("#visitSite").click();
      await expect(page.locator("#viewfinder")).toBeHidden();
      const [at] = walkFromScene(kindergartenScene, 3);
      const result = await page.evaluate(() => {
        const g = window.game;
        const { x, z } = g.player;
        const height = g.height;
        const blocked = g.solid(x, z, 0.34);
        for (let i = 0; i < 18; i++) g.tick(1 / 60, 0, 1, false, false);
        return { x, z, height, blocked, walk: Math.hypot(g.player.x - x, g.player.z - z) };
      });
      expect(result.x).toBeCloseTo(at.x, 2);
      expect(result.z).toBeCloseTo(at.z, 2);
      expect(result.height).toBeCloseTo(terrainHeight(at.x, at.z), 2);
      expect(result.blocked).toBe(false);
      expect(result.walk).toBeGreaterThan(0.4);
      const visit = await page.evaluate(
        ({ site, gate, edge }) => {
          const g = window.game;
          const [x, z, heading] = site;
          const c = Math.cos(heading),
            s = Math.sin(heading);
          const approach = { x: x + gate * c - 22.6 * s, z: z - gate * s - 22.6 * c };
          g.teleport(approach, Math.PI - heading);
          const stairs = new Set<number>();
          for (let i = 0; i < 100; i++) {
            g.tick(1 / 60, 0, 1, false, false);
            stairs.add(g.height);
          }
          const landing = g.height;
          const wall = [-1, 1].map((side) => {
            g.teleport({ x: -168, z: edge + side * 4 }, side === -1 ? Math.PI : 0);
            const from = g.height;
            for (let i = 0; i < 80; i++) g.tick(1 / 60, 0, 1, true, false);
            return { from, to: g.height, gap: side * (g.player.z - edge) };
          });
          return { stairs: Array.from(stairs), landing, wall };
        },
        { site, gate, edge: edgeZ(-168) },
      );
      for (let i = 0; i < steps.count; i++) expect(visit.stairs).toContain(steps.level(i));
      expect(visit.landing).toBeCloseTo(steps.top, 3);
      for (const { from, to, gap } of visit.wall) {
        expect(Math.abs(from - to)).toBeLessThan(0.2);
        expect(gap).toBeGreaterThan(0.4);
        expect(gap).toBeLessThan(1.5);
      }
      expect(visit.wall[0]!.to - visit.wall[1]!.to).toBeCloseTo(10, 0);
      expect(errors).toEqual([]);
    });
  });
}
