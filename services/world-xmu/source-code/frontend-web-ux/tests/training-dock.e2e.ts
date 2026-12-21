import { expect, test } from "@playwright/test";

test("从情人谷浮桥步行、下水、腾云、回到水面", async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?place=情人谷水上训练基地&angle=1&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready", {
    timeout: 30_000,
  });
  const camera = page.locator("#caption");
  for (let i = 1; i <= 4; i++) {
    await expect(camera).toContainText(i + " / 4");
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await page.screenshot({ path: info.outputPath("dock-" + i + ".jpg"), quality: 95 });
    await page.locator("#nextView").click();
  }
  await page.getByRole("button", { name: "从浮桥出发" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  expect(await page.evaluate(() => window.game.height)).toBeCloseTo(41.359, 3);
  const k = page.keyboard;
  const origin = await page.evaluate(() => ({ ...window.game.player }));
  expect(origin.x).toBeCloseTo(84.5, 3);
  expect(origin.z).toBeCloseTo(-340.5, 3);
  expect(origin.yaw).toBeCloseTo((-95 * Math.PI) / 180, 5);
  await k.down("w");
  await page.waitForFunction(
    ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 2.35,
    origin,
  );
  await k.up("w");
  await page.waitForFunction(() => window.game.speed === 0);
  expect(await page.evaluate(() => window.game.height)).toBeCloseTo(41.288, 3);
  await page.screenshot({ path: info.outputPath("on-foot.jpg"), quality: 94 });
  await k.down("d");
  await page.waitForFunction(() => window.game.boating);
  await k.up("d");
  await page.waitForFunction(() => window.game.speed === 0);
  expect(await page.evaluate(() => window.game.height)).toBeCloseTo(41.018, 3);
  await page.screenshot({ path: info.outputPath("on-water.jpg"), quality: 94 });
  await k.press("f");
  await page.waitForFunction(
    () => window.game.flying && !window.game.boating && window.game.height > 51,
  );
  await page.screenshot({ path: info.outputPath("air.jpg"), quality: 94 });
  await k.press("f");
  await page.waitForFunction(() => window.game.falling);
  await page.waitForFunction(() => window.game.boating && !window.game.flying);
  await k.down("a");
  await page.waitForFunction(() => !window.game.boating);
  await k.up("a");
  expect(await page.evaluate(() => window.game.height)).toBeCloseTo(41.288, 3);
  expect(errors).toEqual([]);
});
