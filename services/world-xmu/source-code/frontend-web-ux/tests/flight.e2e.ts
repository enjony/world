import { saveKey } from "../src/pages/home/persistence";
import { terrainHeight } from "../src/pages/home/relief";
import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#save")).toBeEnabled();
});

test("腾云 · 键鼠、多角度、悬停、取景、存读档和降落", async ({ page }, info) => {
  test.setTimeout(75_000);
  const k = page.keyboard;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await k.press("f");
  await expect(page.locator("#flight")).toContainText("降落");
  await k.down("Shift");
  await k.down("Space");
  await k.down("w");
  await page.waitForFunction(() => window.game.height > 135 && window.game.player.x > -660);
  await k.up("w");
  await k.up("Space");
  await k.up("Shift");
  await page.waitForFunction(() => window.game.speed === 0);
  const a = await page.evaluate(() => window.game.snapshot());
  await page.waitForFunction(() => document.querySelector<HTMLElement>("#notice")?.hidden);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(a);
  await page.screenshot({ path: info.outputPath("ride.jpg"), quality: 93 });
  await page.mouse.move(980, 215);
  await page.mouse.down();
  await page.mouse.move(266, 523, { steps: 5 });
  await page.mouse.up();
  let b = await page.evaluate(() => window.game.snapshot());
  expect(b.pitch).toBeGreaterThan(1.5);
  expect(b.view - a.view).toBeGreaterThan(5);
  await k.press("v");
  await expect(page.locator("#perspective")).toContainText("第三人称");
  b = await page.evaluate(() => window.game.snapshot());
  await page.screenshot({ path: info.outputPath("aerial.jpg"), quality: 93 });
  await k.press("Escape");
  await page.locator("#photos").click();
  await page.locator("#placeStudy").selectOption({ label: "芙蓉隧道西口" });
  await k.press("f");
  await page.locator("#endView").click();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(b);
  await k.press("Escape");
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  await page.reload();
  await expect(page.locator("#flight")).toContainText("降落");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(b);
  await k.down("q");
  await page.waitForFunction((y) => window.game.height < y - 4, b.flightY!);
  await k.up("q");
  await k.press("v");
  await expect(page.locator("#world")).toHaveAttribute("data-canopy", "closed");
  await k.press("f");
  await expect(page.locator("#flight")).toContainText("复飞");
  await expect(page.locator("#world")).toHaveAttribute("data-canopy", "landing");
  await page.waitForFunction(() => !window.game.flying && window.game.canopy === 0);
  expect(
    await page.evaluate(
      () =>
        window.game.flying || window.game.solid(window.game.player.x, window.game.player.z, 0.34),
    ),
  ).toBe(false);
  expect(errors).toEqual([]);
});

test("喷气背包起飞，只有降落才开伞，复飞后可再次平稳降落", async ({ page }, info) => {
  const canvas = page.locator("#world");
  const ground = await page.evaluate(() => window.game.height);
  await expect(canvas).toHaveAttribute("data-canopy", "closed");
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-travel", "jet");
  await expect(page.locator("#english")).toContainText("喷气背包");
  await page.waitForFunction((y) => window.game.height > y + 15, ground);
  await expect(canvas).toHaveAttribute("data-canopy", "closed");
  await page.screenshot({ path: info.outputPath("powered.jpg"), quality: 94 });
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-canopy", "opening");
  await expect(page.locator("#bike")).toBeHidden();
  await expect(canvas).toHaveAttribute("data-canopy", "landing");
  await expect(canvas).toHaveAttribute("data-pose", "Drop");
  await page.screenshot({ path: info.outputPath("canopy.jpg"), quality: 94 });
  await page.waitForFunction(() => window.game.touchdownClearance < 8);
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-travel", "jet");
  await expect(canvas).toHaveAttribute("data-canopy", "closed");
  await page.waitForFunction((y) => window.game.height > y + 9, ground);
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-canopy", "landing");
  await expect(canvas).toHaveAttribute("data-canopy", "packing");
  expect(await page.evaluate(() => window.game.height)).toBe(ground);
  await expect(canvas).toHaveAttribute("data-canopy", "closed");
  await expect(canvas).toHaveAttribute("data-pose", "Idle");
  expect(await page.pageErrors()).toEqual([]);
});

test("建筑载入较慢时，旧存档仍能滑过大南校门再降落", async ({ page }) => {
  const saved = await page.evaluate(() => {
    const g = window.game;
    document.getElementById("pause")!.click();
    g.toggleFlight();
    for (let i = 0; i < 224; i++) g.tick(1 / 60, 0, i < 180 ? 0 : 1, false, false);
    g.toggleFlight();
    g.tick(1 / 60, 0, 0, false, false);
    return { state: g.snapshot(), roof: g.roofHeight!(g.player.x, g.player.z) };
  });
  expect(saved.roof).toBeGreaterThan(10);
  expect(saved.state.fallSpeed).toBeLessThan(0.2);
  // Older saves did not store a destination. Their landing must be replanned
  // using the gate roof even when the local save is available before the buildings.
  delete saved.state.approachPoint;
  delete saved.state.canopyProgress;
  await page.evaluate(
    ({ key, state }) => localStorage.setItem(key, JSON.stringify({ revision: 3, state })),
    { key: saveKey, state: saved.state },
  );
  const campus = Promise.withResolvers<void>();
  await page.route("**/assets/siming.glb", async (route) => {
    await campus.promise;
    await route.continue();
  });
  const requested = page.waitForRequest("**/assets/siming.glb");
  const reload = page.reload({ waitUntil: "commit" });
  try {
    await requested;
    await reload;
    await expect(page.locator("#save")).toBeDisabled();
  } finally {
    campus.resolve();
  }
  await expect(page.locator("#saveStatus")).toContainText("已读取");
  await page.waitForFunction(() => window.game && !window.game.flying && window.game.canopy === 0);
  const landed = await page.evaluate(() => {
    const g = window.game;
    return { roof: g.roofHeight!(g.player.x, g.player.z), height: g.height, ...g.player };
  });
  expect(landed.roof).toBeLessThanOrEqual(landed.height + 1.2);
  expect(landed.height).toBeCloseTo(terrainHeight(landed.x, landed.z));
});

test.describe("mobile", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("腾云 · 多点触控升降、切换人称和横屏降落", async ({ page }, info) => {
    await page.locator("#flight").tap();
    const cdp = await page.context().newCDPSession(page);
    async function point(selector: string, id: number) {
      const b = (await page.locator(selector).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    }
    const stick = await point("#stick", 1),
      rise = await point("#rise", 2);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: (typeof stick)[]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", [stick, rise]);
    await send("touchMove", [{ ...stick, y: stick.y - 46 }, rise]);
    await page.waitForFunction(() => window.game.height > 38 && window.game.player.x > -750);
    await send("touchEnd", []);
    await page.waitForFunction(() => window.game.speed === 0);
    await expect(page.locator("#world")).toHaveAttribute("data-canopy", "closed");
    await page.screenshot({ path: info.outputPath("touch.jpg"), quality: 92 });
    await page.locator("#perspective").tap();
    await expect(page.locator("#perspective")).toContainText("第三人称");
    await page.setViewportSize({ width: 844, height: 390 });
    const y = await page.evaluate(() => window.game.height);
    await send("touchStart", [await point("#sink", 3)]);
    await page.waitForFunction((y) => window.game.height < y - 1, y);
    await send("touchEnd", []);
    await page.locator("#flight").tap();
    await expect(page.locator("#rise")).toBeHidden();
    await expect(page.locator("#flight")).toContainText("复飞");
    await expect(page.locator("#perspective")).toContainText("第一人称");
    await expect(page.locator("#world")).toHaveAttribute("data-canopy", "landing");
    await page.screenshot({ path: info.outputPath("touch-drop.jpg"), quality: 92 });
    await page.waitForFunction(() => !window.game.flying && window.game.canopy === 0);
    await expect(page.locator("#world")).toHaveAttribute("data-pose", "Idle");
  });
});
