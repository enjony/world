import { expect, test as base, type Page } from "@playwright/test";
import { findPlace, poseOf, worldBounds, type Pose } from "../src/geography";
import { ground } from "../src/site";

const key = "world-changsha:walk:v1";
const otherKey = "world-suzhou:walk:v1";
const taiping = poseOf(findPlace("taiping")!);
const jiangge = poseOf(findPlace("jiangge")!);
const bridge = poseOf(findPlace("bridge")!);
type Reading = Pose & { height: number };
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

const saved = (page: Page, name = key) => page.evaluate((name) => localStorage.getItem(name), name);
const record = async (page: Page) => JSON.parse((await saved(page)) ?? "null") as Pose | null;
async function seed(page: Page, raw: string, name = key) {
  await page.goto("/favicon.svg");
  await page.evaluate(([name, raw]) => localStorage.setItem(name, raw), [name, raw] as const);
}
const hide = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
async function start(page: Page, place = "") {
  await page.goto("/?prefetch=0" + (place ? "&place=" + place : ""));
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
}
async function reading(page: Page): Promise<Reading> {
  return JSON.parse((await page.locator("#city").getAttribute("data-pose"))!);
}
async function position(page: Page): Promise<Pose> {
  const { height, ...pose } = await reading(page);
  return pose;
}
async function step(page: Page, action = "w", until?: (pose: Pose) => boolean) {
  const before = await position(page);
  await page.keyboard.down(action);
  try {
    if (until) await expect.poll(async () => until(await position(page))).toBe(true);
    else await expect.poll(() => position(page)).not.toEqual(before);
  } finally {
    await page.keyboard.up(action);
  }
  // The UI samples the pose periodically. Wait for the first report after
  // key-up to compare the final movement against the actual stored value.
  await page.locator("#city").evaluate(
    (node) =>
      new Promise<void>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve();
        });
        observer.observe(node, { attributeFilter: ["data-pose"] });
      }),
  );
}
async function capture(page: Page, label: string) {
  const info = test.info();
  await info.attach(label, { body: await page.screenshot(), contentType: "image/png" });
  await info.attach(label + "-position", {
    body: JSON.stringify({ scene: await reading(page), save: await record(page) }),
    contentType: "application/json",
  });
}

test("walking offline saves locally and restores exact coordinates and view on reopening", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const foreign = JSON.stringify({ x: 0, z: 0, yaw: 1, pitch: 0 }, null, 2);
  await seed(page, foreign, otherKey);
  await start(page, "taiping");
  await expect(page.locator("#city")).toHaveAttribute("data-craft", "ready", { timeout: 15_000 });
  const original = await position(page);
  expect(await saved(page)).toBeNull();
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await step(page);
    await step(page, "e");
    const moved = await position(page);
    expect(moved.z).not.toEqual(original.z);
    expect(moved.yaw).not.toEqual(original.yaw);
    await expect.poll(() => record(page), { timeout: 10_000 }).toEqual(moved);
    await capture(page, "offline-saved");
  } finally {
    await context.setOffline(false);
  }
  const moved = await position(page);
  await page.close();
  const restored = await context.newPage();
  await start(restored);
  await expect(restored.locator("#location")).toHaveText("太平老街");
  expect(await position(restored)).toEqual(moved);
  expect(await record(restored)).toEqual(moved);
  expect(await saved(restored, otherKey)).toBe(foreign);
  await capture(restored, "online-restored");
});

test("a failed offline district visit keeps the original save and can retry from the same map", async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const original = JSON.stringify(taiping, null, 2);
  await seed(page, original);
  await start(page);
  await expect(page.locator("#city")).toHaveAttribute("data-craft", "ready", { timeout: 15_000 });
  await page.locator("#map").click();
  const destination = page.locator('[data-stop="jiangge"]');
  await expect(destination).toBeVisible();
  await context.setOffline(true);
  try {
    await page.waitForFunction(() => !navigator.onLine);
    await destination.click();
    const feedback = page.locator("#atlas .chart").getByRole("status");
    await expect(feedback).toContainText("加载失败");
    await expect(feedback).toContainText("杜甫江阁");
    await expect(feedback).toBeInViewport({ ratio: 1 });
    await expect(feedback).toHaveCSS("pointer-events", "none");
    await expect(page.locator("#atlas")).toBeVisible();
    expect(await position(page)).toEqual(taiping);
    await hide(page);
    expect(await saved(page)).toBe(original);
  } finally {
    await context.setOffline(false);
  }
  await page.waitForFunction(() => navigator.onLine);
  await destination.click();
  await expect(page.locator("#atlas")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#location")).toHaveText("杜甫江阁");
  await expect.poll(() => position(page)).toEqual(jiangge);
  await expect(page.locator("#atlas .chart-status")).toBeEmpty();
  await hide(page);
  expect(await record(page)).toEqual(jiangge);
  await start(page);
  expect(await position(page)).toEqual(jiangge);
  await capture(page, "retry-jiangge");
});

test("reopening below the bridge restores the walkway while an unflagged save uses the deck", async ({
  page,
}) => {
  test.setTimeout(70_000);
  // Northbound on the east bank, just outside the south parapet.
  const bank = { x: -14, z: -1157, yaw: 0, pitch: 0.1 };
  await seed(page, JSON.stringify(bank));
  await start(page);
  expect(await position(page)).toEqual(bank);
  await step(page, "w", (p) => p.z < -1161);
  const lower = await position(page);
  expect(lower.under).toBe(true);
  expect((await reading(page)).height).toBeCloseTo(ground, 3);
  // A real navigation away must persist the lower level, even before
  // the next periodic autosave.
  await page.goto("/favicon.svg");
  expect(await record(page)).toEqual(lower);
  await start(page);
  await expect(page.locator("#location")).toHaveText("桥下步道");
  expect(await position(page)).toEqual(lower);
  expect((await reading(page)).height).toBeCloseTo(ground, 3);
  await capture(page, "restored-walkway");
  await step(page, "s", (p) => p.z > -1158);
  expect(await position(page)).not.toHaveProperty("under");
  await hide(page);
  expect(await record(page)).toEqual(await position(page));
  const upper = { ...lower };
  delete upper.under;
  await seed(page, JSON.stringify(upper));
  await start(page);
  expect(await position(page)).toEqual(upper);
  expect((await reading(page)).height).toBeGreaterThan(8);
  await expect(page.locator("#location")).toHaveText("橘子洲大桥");
  await capture(page, "restored-deck");
});

test("direct links preserve a lower-level save and intentional map travel clears its layer", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const lower = { x: -14, z: -1164, yaw: 0, pitch: 0.1, under: true };
  const original = JSON.stringify(lower, null, 2);
  await seed(page, original);
  await start(page, "bridge");
  expect(await position(page)).toEqual(bridge);
  await page.goto("/map?prefetch=0");
  expect(await saved(page)).toBe(original);
  await page.locator('[data-stop="bridge"]').click();
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  expect(await position(page)).toEqual(bridge);
  expect((await reading(page)).height).toBeGreaterThan(8);
  await hide(page);
  expect(await record(page)).toEqual(bridge);
  await start(page);
  expect(await position(page)).toEqual(bridge);
});

test("stale tabs cannot overwrite newer progress on pagehide or close", async ({
  page,
  context,
}) => {
  await start(page);
  const active = await context.newPage();
  await start(active, "taiping");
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

for (const [reason, raw, place] of [
  ["damaged JSON", "{", "taiping"],
  ["future fields", JSON.stringify({ ...taiping, version: 2 }), ""],
  ["outside city bounds", JSON.stringify({ ...taiping, x: worldBounds.maxX + 1 }), ""],
  ["river water", JSON.stringify({ x: -125, z: 12, yaw: 0, pitch: 0 }), ""],
  ["unknown layer", JSON.stringify({ ...taiping, under: false }), ""],
  ["lower level over water", JSON.stringify({ ...bridge, under: true }, null, 2), ""],
  ["lower level at the default entrance", JSON.stringify({ ...jiangge, under: true }, null, 2), ""],
] as const) {
  test("keep the original bytes and allow play after " + reason, async ({ page }) => {
    // An explicit link must open at the same entrance as a clean visit,
    // even when this build's default camera has been adjusted.
    if (place) await start(page, place);
    const entrance = place ? await position(page) : jiangge;
    await seed(page, raw);
    await start(page, place);
    await expect(page.locator("#location")).toHaveText(place ? "太平老街" : "杜甫江阁");
    expect(await position(page)).toEqual(entrance);
    await expect(page.locator("#notice")).toContainText("保存");
    await step(page, "e");
    await hide(page);
    await expect(page.locator("#notice")).toContainText("未保存");
    expect(await saved(page)).toBe(raw);
  });
}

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
