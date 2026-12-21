import { expect, test, type Page } from "@playwright/test";
import { network } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";
import { stored } from "./local-progress";

const { stops } = network();
async function play(page: Page) {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 16000 });
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "公交触屏" : "公交键鼠", () => {
    if (mobile) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("从地图查询双向车站、选线、下车步行，保留原车位和本机进度", async ({ page }) => {
      test.setTimeout(60000);
      const saves: string[] = [],
        errors: string[] = [];
      page.on("request", (req) => {
        if (new URL(req.url()).pathname === "/api/save") saves.push(req.method());
      });
      page.on("pageerror", (err) => errors.push(err.message));
      const press = async (id: string) =>
        mobile ? page.locator(id).tap() : page.locator(id).click();
      await play(page);
      await press("#enter");
      await expect(page.locator("#vehicle")).toBeVisible();
      const car = await page.evaluate(() => ({ ...window.game.car }));
      if (mobile) await press("#pause");
      else await page.keyboard.press("Escape");
      await press("#busOpen");
      const dialog = page.locator("#busMap");
      await expect(dialog).toBeVisible({ timeout: 12000 });
      await expect(page.locator("#busIntro")).toHaveText("33 站 · 45 个站台 · 40 条线路");
      await expect(page.locator("#busPlatform option")).toHaveCount(stops.size);
      await expect(page.locator("#world")).toHaveAttribute("data-transit", "ready");
      await page.locator("#busPlatform").selectOption("west");
      const heading = await page.locator("#busHeadingTo").textContent();
      await page.locator("#busPlatform").selectOption("westBack");
      await expect(page.locator("#busHeadingTo")).not.toHaveText(heading!);
      await page.locator("#busLine").selectOption({ label: "2" });
      await expect(page.locator("#busStatus")).toContainText("3 辆车");
      await expect(page.locator("#busPlatform option[value=lake]")).toHaveCount(0);
      await page.locator("#busLine").selectOption({ label: "2 · 限行绕行" });
      await expect(page.locator("#busStatus")).toContainText("限行时绕行");
      if (mobile) await press("#busClose");
      else await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(page.locator("#menu")).toBeVisible();
      await press("#busOpen");
      const id = mobile ? "lake" : "baicheng";
      const stop = stops.get(id)!;
      const box = (await page.locator("#busNetwork").boundingBox())!;
      const x = box.x + (box.width * (stop.x + 1950) * 0.422) / 1440;
      const y = box.y + (box.height * (stop.z + 1110) * 0.422) / 816;
      if (mobile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await expect(page.locator("#busPlatform")).toHaveValue(id);
      await press("#busGo");
      await expect(dialog).toHaveCount(0);
      await expect(page.locator("#menu")).toBeHidden();
      const { point } = waitingPoint(stop);
      const pos = await page.evaluate(() => {
        const g = window.game;
        return {
          player: g.player,
          car: g.car,
          driving: g.driving,
          blocked: g.solid(g.player.x, g.player.z, 0.34),
        };
      });
      expect(pos.car).toEqual(car);
      expect(pos.driving || pos.blocked).toBe(false);
      expect(Math.hypot(pos.player.x - point.x, pos.player.z - point.z)).toBeLessThan(0.1);
      await expect.poll(async () => (await stored(page))?.state?.player.x).toBeCloseTo(point.x, 1);
      expect(saves).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}

test("公交模型失败不阻塞首屏，重试只装入一次站台", async ({ page }) => {
  let requests = 0;
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("**/transit.glb", (r) => (++requests === 1 ? r.abort() : r.continue()));
  await play(page);
  expect(requests).toBe(0);
  const previous = await page.evaluate(() => window.game.obstacles.length);
  await page.locator("#mapButton").click();
  await page.locator("#busOpen").click();
  const canvas = page.locator("#world");
  await expect(canvas).toHaveAttribute("data-transit", "error");
  await expect(page.locator("#mapHint")).toContainText("失败");
  expect(await page.evaluate(() => window.game.obstacles.length)).toBe(previous);
  await page.locator("#busOpen").click();
  await expect(canvas).toHaveAttribute("data-transit", "ready");
  await expect(page.locator("#busMap")).toBeVisible();
  expect(await page.evaluate(() => window.game.obstacles.length)).toBe(previous + 19 * 3 + 26);
  await page.locator("#busClose").click();
  await page.locator("#busOpen").click();
  await expect(page.locator("#busMap")).toBeVisible();
  expect(requests).toBe(2);
  expect(errors).toEqual([]);
});
