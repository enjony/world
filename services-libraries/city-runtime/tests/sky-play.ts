import type { test as Test, expect as Expect, Page } from "@playwright/test";

declare global {
  interface Window {
    cityActivity: { callbacks: number; draws: number };
  }
}

const timeout = 20_000;
const clean = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.on("request", (r) => {
    if (r.url().includes("/api/save")) errors.push("remote save");
  });
  return errors;
};
const scripts = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((e) => new URL(e.name).pathname.split("/").at(-1)!),
  );
const camera = (page: Page) => page.locator("main canvas").getAttribute("data-camera");
const position = (page: Page) => page.locator("#city").getAttribute("data-pose");

export function skyPlay(
  test: typeof Test,
  expect: typeof Expect,
  city: string,
  id: string,
  name: string,
  stopCount?: number,
) {
  const key = "world-" + city + ":walk:v1";
  const saved = (page: Page) => page.evaluate((key) => localStorage.getItem(key), key);
  const ready = async (page: Page, mode: string) => {
    const canvas = page.locator("main canvas");
    await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
    await expect(canvas).toHaveAttribute("data-mode", mode);
    await expect(page.locator("#" + mode)).toHaveAttribute("aria-pressed", "true");
  };
  test("the street sleeps after motion and dialogs, then wakes on the next input", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const counts = { callbacks: 0, draws: 0 };
      window.cityActivity = counts;
      const request = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) =>
        request((now) => {
          counts.callbacks++;
          callback(now);
        });
      const gl = WebGL2RenderingContext.prototype;
      const clear = gl.clear;
      gl.clear = function (mask) {
        if (mask & this.COLOR_BUFFER_BIT) counts.draws++;
        clear.call(this, mask);
      };
    });
    const sample = () => page.evaluate(() => window.cityActivity);
    const idle = async () => {
      await expect
        .poll(async () => {
          const before = await sample();
          await page.waitForTimeout(300);
          const after = await sample();
          return [after.callbacks - before.callbacks, after.draws - before.draws];
        })
        .toEqual([0, 0]);
    };
    await page.goto("/?prefetch=0");
    const canvas = page.locator("#city");
    await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
    await expect(canvas).toHaveAttribute("data-craft", "ready", { timeout });
    await expect(canvas).toBeVisible();
    expect((await sample()).draws).toBeGreaterThan(0);
    await idle();
    for (const key of ["w", "q"]) {
      const start = await position(page);
      const before = await sample();
      await page.keyboard.down(key);
      try {
        await expect.poll(() => position(page)).not.toEqual(start);
      } finally {
        await page.keyboard.up(key);
      }
      expect((await sample()).draws).toBeGreaterThan(before.draws);
      await idle();
      await page.locator("#help").click();
      await expect(page.locator("#guide")).toBeVisible();
      await idle();
      await page.keyboard.press("Escape");
      await expect(page.locator("#guide")).toBeHidden();
    }
  });
  test("sky-view defaults to whitebox and keeps its camera across a mode change and history", async ({
    page,
  }) => {
    test.setTimeout(65_000);
    const errors = clean(page);
    await page.goto("/sky-view");
    await ready(page, "whitebox");
    const initial = await camera(page);
    expect(
      (await scripts(page)).filter((f) =>
        /^(sandbox|scene|map|travel|sound|geometry-reader)-|\.glb$/.test(f),
      ),
    ).toEqual([]);
    await page.goto("/sky-view?mode=whitebox");
    await ready(page, "whitebox");
    expect(await camera(page)).toEqual(initial);
    await page.locator("#stops").getByRole("button", { name, exact: true }).click();
    await expect.poll(() => camera(page)).not.toEqual(initial);
    const spot = await camera(page);
    await page.mouse.move(584, 418);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(652, 467, { steps: 4 });
    await page.mouse.up({ button: "right" });
    await expect.poll(() => camera(page)).not.toEqual(spot);
    await page.locator("#top").click();
    await expect(page.locator("#top")).toHaveAttribute("aria-pressed", "true");
    const framed = await camera(page);
    await page.locator("#sandbox").click();
    await ready(page, "sandbox");
    expect(await camera(page)).toEqual(framed);
    expect(new URL(page.url()).searchParams.get("place")).toBe(id);
    await page.locator("#plants").click();
    await expect(page.locator("#plants")).toHaveAttribute("aria-pressed", "false");
    await page.locator("#pins").click();
    await expect(page.locator("#labels")).toBeHidden();
    await page.goBack();
    await ready(page, "whitebox");
    expect(await camera(page)).toEqual(framed);
    await page.goForward();
    await ready(page, "sandbox");
    await page.reload();
    await ready(page, "sandbox");
    expect(await camera(page)).toEqual(framed);
    expect(
      (await scripts(page)).filter((f) =>
        /^(massing|scene|travel|map|sound|geometry-reader)-|\.glb$/.test(f),
      ),
    ).toEqual([]);
    await page.locator("#whole").click();
    await expect.poll(() => camera(page)).toEqual(initial);
    expect(await saved(page)).toBeNull();
    expect(errors).toEqual([]);
  });
  test("walk controls load on demand, pause, ride and land without saving a flying position", async ({
    page,
  }) => {
    test.setTimeout(65_000);
    const errors = clean(page);
    await page.setViewportSize({ width: 1024, height: 600 });
    await page.goto("/?prefetch=0");
    const canvas = page.locator("#city");
    await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
    await expect(page.locator("#progress b")).toHaveText(
      stopCount ? "1 / " + stopCount : /^1 \/ [78]$/,
    );
    expect(
      (await scripts(page)).filter((f) => /^(white|massing|sandbox|travel|sound|map)-/.test(f)),
    ).toEqual([]);
    await page.locator("#pause").click();
    await expect(page.locator("#paused")).toBeVisible();
    const original = await position(page);
    await page.keyboard.press("b");
    await expect(canvas).toHaveAttribute("data-travel", "walk");
    await page.locator("#hour").click();
    await expect(canvas).toHaveAttribute("data-light", "sunset");
    await page.locator("#resume").click();
    await page.keyboard.press("n");
    await expect(canvas).toHaveAttribute("data-light", "day");
    await page.locator("#sound").click();
    await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "true", { timeout });
    await page.locator("#sound").click();
    await page.keyboard.press("b");
    await expect(canvas).toHaveAttribute("data-travel", "bike", { timeout });
    await page.keyboard.down("w");
    try {
      await expect.poll(() => position(page)).not.toBe(original);
    } finally {
      await page.keyboard.up("w");
    }
    await page.locator("#bike").click();
    await expect(canvas).toHaveAttribute("data-travel", "walk");
    await page.keyboard.press("e");
    await expect(canvas).toHaveAttribute("data-travel", "car");
    await page.locator("#car").click();
    await page.keyboard.press("f");
    await expect(canvas).toHaveAttribute("data-travel", "flight");
    await expect
      .poll(async () => Number(await canvas.getAttribute("data-altitude")))
      .toBeGreaterThan(4);
    const before = await saved(page);
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    expect(await saved(page)).toBe(before);
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await page.locator("#flight").click();
    await expect(canvas).toHaveAttribute("data-travel", "walk", { timeout });
    await page.locator("#sky").click();
    await ready(page, "whitebox");
    expect(await saved(page)).not.toBeNull();
    await page.locator("#back").click();
    await expect(canvas).toHaveAttribute("data-ready", "true", { timeout });
    await expect(canvas).toHaveAttribute("data-travel", "walk");
    expect(errors).toEqual([]);
  });
  test.describe("phone views", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    test("sandbox pinch, return to selected location, rotate and use all four corners", async ({
      page,
    }) => {
      test.setTimeout(60_000);
      const errors = clean(page);
      await page.goto("/sky-view?mode=sandbox&prefetch=0");
      await ready(page, "sandbox");
      const width = async () =>
        Number(await page.locator("main canvas").getAttribute("data-view-width"));
      const initial = await width();
      const touch = await page.context().newCDPSession(page);
      const fingers = (g: number) => [-1, 1].map((d) => ({ x: 195 + d * g, y: 426 }));
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: fingers(36),
      });
      try {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: fingers(80),
        });
        await expect.poll(width).toBeLessThan(initial);
      } finally {
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await touch.detach();
      }
      await page.locator("#stops").getByRole("button", { name, exact: true }).tap();
      await page.locator("#walk").tap();
      await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout });
      await expect(page.locator("#location")).toHaveText(name);
      expect(new URL(page.url()).searchParams.get("prefetch")).toBe("0");
      for (const [width, height] of [
        [390, 844],
        [844, 390],
        [320, 568],
      ] as const) {
        await page.setViewportSize({ width, height });
        for (const selector of [
          "#map",
          "#help",
          "#center",
          "#sound",
          "#pause",
          "#sky",
          "#aerial",
          "#stick",
          "#bike",
          "#car",
          "#flight",
          "#fast",
        ]) {
          const control = page.locator(selector);
          await expect(control).toBeInViewport({ ratio: 1 });
          expect(
            await control.evaluate((el) => {
              const r = el.getBoundingClientRect();
              return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }),
            selector,
          ).toBe(true);
        }
      }
      await page.locator("#aerial").tap();
      await expect(page.locator("#stick")).toBeHidden();
      await page.locator("#aerial").tap();
      await page.locator("#pause").tap();
      await page.locator("#resume").tap();
      await page.locator("#map").tap();
      await expect(page.locator("#atlas")).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}
