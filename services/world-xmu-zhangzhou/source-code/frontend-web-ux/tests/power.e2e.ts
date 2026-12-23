import { expect, test, type Page } from "@playwright/test";

// Measure actual WebGL submissions, including nested reflection and shadow
// passes. Use an isolated browser instead of changing the production renderer.
async function open(page: Page) {
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype;
    const draw = prototype.drawElementsInstanced;
    let draws = 0;
    prototype.drawElementsInstanced = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.id === "scene") draws++;
      return draw.apply(this, args);
    };
    Object.defineProperty(window, "sceneDraws", { get: () => draws });
  });
  await page.goto("/?inspect&prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 20000 });
}
const draws = (page: Page) =>
  page.evaluate(() => (window as Window & typeof globalThis & { sceneDraws: number }).sceneDraws);
async function still(page: Page) {
  const before = await draws(page);
  expect(before).toBeGreaterThan(0);
  await page.waitForTimeout(450);
  expect(await draws(page)).toBe(before);
  return before;
}

test("stationary views sleep, controls wake the game and full detail returns at rest", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await open(page);
  const scene = page.locator("#scene");
  const width = await scene.evaluate((c: HTMLCanvasElement) => c.width);
  const first = await still(page);
  await page.keyboard.down("w");
  await expect.poll(() => draws(page)).toBeGreaterThan(first);
  await expect.poll(() => scene.evaluate((c: HTMLCanvasElement) => c.width)).toBeLessThan(width);
  await page.keyboard.up("w");
  await expect.poll(() => scene.evaluate((c: HTMLCanvasElement) => c.width)).toBe(width);
  const stopped = await still(page);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await expect.poll(() => draws(page)).toBeGreaterThan(stopped);
  const chart = await still(page);
  await page.getByRole("button", { name: "放大", exact: true }).click();
  await expect.poll(() => draws(page)).toBeGreaterThan(chart);
  await still(page);
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  await expect(page.locator("#location")).toBeVisible();
  await page.keyboard.press("h");
  const rate = page.locator("#frame-rate");
  await expect(rate).toHaveValue("30");
  await rate.selectOption("60");
  await page.keyboard.press("Escape");
  await expect(page.locator("#help")).toBeHidden();
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await expect(rate).toHaveValue("60");
  const prior = await still(page);
  await page.keyboard.down("w");
  await expect.poll(() => draws(page)).toBeGreaterThan(prior);
  expect(await scene.evaluate((c: HTMLCanvasElement) => c.width)).toBe(width);
  await page.keyboard.up("w");
});

test("visibility pauses flight and clears held input without a catch-up jump", async ({ page }) => {
  await open(page);
  const scene = page.locator("#scene");
  const position = () => scene.evaluate((c) => JSON.parse(c.dataset.pose!) as number[]);
  await page.keyboard.press("f");
  await page.keyboard.down("w");
  await expect.poll(async () => (await position())[1]).toBeGreaterThan(1);
  // Playwright may keep all tabs visible in headless mode. Exercise the real
  // handler while rAF is still available, so scheduling leaks remain observable.
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  const suspended = await position();
  await still(page);
  expect(await position()).toEqual(suspended);
  await hide(false);
  await expect.poll(async () => (await position())[1]).toBeGreaterThan(suspended[1]! + 1);
  await page.waitForTimeout(800);
  expect(Math.abs((await position())[2]! - suspended[2]!)).toBeLessThan(6);
  await page.keyboard.up("w");
  await page.keyboard.press("f");
  await expect(page.locator('[data-action="fly"]')).toHaveAttribute("aria-pressed", "false", {
    timeout: 9000,
  });
  await page.waitForTimeout(2200);
  await still(page);
});

test("a resting stopwatch advances without frames, pauses with help and wakes on input", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    let callbacks = 0;
    window.requestAnimationFrame = (callback) =>
      frame((now) => {
        callbacks++;
        callback(now);
      });
    Object.defineProperty(window, "raceFrames", { get: () => callbacks });
  });
  const frames = () =>
    page.evaluate(() => (window as Window & typeof globalThis & { raceFrames: number }).raceFrames);
  await open(page);
  await page.keyboard.press("m");
  await page.locator("#browse").click();
  await page.locator('[data-action="race"]').click();
  await expect(page.locator("#timing")).toContainText("1/4");
  await page.keyboard.down("w");
  await page.waitForTimeout(450);
  await page.keyboard.up("w");
  await page.waitForTimeout(2000);
  const label = page.locator("#timing span");
  const time = await label.textContent();
  const before = await frames();
  await still(page);
  expect(await frames()).toBe(before);
  expect(await label.textContent()).not.toBe(time);
  await page.keyboard.press("h");
  await expect(page.locator("#help")).toBeVisible();
  await page.waitForTimeout(200);
  const paused = await label.textContent();
  await still(page);
  expect(await label.textContent()).toBe(paused);
  await page.keyboard.press("Escape");
  await expect.poll(() => label.textContent()).not.toBe(paused);
  const scene = page.locator("#scene");
  const pose = await scene.getAttribute("data-pose");
  await page.keyboard.down("w");
  await expect.poll(() => scene.getAttribute("data-pose")).not.toBe(pose);
  await page.keyboard.up("w");
});
