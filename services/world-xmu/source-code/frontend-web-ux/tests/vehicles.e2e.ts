import { expect, test } from "@playwright/test";
import { spawn } from "../src/pages/home/geography";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#save")).toBeEnabled();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("出生点冲刺、摩托加速与仪表、展开飞翼、换装和时段存读档", async ({ page }, info) => {
  test.setTimeout(60_000);
  const k = page.keyboard;
  const world = page.locator("#world");
  expect(await page.evaluate(() => window.game.player)).toEqual(spawn.player);
  await expect(world).toHaveAttribute("data-pose", "Idle");
  await page.screenshot({ path: info.outputPath("spawn.jpg"), quality: 94 });
  await k.down("w");
  await k.down("Shift");
  await page.waitForFunction(
    (x) => window.game.player.x > x + 3 && window.game.speed > 9 && window.game.stride > 0,
    spawn.player.x,
  );
  await expect(world).toHaveAttribute("data-pose", "Run");
  await page.screenshot({ path: info.outputPath("run.jpg"), quality: 94 });
  await k.up("Shift");
  await k.press("b");
  await expect(world).toHaveAttribute("data-travel", "bike");
  await expect(world).toHaveAttribute("data-pose", "Bike");
  await page.waitForFunction(() => window.game.speed >= 15 && !window.game.boosted);
  const start = await page.evaluate(() => window.game.player.x);
  await k.down("Shift");
  await page.waitForFunction(
    (x) => window.game.boosted && window.game.speed > 30 && window.game.player.x > x + 10,
    start,
  );
  await expect(page.locator("#speed")).toHaveText(/^1\d\d$/);
  await page.screenshot({ path: info.outputPath("bike.jpg"), quality: 94 });
  await k.press("v");
  await expect(page.locator("#perspective")).toContainText("第三人称");
  expect(await page.evaluate(() => window.game.firstPerson)).toBe(true);
  await expect(page.locator("#speed")).toHaveText("140");
  await page.screenshot({ path: info.outputPath("cockpit.jpg"), quality: 94 });
  await k.up("w");
  await k.up("Shift");
  // Keep the same cockpit in view as the display changes from ROAD to AERO.
  await k.press("f");
  await expect(world).toHaveAttribute("data-travel", "wing");
  await page.waitForFunction(() => window.game.firstPerson && window.game.height > 14);
  await expect(page.locator("#speed")).toHaveText("0");
  await page.screenshot({ path: info.outputPath("cockpit-aero.jpg"), quality: 94 });
  await k.press("v");
  await expect(page.locator("#perspective")).toContainText("第一人称");
  await k.down("Space");
  await page.waitForFunction(() => window.game.height > 62);
  await k.up("Space");
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  await k.press("t");
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  await k.press("t");
  await expect(page.locator("#notice")).toContainText("极光蓝");
  await k.press("n");
  await expect(page.locator("#notice")).toContainText("日落");
  await expect(page.locator("#notice")).toBeHidden();
  await page.screenshot({ path: info.outputPath("wing-sunset.jpg"), quality: 94 });
  await k.press("Escape");
  await expect(page.locator("#appearance")).toContainText("极光蓝");
  await expect(page.locator("#hour")).toContainText("日落");
  const saved = await page.evaluate(() => window.game.snapshot());
  expect(saved).toMatchObject({ biking: true, firstPerson: false, outfit: 1, daylight: 1 });
  expect(saved.flightY).toBeGreaterThan(62);
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  await page.reload();
  await expect(world).toHaveAttribute("data-travel", "wing");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(saved);
  // Climb again to exercise restored controls and let the wings fully deploy.
  await k.down("Space");
  await page.waitForFunction((y) => window.game.height > y + 16, saved.flightY!);
  await k.up("Space");
  await page.screenshot({ path: info.outputPath("wing-restored.jpg"), quality: 94 });
  await expect(world).toHaveAttribute("data-canopy", "closed");
  const altitude = await page.evaluate(() => window.game.height);
  await k.press("f");
  await expect(world).toHaveAttribute("data-travel", "drop");
  await expect(world).toHaveAttribute("data-canopy", "opening");
  await expect(world).toHaveAttribute("data-canopy", "landing");
  expect(await page.evaluate(() => window.game.height)).toBeGreaterThan(altitude - 14);
  await page.screenshot({ path: info.outputPath("wing-landing.jpg"), quality: 94 });
  await expect(world).toHaveAttribute("data-pose", "Drop");
  await expect(page.locator("#bike")).toBeHidden();
  await k.press("b");
  expect(await page.evaluate(() => window.game.biking || window.game.boating)).toBe(false);
  await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 25000 });
  await expect(world).toHaveAttribute("data-canopy", "closed");
  await expect(world).toHaveAttribute("data-pose", "Idle");
  await k.press("b");
  await expect(world).toHaveAttribute("data-travel", "bike");
  await k.press("b");
  await expect(world).toHaveAttribute("data-travel", "walk");
});

test("白城沙滩与演武海岸旧存档回到陆地，可直接步行", async ({ page }) => {
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
  await expect(page.locator("#menu")).not.toContainText("观光电车");
  await page.keyboard.press("Escape");
  for (const [x, z] of [
    [-277, 290],
    [-1257, 175],
  ] as const) {
    const restored = await page.evaluate(
      ([x, z]) => {
        const g = window.game;
        g.restore({ ...g.snapshot(), player: { x, z, yaw: Math.PI }, view: Math.PI, pitch: 0.13 });
        return { x: g.player.x, z: g.player.z };
      },
      [x, z] as const,
    );
    expect(restored).toEqual({ x, z });
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
    await expect(page.locator("#enter")).toBeHidden();
    await page.keyboard.down("w");
    await page.waitForFunction((z) => window.game.player.z > z + 0.4, z, { timeout: 3000 });
    await page.keyboard.up("w");
  }
});

test("switch car view with V, save locally and resume with the same parked position", async ({
  page,
}) => {
  const view = page.locator("#perspective");
  await page.goto("/");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await page.keyboard.press("e");
  await expect(view).toContainText("车头视角");
  await page.keyboard.press("v");
  await expect(view).toContainText("跟车视角");
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.game.speed > 3);
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.game.speed === 0);
  await page.keyboard.up("Space");
  await page.keyboard.press("Escape");
  const save = await page.evaluate(() => window.game.snapshot());
  expect(save).toMatchObject({ driving: true, hoodView: true });
  expect(save).not.toHaveProperty("firstPerson");
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  await page.reload();
  await expect(view).toContainText("跟车视角");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(save);
  await page.keyboard.press("v");
  await expect(view).toContainText("车头视角");
  await page.keyboard.press("e");
  await expect(view).toBeHidden();
  await page.keyboard.press("b");
  await expect(view).toContainText("第一人称");
  expect(await page.pageErrors()).toEqual([]);
});
