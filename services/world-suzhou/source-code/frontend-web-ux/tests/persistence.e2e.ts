import { expect, test as base, type Page } from "@playwright/test";
import type { Pose } from "../src/geography";

const key = "world-suzhou:walk:v1";
const test = base.extend<{ localOnly: void }>({
  localOnly: [
    async ({ context }, use) => {
      const calls: string[] = [],
        errors: string[] = [];
      context.on("request", (req) => {
        if (new URL(req.url()).pathname === "/api/save") calls.push(req.method());
      });
      context.on("weberror", (event) => errors.push(event.error().message));
      await use();
      expect(calls).toEqual([]);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const saved = (page: Page) => page.evaluate((key) => localStorage.getItem(key), key);
const hide = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("pageshow"));
  });
async function start(page: Page, place = "") {
  await page.goto("/?prefetch=0" + (place ? "&place=" + place : ""));
  await expect(page.locator("#city")).toHaveAttribute("data-pose", /.+/, { timeout: 15_000 });
}
async function position(page: Page): Promise<Pose> {
  const { x, z, pitch, yaw } = JSON.parse((await page.locator("#city").getAttribute("data-pose"))!);
  return { x, z, yaw, pitch };
}
async function step(page: Page, action = "w") {
  const before = await position(page);
  await page.keyboard.down(action);
  try {
    // Pose reports can trail key-up. Hold E until the camera actually turns,
    // otherwise a late walking report could turn the gesture into a car tap.
    if (action === "e")
      await expect.poll(async () => (await position(page)).yaw).not.toBe(before.yaw);
    else await expect.poll(() => position(page)).not.toEqual(before);
  } finally {
    await page.keyboard.up(action);
  }
}

test("walking offline saves locally and restores exact coordinates and view on reopening", async ({
  page,
  context,
}) => {
  await start(page, "garden");
  await expect(page.locator("#city")).toHaveAttribute("data-craft", "ready", { timeout: 15_000 });
  const original = await position(page);
  expect(await saved(page)).toBeNull();
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await step(page);
    await step(page, "e");
    await expect(page.locator("#city")).toHaveAttribute("data-travel", "walk");
    await expect
      .poll(async () => (await saved(page)) === JSON.stringify(await position(page)), {
        timeout: 9_000,
      })
      .toBe(true);
  } finally {
    await context.setOffline(false);
  }
  const moved = await position(page);
  expect(moved.z).not.toEqual(original.z);
  expect(moved.yaw).not.toEqual(original.yaw);
  await start(page);
  await expect(page.locator("#location")).toHaveText("小飞虹");
  expect(await position(page)).toEqual(moved);
  expect(JSON.parse((await saved(page))!)).toEqual(moved);
});

test.describe("touch map recovery", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("an offline visit keeps the player on Pingjiang Road and can retry inside the map", async ({
    page,
    context,
  }) => {
    test.setTimeout(45_000);
    await start(page);
    await expect(page.locator("#city")).toHaveAttribute("data-craft", "ready", { timeout: 15_000 });
    const original = await position(page);
    await page.locator("#map").tap();
    const atlas = page.locator("#atlas");
    const garden = atlas.getByRole("button", { name: "小飞虹", exact: true });
    await expect(garden).toBeVisible();
    await context.setOffline(true);
    try {
      await page.waitForFunction(() => !navigator.onLine);
      await garden.tap();
      const feedback = atlas.locator(".chart").getByRole("status");
      await expect(feedback).toContainText("加载失败");
      await expect(feedback).toContainText("小飞虹");
      await expect(feedback).toBeInViewport({ ratio: 1 });
      await expect(feedback).toHaveCSS("pointer-events", "none");
      expect(await position(page)).toEqual(original);
      await hide(page);
      expect(await saved(page)).toBeNull();
    } finally {
      await context.setOffline(false);
    }
    await page.waitForFunction(() => navigator.onLine);
    await garden.tap();
    await expect(atlas).toBeHidden({ timeout: 15_000 });
    await expect(page.locator("#location")).toHaveText("小飞虹");
    await expect(atlas.locator(".chart-status")).toBeEmpty();
    await expect.poll(() => position(page)).not.toEqual(original);
    await hide(page);
    expect(JSON.parse((await saved(page))!)).toEqual(await position(page));
  });
});

test("stale tabs cannot overwrite newer progress on pagehide or close", async ({
  page,
  context,
}) => {
  await start(page);
  const active = await context.newPage();
  await start(active, "garden");
  await step(active);
  await hide(active);
  const latest = await saved(active);
  expect(latest).not.toBeNull();
  await page.bringToFront();
  await step(page, "e");
  await hide(page);
  await expect(page.locator("#notice")).toContainText("未保存");
  await page.close();
  expect(await saved(active)).toBe(latest);
  await start(active);
  expect(await position(active)).toEqual(JSON.parse(latest!));
});

test("bad JSON, future fields and unwalkable landings allow play while preserving the bytes", async ({
  page,
}) => {
  for (const [raw, place] of [
    ["{", "garden"],
    [JSON.stringify({ x: -545.3, z: -1230.75, yaw: 0.864, pitch: -0.02, version: 2 }), ""],
    [JSON.stringify({ x: 149, z: 330, yaw: 0, pitch: 0 }), ""],
  ] as const) {
    await page.goto("/favicon.svg");
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [key, raw] as const);
    await start(page, place);
    await expect(page.locator("#location")).toHaveText(place ? "小飞虹" : "平江路");
    await expect(page.locator("#notice")).toContainText("保存");
    await step(page, "e");
    await hide(page);
    expect(await saved(page)).toBe(raw);
  }
});

test("blocked local storage leaves play available without contacting the server for a save", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    }),
  );
  await start(page);
  await expect(page.locator("#notice")).toContainText("保存");
  await step(page);
  await hide(page);
  await expect(page.locator("#notice")).toContainText("未保存");
});
