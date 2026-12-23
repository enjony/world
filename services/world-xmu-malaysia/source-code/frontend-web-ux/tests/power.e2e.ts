import { expect, test, type Page, type Route } from "@playwright/test";
import { saveKey } from "../src/progress";

type Work = { frames: number; draws: number };
const work = (page: Page) => page.evaluate(() => (window as unknown as { work: Work }).work);
const number = (page: Page, key: "z" | "zoom") =>
  page.evaluate((key) => Number(document.body.dataset[key]), key);

async function open(page: Page, place = "gate") {
  await page.addInitScript(() => {
    const work = { frames: 0, draws: 0 };
    Object.assign(window, { work });
    const next = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      next((time) => {
        work.frames++;
        callback(time);
      });
    const gl = WebGL2RenderingContext.prototype;
    for (const key of [
      "drawArrays",
      "drawElements",
      "drawArraysInstanced",
      "drawElementsInstanced",
    ] as const) {
      Reflect.set(
        gl,
        key,
        new Proxy(gl[key], {
          apply(draw, context, args) {
            work.draws++;
            return Reflect.apply(draw, context, args);
          },
        }),
      );
    }
  });
  await page.goto("/?place=" + place + "&prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  expect((await work(page)).draws).toBeGreaterThan(0);
}

async function idle(page: Page) {
  // Allow movement to settle, then require a full quiet window. Sample from the
  // test process so the probe itself never requests a frame from the page.
  await expect
    .poll(async () => {
      const start = await work(page);
      await new Promise((resolve) => setTimeout(resolve, 450));
      const end = await work(page);
      return { frames: end.frames - start.frames, draws: end.draws - start.draws };
    })
    .toEqual({ frames: 0, draws: 0 });
}

async function redraw(page: Page, before: Work) {
  await expect.poll(async () => (await work(page)).draws).toBeGreaterThan(before.draws);
  expect((await work(page)).frames).toBeGreaterThan(before.frames);
}

test.use({ viewport: { width: 1024, height: 600 } });
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test("gate, help and atlas rest between actions and save the final walking position", async ({
  page,
}) => {
  await open(page);
  await idle(page);
  const start = await number(page, "z");
  const gate = await work(page);
  await page.keyboard.down("w");
  await expect.poll(() => number(page, "z")).toBeLessThan(start - 1);
  await page.keyboard.up("w");
  await redraw(page, gate);
  await idle(page);
  const stopped = await number(page, "z");
  await expect
    .poll(() =>
      page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").position?.z, saveKey),
    )
    .toBeCloseTo(stopped, 2);
  await page.keyboard.press("/");
  await expect(page.locator("dialog")).toBeVisible();
  await idle(page);
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");
  await idle(page);
  const map = await work(page);
  const zoom = await number(page, "zoom");
  await page.keyboard.press("=");
  await expect.poll(() => number(page, "zoom")).toBeGreaterThan(zoom);
  await redraw(page, map);
  await idle(page);
});

test("a late bicycle module repaints the parked bike and the notice expires at rest", async ({
  page,
}) => {
  await open(page, "field");
  let bike: Route | undefined;
  await page.route(/\/bicycle-.*\.js$/, (route) => {
    bike = route;
  });
  await page.keyboard.press("e");
  await expect(page.locator("#bike-label")).toHaveText("下车");
  await expect(page.locator("#notice")).toBeVisible();
  await expect.poll(() => !!bike).toBe(true);
  await idle(page);
  const parked = await work(page);
  await bike!.continue();
  await redraw(page, parked);
  await expect(page.locator("#notice")).toBeHidden();
  await idle(page);
});

test("bridge ripples resume after visibility returns, settle and honor reduced motion", async ({
  page,
}) => {
  await open(page, "bridge");
  await redraw(page, await work(page));
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await idle(page);
  const paused = await work(page);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await redraw(page, paused);
  await redraw(page, await work(page));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await idle(page);
  const reduced = await work(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await redraw(page, reduced);
  await redraw(page, await work(page));
  await idle(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes");
  await idle(page);
});

test("releasing an opposing key wakes the direction that remains held", async ({ page }) => {
  await open(page);
  await page.keyboard.down("w");
  await page.keyboard.down("s");
  await idle(page);
  const z = await number(page, "z");
  await page.keyboard.up("s");
  await expect.poll(() => number(page, "z")).toBeLessThan(z - 1);
  await page.keyboard.up("w");
  await idle(page);
});

test.describe("touch", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("joystick and rotation wake a settled scene", async ({ page, context }) => {
    await open(page);
    await idle(page);
    const start = await number(page, "z");
    const gate = await work(page);
    const box = (await page.locator("#joy").boundingBox())!;
    const session = await context.newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height * 0.2 }],
    });
    await expect.poll(() => number(page, "z")).toBeLessThan(start - 1);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator("#joy span")).toHaveCSS("transform", "none");
    await redraw(page, gate);
    await idle(page);
    const portrait = await work(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await redraw(page, portrait);
    await idle(page);
  });

  test("releasing one altitude control resumes the other held thumb", async ({ page, context }) => {
    await open(page, "field");
    await page.locator("#touch [data-action=fly]").tap();
    const height = () => page.evaluate(() => Number(document.body.dataset.y));
    await expect.poll(height).toBeGreaterThan(15);
    await idle(page);
    const session = await context.newCDPSession(page);
    async function center(direction: number, id: number) {
      const b = (await page.locator('[data-lift="' + direction + '"]').boundingBox())!;
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }
    const up = await center(1, 1);
    const down = await center(-1, 2);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [up, down] });
    await idle(page);
    const start = await height();
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [down] });
    await expect.poll(height).toBeGreaterThan(start + 1);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await idle(page);
  });
});

test("the upward LY4 view rests and low bridge water animates briefly on arrival", async ({
  page,
}) => {
  await open(page, "LY4");
  await expect(page.locator("body")).toHaveAttribute("data-place", "LY4");
  await idle(page);
  await page.keyboard.press("m");
  await page.locator("#results [data-place=bridge]").click();
  await expect(page.locator("body")).toHaveAttribute("data-place", "bridge");
  await redraw(page, await work(page));
  await redraw(page, await work(page));
  await idle(page);
});
