import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/progress";
import { start } from "../src/survey";
import { support } from "../src/landform";
import { findPlace } from "../src/places";

const saved = JSON.stringify({
  campus: 377510,
  version: 1,
  evening: false,
  position: { ...start, feet: support(start.x, start.z), ride: "bike" },
});
test.beforeEach(async ({ context, baseURL }) => {
  await context.setStorageState({
    cookies: [],
    origins: [{ origin: baseURL!, localStorage: [{ name: saveKey, value: saved }] }],
  });
});
const state = (page: Page) =>
  page.evaluate(async (key) => {
    await new Promise(requestAnimationFrame);
    const { panel, ride, x, z, yaw, pitch, dusk } = document.body.dataset;
    return {
      panel,
      ride,
      x,
      z,
      yaw,
      pitch,
      dusk,
      url: location.href,
      save: localStorage.getItem(key),
    };
  }, saveKey);

test("holding Enter on a search result neither cancels the journey nor repeats the visit", async ({
  page,
}) => {
  const asset = /\/assets\/tarmac-compact-.*\.webp$/;
  let release!: () => void;
  const pause = new Promise<void>((resolve) => (release = resolve));
  await page.route(asset, async (route) => {
    await pause;
    await route.continue();
  });
  try {
    await page.goto("/sky-view?prefetch=0");
    const body = page.locator("body");
    await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
    const input = page.getByRole("searchbox");
    await input.fill("library");
    await input.press("Escape");
    await expect(page.locator("#white-model")).toBeFocused();
    await expect(input).toHaveValue("library");
    await input.focus();
    await Promise.all([page.waitForRequest(asset), page.keyboard.down("Enter")]);
    const modal = page.getByRole("dialog", { name: "正在前往百姓大楼" });
    await expect(modal.getByRole("button", { name: "取消" })).toBeFocused();
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(modal).toBeVisible();
    expect((await state(page)).save).toBe(saved);
    release();
    await expect(body).toHaveAttribute("data-panel", "walk");
    await expect(body).toHaveAttribute("data-place", "A3");
    await expect(modal).toHaveCount(0);
  } finally {
    release();
  }
});

for (const touch of [false, true])
  test.describe("leaving the map by " + (touch ? "touch" : "keyboard"), () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 768 },
    });
    test("a cancelled walk keeps the camera and bicycle, even when the response arrives later", async ({
      page,
    }) => {
      await page.goto("/sky-view?mode=" + (touch ? "whitebox" : "sandbox") + "&site=A3&prefetch=0");
      const body = page.locator("body");
      await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      const before = await state(page);
      const pose = () =>
        body.evaluate((el) => [el.dataset.turn, el.dataset.elevation, el.dataset.zoom]);
      const view = await pose();
      const asset = /\/assets\/tarmac-compact-.*\.webp$/;
      let release!: () => void;
      const pause = new Promise<void>((resolve) => (release = resolve));
      let requests = 0;
      await page.route(asset, async (route) => {
        requests++;
        await pause;
        await route.continue();
      });
      const request = page.waitForRequest(asset);
      const visit = page.locator("#visit-site");
      if (touch) await visit.tap();
      else await visit.press("Enter");
      await request;
      const modal = page.getByRole("dialog", { name: "正在前往百姓大楼" });
      await expect(modal).toBeVisible();
      await expect(page.locator("#loading")).toBeHidden();
      await expect(page.locator("#atlas")).toBeVisible();
      await page.keyboard.press("v");
      if (touch) await modal.getByRole("button", { name: "取消" }).tap();
      else await page.keyboard.press("Escape");
      await expect(modal).toHaveCount(0);
      const response = page.waitForResponse(asset);
      release();
      expect((await response).ok()).toBe(true);
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
      await expect(page.locator("#site-title")).toContainText("百姓大楼");
      expect(await pose()).toEqual(view);
      expect(await state(page)).toEqual(before);
      expect(before.save).toBe(saved);
      // Reuse the download, this time with a different final destination.
      const resume = page.locator(".resume");
      if (touch) await resume.tap();
      else await resume.press("Enter");
      await expect(body).toHaveAttribute("data-panel", "walk");
      await expect(body).toHaveAttribute("data-ride", "bike");
      expect((await state(page)).save).toBe(saved);
      expect(requests).toBe(1);
    });
  });

for (const [name, asset] of [
  ["walk texture", /\/assets\/tarmac-compact-.*\.webp$/],
  ["controls module", /\/assets\/walk-controls-.*\.js$/],
] as const) {
  test(
    "a failed " + name + " keeps the map and save intact until a successful retry",
    async ({ page }) => {
      const suffix = "?mode=sandbox&site=A3&prefetch=0#look";
      await page.goto("/campus.html" + suffix);
      await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      await expect(page.locator("#world")).toHaveAttribute("data-model", "sandbox");
      const before = await state(page);
      expect(before).toMatchObject({ panel: "map", ride: "bike", save: saved });
      expect(before.url).toBe(new URL("/sky-view" + suffix, page.url()).href);

      // A module preload and the subsequent import can both request the same URL.
      await page.route(asset, (route) => route.fulfill({ status: 503, body: "unavailable" }));
      const failed = page.waitForResponse(asset);
      await page.locator("#visit-site").click();
      expect((await failed).status()).toBe(503);
      await expect(page.locator("#notice")).toContainText("重试");
      await expect(page.locator("#loading")).toBeHidden();
      expect.soft(await state(page)).toEqual(before);

      await page.unroute(asset);
      const delivered = page.waitForResponse(asset);
      await page.locator("#visit-site").click();
      expect((await delivered).ok()).toBe(true);
      await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
      await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
      const pause = (await page.locator(".session-tools [data-action=pause]").boundingBox())!;
      expect(pause.x).toBeGreaterThan(page.viewportSize()!.width / 2);
      expect(pause.width).toBeGreaterThanOrEqual(36);
      expect(new URL(page.url()).pathname).toBe("/");
      const { x, z } = findPlace("A3")!.spawn;
      await expect
        .poll(async () => JSON.parse((await state(page)).save ?? "null"))
        .toMatchObject({ position: { x, z, ride: "walk" } });
    },
  );
}

test("the map tools and their styling recover together when the lazy module was unavailable", async ({
  page,
}) => {
  const module = /\/assets\/map-tools-.*\.js$/;
  await page.goto("/?place=A3&time=dusk&prefetch=0");
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await page.route(module, (route) => route.fulfill({ status: 503, body: "unavailable" }));
  await page.locator("#mapButton").click();
  await expect(page.locator("#notice")).toContainText("重新打开");
  await page.unroute(module);
  await page.keyboard.press("m");
  await page.locator("#mapButton").click();
  await expect(body).toHaveAttribute("data-map-ready", "yes");
  const north = page.locator("#north");
  await expect(north).toBeVisible();
  const panel = (await north.boundingBox())!;
  expect(panel.x).toBeGreaterThan(page.viewportSize()!.width / 2);
  expect(panel.width).toBeGreaterThanOrEqual(36);
  expect((await state(page)).save).toEqual(saved);
});

for (const [key, reason] of [
  ["e", "门厅外骑行"],
  ["f", "上方有遮挡"],
] as const) {
  test(
    "a rejected " +
      key.toUpperCase() +
      " in the A3 doorway preserves the linked preview and prior save",
    async ({ page }) => {
      await page.goto("/?x=0&z=-2.6&time=dusk&prefetch=0#foyer");
      const body = page.locator("body");
      await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      const before = await state(page);
      expect(before).toMatchObject({ panel: "walk", ride: "walk", dusk: "1.00", save: saved });
      await page.keyboard.press(key);
      await expect(page.locator("#notice")).toContainText(reason);
      expect.soft(await state(page)).toEqual(before);
      await page.keyboard.press("t");
      await expect(body).toHaveAttribute("data-dusk", "0.00");
      await expect
        .poll(async () => JSON.parse((await state(page)).save ?? "null"))
        .toMatchObject({ evening: false, position: { x: 0, z: -2.6, ride: "walk" } });
    },
  );
}

test("recenter at an already aligned landmark leaves the walking preview unsaved", async ({
  page,
}) => {
  await page.goto("/?place=statue&time=dusk&prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  const before = await state(page);
  expect(before).toMatchObject({ panel: "walk", ride: "walk", dusk: "1.00", save: saved });
  await page.locator(".session-tools [data-action=recenter]").click();
  expect(await state(page)).toEqual(before);
});
for (const key of ["Control", "q"]) {
  test("holding " + key + " on foot leaves the location preview unsaved", async ({ page }) => {
    await page.goto("/?place=statue&time=dusk&prefetch=0");
    await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
    const url = page.url();
    await page.keyboard.down(key);
    try {
      // A quick tap can fall entirely between simulation frames.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    } finally {
      await page.keyboard.up(key);
    }
    expect(await page.evaluate((k) => localStorage.getItem(k), saveKey)).toBe(saved);
    expect(page.url()).toBe(url);
  });
}

for (const [ride, feet] of [
  ["walk", 0],
  ["bike", 0],
  ["fly", 1.1],
  ["fly", 0.07],
] as const) {
  test(
    "a displaced parking save remains untouched until the player acts (" +
      ride +
      ", " +
      feet +
      "m)",
    async ({ page, context, baseURL }) => {
      const position = {
        x: 153.216,
        z: -383.365,
        feet,
        ride,
        pitch: -0.21,
        yaw: 1.19,
      };
      const original = JSON.stringify({ version: 1, campus: 377510, evening: true, position });
      await context.setStorageState({
        cookies: [],
        origins: [{ origin: baseURL!, localStorage: [{ name: saveKey, value: original }] }],
      });
      const body = page.locator("body");
      await page.goto("/?prefetch=0");
      await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      // An interrupted landing should rise to a safe hover without any input.
      const settled = ride === "fly" ? Math.max(feet, 0.92) : 0;
      await expect(body).toHaveAttribute("data-y", settled.toFixed(2));
      const resumed = await state(page);
      expect(resumed).toMatchObject({
        panel: "walk",
        ride,
        dusk: "1.00",
        pitch: "-0.210",
        yaw: "1.190",
      });
      const distance = Math.hypot(Number(resumed.x) - position.x, Number(resumed.z) - position.z);
      expect(distance).toBeGreaterThan(0);
      expect(distance).toBeLessThan(4);
      await page.keyboard.press("m");
      await expect(body).toHaveAttribute("data-panel", "map");
      expect((await state(page)).save).toBe(original);
      await page.keyboard.press("m");
      await expect(body).toHaveAttribute("data-panel", "walk");
      await page.keyboard.press("t");
      await expect(body).toHaveAttribute("data-dusk", "0.00");
      await expect
        .poll(async () => JSON.parse((await state(page)).save ?? "null"))
        .toMatchObject({
          evening: false,
          position: { ride, yaw: position.yaw, pitch: position.pitch, feet: settled },
        });
      await page.reload();
      await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      expect(await state(page)).toMatchObject({ x: resumed.x, z: resumed.z, ride, dusk: "0.00" });
      if (ride === "fly") {
        // Moving vertically from a restored hover must still save the new altitude.
        await page.keyboard.down("Space");
        try {
          await expect
            .poll(async () => Number(await body.getAttribute("data-y")))
            .toBeGreaterThan(3);
        } finally {
          await page.keyboard.up("Space");
        }
        await page.keyboard.press("m");
        await expect(body).toHaveAttribute("data-panel", "map");
        const after = JSON.parse((await state(page)).save!);
        expect(after.position.feet).toBeGreaterThan(3);
        expect(after.position.feet).toBeCloseTo(Number(await body.getAttribute("data-y")), 1);
      }
    },
  );
}

test("a low flight resumes above the new seating and can land, save and reload", async ({
  page,
  context,
  baseURL,
}) => {
  // The old bottom apron here has become the penultimate seating tier.
  const position = { x: 118.3, z: 71.96, feet: -3.133, ride: "fly", pitch: -0.36, yaw: 0.32 };
  const original = JSON.stringify({ version: 1, campus: 377510, evening: false, position });
  await context.setStorageState({
    cookies: [],
    origins: [{ origin: baseURL!, localStorage: [{ name: saveKey, value: original }] }],
  });
  const body = page.locator("body");
  await page.goto("/?prefetch=0");
  await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  const floor = support(position.x, position.z);
  expect(floor).toBeGreaterThan(position.feet + 0.4);
  await expect(body).toHaveAttribute("data-y", (floor + 0.92).toFixed(2));
  const point = {
    x: position.x.toFixed(2),
    z: position.z.toFixed(2),
    pitch: "-0.360",
    yaw: "0.320",
  };
  expect(await state(page)).toMatchObject({ ...point, panel: "walk", ride: "fly", save: original });
  await page.keyboard.press("f");
  await expect(body).toHaveAttribute("data-ride", "walk");
  await expect
    .poll(async () => JSON.parse((await state(page)).save!))
    .toMatchObject({
      position: { ...position, ride: "walk", feet: floor },
    });
  await page.reload();
  await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  expect(await state(page)).toMatchObject({ ...point, ride: "walk" });
  await expect(body).toHaveAttribute("data-y", floor.toFixed(2));
});
