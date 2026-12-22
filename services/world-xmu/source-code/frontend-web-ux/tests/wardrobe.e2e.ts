import { test, expect } from "@playwright/test";
import { saveKey } from "../src/pages/home/persistence";
for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "keyboard", () => {
    test.use(
      mobile ? { hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } } : {},
    );
    test("装甲默认启用，四套装扮可轮换，读档只取当前的角色模型", async ({ page }) => {
      const requests: string[] = [];
      page.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (/(egret|hero)\.glb|\/api\/save/.test(path)) requests.push(path);
      });
      await page.goto("/");
      const world = page.locator("#world");
      const change = async () => {
        if (!mobile) return page.keyboard.press("t");
        await page.locator("#pause").tap();
        await page.locator("#appearance").tap();
      };
      const read = async () =>
        page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).state, saveKey);
      await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
      await expect(page.locator("#hud")).toBeVisible();
      expect(requests).toEqual(["/assets/egret.glb"]);
      await change();
      await expect(world).toHaveAttribute("data-outfit", "海盐橙");
      expect(requests).toEqual(["/assets/egret.glb", "/assets/hero.glb"]);
      await page.locator("#pause").click();
      await page.locator("#save").click();
      expect((await read()).outfit).toBe(0);
      requests.length = 0;
      await page.reload();
      await expect(world).toHaveAttribute("data-outfit", "海盐橙");
      await expect(page.locator("#hud")).toBeVisible();
      expect(requests).toEqual(["/assets/hero.glb"]);
      for (const name of ["极光蓝", "落日红", "白鹭机甲"]) {
        await change();
        await expect(world).toHaveAttribute("data-outfit", name);
      }
      expect(requests).toEqual(["/assets/hero.glb", "/assets/egret.glb"]);
      await page.locator("#bike").click();
      await expect(world).toHaveAttribute("data-pose", "Bike");
      await page.locator("#flight").click();
      await page.waitForFunction(() => window.game.height > 24);
      await page.locator("#flight").click();
      await expect(world).toHaveAttribute("data-pose", "Drop");
      await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
      await expect(world).toHaveAttribute("data-canopy", "landing");
      await expect(page.locator("#bike")).toBeHidden();
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}
test("a late casual suit download cannot overwrite a subsequent armor selection", async ({
  page,
}) => {
  const pending = Promise.withResolvers<void>();
  await page.route("**/assets/hero.glb", async (route) => {
    await pending.promise;
    await route.continue();
  });
  await page.goto("/");
  const world = page.locator("#world");
  await expect(page.locator("#hud")).toBeVisible();
  const request = page.waitForRequest("**/assets/hero.glb");
  try {
    await page.keyboard.press("t");
    await request;
    for (let i = 0; i < 3; i++) await page.keyboard.press("t");
    await expect(page.locator("#notice")).toContainText("白鹭机甲");
  } finally {
    pending.resolve();
  }
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  await page.keyboard.press("t");
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  expect(await page.pageErrors()).toEqual([]);
});
