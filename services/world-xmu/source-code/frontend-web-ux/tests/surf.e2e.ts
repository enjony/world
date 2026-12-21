import { furongLevel } from "../src/pages/home/heightmap";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#save")).toBeEnabled();
});

test("芙蓉湖 · 步行入水、存读档、腾云落水和靠岸", async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const k = page.keyboard;
  await k.press("Escape");
  await page.getByRole("button", { name: "传送到芙蓉湖" }).click();
  await expect(page.locator("#menu")).toBeHidden();
  expect(await page.evaluate(() => window.game.boating)).toBe(false);

  // Walk over the actual bank, then run the board out toward Song'en.
  await k.down("w");
  await page.waitForFunction(() => window.game.boating);
  await k.down("Shift");
  await page.waitForFunction(() => window.game.player.x < -569);
  await page.mouse.move(640, 310);
  await page.mouse.down();
  await page.mouse.move(640, 340, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator("#notice")).toBeHidden();
  await page.screenshot({ path: info.outputPath("surf.jpg"), quality: 94 });
  await k.up("w");
  await k.up("Shift");
  await page.waitForFunction(() => window.game.speed === 0);
  const saved = await page.evaluate(() => window.game.snapshot());
  expect(saved.boating).toBe(true);
  await k.press("Escape");
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  await page.reload();
  await page.waitForFunction(() => window.game?.boating && !window.game.flying);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(saved);

  await k.press("f");
  await page.waitForFunction(() => window.game.flying && !window.game.boating);
  await k.down("Space");
  await page.waitForFunction(() => window.game.height > 45);
  await k.up("Space");
  const height = await page.evaluate(() => window.game.height);
  await k.press("f");
  await page.waitForFunction(
    (y) => window.game.falling && window.game.flying && window.game.height < y - 5,
    height,
  );
  await page.screenshot({ path: info.outputPath("drop.jpg"), quality: 94 });
  await page.waitForFunction(() => window.game.boating && !window.game.flying);
  expect(await page.evaluate(() => window.game.height)).toBeCloseTo(furongLevel + 0.013, 3);

  await k.press("f");
  await page.waitForFunction(() => window.game.height > 12);
  await k.down("q");
  await page.waitForFunction(() => window.game.boating && !window.game.falling);
  await k.up("q");
  await k.down("Shift");
  await k.down("s");
  await page.waitForFunction(() => !window.game.boating && window.game.player.x > -541);
  await k.up("s");
  await k.up("Shift");
  await page.waitForFunction(() => window.game.speed === 0);
  expect(
    await page.evaluate(() => {
      const g = window.game;
      return g.boating || g.driving || g.flying || g.solid(g.player.x, g.player.z, 0.34);
    }),
  ).toBe(false);
  expect(errors).toEqual([]);
});

test.describe("mobile", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("触摸摇杆入水、起飞、落回水面", async ({ page }) => {
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到芙蓉湖" }).tap();
    await expect(page.locator("#menu")).toBeHidden();
    const rect = (await page.locator("#stick").boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 1 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...point, y: point.y - 46 }],
    });
    await page.waitForFunction(() => window.game.boating && window.game.player.x < -549);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction(() => window.game.speed === 0);
    await page.locator("#flight").tap();
    await page.waitForFunction(
      () => window.game.flying && !window.game.boating && window.game.height > 12,
    );
    await page.locator("#flight").tap();
    await page.waitForFunction(() => window.game.boating && !window.game.flying);
    await expect(page.locator("#rise")).toBeHidden();
  });
});
