import { expect, test } from "@playwright/test";
import { galleryPoint } from "../src/pages/home/golf-plan";
import { road } from "../src/pages/home/relief";
import { sportScenes } from "../src/pages/home/sport-scenes";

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
    test("Siming golf search, full world, safe walk, photographic tour and local save", async ({
      page,
    }) => {
      const errors: string[] = [],
        saves: string[] = [];
      page.on("request", (r) => {
        if (r.url().includes("/api/save")) saves.push(r.url());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      const press = async (id: string) =>
        phone ? page.locator(id).tap() : page.locator(id).click();
      const title = "高尔夫教学练习场";
      await page.goto("/?place=" + encodeURIComponent(phone ? title : "高尔夫球场"));
      await expect(page.locator("#sceneName")).toHaveText(title, { timeout: 30000 });
      await expect(page.locator("#placeStudy")).toHaveValue("scene-golf");
      await expect(page.locator("#world")).toHaveAttribute(
        "data-quality",
        phone ? "mobile" : "high",
      );
      const route = [
        ...road(152570609).slice(0, 5).reverse(),
        [-83.3, -664.3],
        ...Array.from({ length: 42 }, (_, i) => galleryPoint(-0.04 + i * 0.019, 70.4)),
      ];
      const shots = sportScenes.find((x) => x.id === "golf")!.views;
      // The physical scene must be installed by the real streaming path.
      // A label and a working menu cannot substitute for a landable roof.
      const result = await page.evaluate(
        ({ route, shots, roofs }) => {
          const g = window.game;
          const blocked = [];
          for (let i = 1; i < route.length; i++) {
            const [x, z] = route[i - 1] as [number, number],
              [u, v] = route[i] as [number, number];
            const n = Math.ceil(Math.hypot(u - x, v - z) * 4);
            for (let k = 0; k <= n; k++) {
              const px = x + ((u - x) * k) / n,
                pz = z + ((v - z) * k) / n;
              if (g.solid(px, pz, 0.37)) blocked.push([px, pz]);
            }
          }
          return {
            blocked,
            cameras: shots.slice(0, 2).map(([x, , z]) => g.solid(x, z, 0.35)),
            landable: roofs.map(([x, z]) => (g.roofSurface?.(x, z, true) ?? 0) > 60),
          };
        },
        { route, shots, roofs: [0.02, 0.345, 0.68].map((a) => galleryPoint(a)) },
      );
      expect(result).toEqual({
        blocked: [],
        cameras: [false, false],
        landable: [true, true, true],
      });
      await press("#nextView");
      await expect(page.locator("#caption")).toContainText("2 / 3");
      await press("#visitSite");
      await expect(page.locator("#location")).toHaveText(title);
      await page.keyboard.press("Escape");
      await press("#sportsTour");
      await expect(page.locator("#birdFilter")).toHaveValue("运动");
      await page.locator("#birdSearch").fill("高尔夫球场");
      await expect(page.locator("#birdList button")).toHaveCount(1);
      await press("#birdList [data-key=b390057]");
      await expect(page.locator("#birdSource")).toHaveAttribute("href", /fireBound\/390057$/);
      await expect(page.locator("#birdScene")).toBeVisible();
      await press("#birdWalk");
      await expect(page.locator("#location")).toHaveText(title);
      const state = await page.evaluate(() => window.game.snapshot());
      expect(state.player).toMatchObject({ x: -75, z: -674.4 });
      expect(state.driving).toBe(false);
      await page.goto("/");
      await expect(page.locator("#location")).toHaveText(title);
      expect(await page.evaluate(() => window.game.player)).toEqual(state.player);
      expect(saves).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}
