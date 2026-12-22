import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(() => !!window.game);
  await expect(page.locator("#save")).toBeEnabled();
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
  // Use an unobstructed line above the running track, at a known heading.
  await page.evaluate(() => {
    const g = window.game;
    g.restore({
      ...g.snapshot(),
      player: { x: -734.5, z: 94.7, yaw: 0 },
      flightY: 46,
      view: 0,
      biking: true,
      pitch: 0.31,
    });
  });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "wing");
});

test("held keyboard direction crosses deployment, arrows reverse the lean and release settles", async ({
  page,
}, info) => {
  const k = page.keyboard;
  await k.down("d");
  await page.waitForFunction(() => window.game.player.x > -733);
  await k.press("f");
  const start = await page.evaluate(() => window.game.player.x);
  await expect(page.locator("#help")).toContainText("调整落点");
  await page.waitForFunction(
    (x) => window.game.glideRight > 0.94 && window.game.player.x > x + 4,
    start,
  );
  await page.screenshot({ path: info.outputPath("bank-right.jpg") });
  const turn = await page.evaluate(() => window.game.player.x);
  await k.up("d");
  await k.down("ArrowLeft");
  await k.down("ArrowDown");
  await page.waitForFunction(
    (x) =>
      window.game.glideRight < -0.6 &&
      window.game.player.x < x - 1 &&
      window.game.flightTilt > 0.03,
    turn,
  );
  await k.up("ArrowLeft");
  await k.up("ArrowDown");
  const release = await page.evaluate(() => ({ ...window.game.player }));
  await page.waitForFunction(() => !window.game.falling);
  const final = await page.evaluate(() => window.game.snapshot());
  expect(Math.hypot(final.player.x - release.x, final.player.z - release.z)).toBeLessThan(1);
  expect(final.biking || final.driving || final.boating || final.flightY).toBeFalsy();
  expect(final.player.z).toBeGreaterThan(95.7);
  expect(await page.pageErrors()).toEqual([]);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test.describe("two fingers " + viewport.width, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    test("按住左摇杆时，右手单点降落，左手换方向后松开", async ({ page }, info) => {
      const cdp = await page.context().newCDPSession(page);
      async function point(selector: string, id: number) {
        const b = (await page.locator(selector).boundingBox())!;
        return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
      }
      const stick = await point("#stick", 1);
      const right = { ...stick, x: stick.x + 42 },
        forward = { ...stick, y: stick.y - 42 };
      const send = (
        type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
        ...touchPoints: (typeof stick)[]
      ) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      const canvas = page.locator("#world");
      const knob = page.locator("#stick div");
      await send("touchStart", stick);
      await send("touchMove", right);
      await page.waitForFunction(() => window.game.player.x > -733);
      const action = await point("#flight", 2);
      await send("touchStart", right, action);
      await send("touchEnd", action);
      // Only the second contact ends. The left stick stays deflected.
      await expect(page.locator("#flight")).toContainText("复飞", { timeout: 2000 });
      await expect(knob).toHaveAttribute("style", /translate/);
      await expect(canvas).toHaveAttribute("data-travel", "drop");
      const start = await page.evaluate(() => window.game.player.x);
      await page.waitForFunction(
        (x) => window.game.player.x > x + 3 && window.game.glideRight > 0.9,
        start,
      );
      await expect(canvas).toHaveAttribute("data-pose", "Drop");
      await expect(canvas).toHaveAttribute("data-canopy", "landing");
      await expect(page.locator("#bike")).toBeHidden();
      await page.screenshot({ path: info.outputPath("two-fingers.jpg"), quality: 92 });
      const turn = await page.evaluate(() => ({ ...window.game.player }));
      await send("touchMove", forward);
      await page.waitForFunction(
        (z) => window.game.player.z < z - 3 && window.game.flightTilt < -0.2,
        turn.z,
      );
      await send(viewport.width > 500 ? "touchCancel" : "touchEnd");
      await expect(knob).not.toHaveAttribute("style", /translate/);
      const release = await page.evaluate(() => ({ ...window.game.player }));
      await page.waitForFunction(() => !window.game.flying);
      const end = await page.evaluate(() => window.game.snapshot());
      expect(Math.hypot(end.player.x - release.x, end.player.z - release.z)).toBeLessThan(1);
      expect(end.player.x).toBeGreaterThan(start + 3);
      expect(end.player.z).toBeLessThan(turn.z - 3);
      await expect(canvas).toHaveAttribute("data-travel", "walk");
      await page.locator("#flight").tap();
      await expect(canvas).toHaveAttribute("data-travel", "jet");
      await expect(page.locator("#flight")).toContainText("降落");
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}
