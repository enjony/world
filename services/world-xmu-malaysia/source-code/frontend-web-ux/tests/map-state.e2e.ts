import { expect, test, type Page } from "@playwright/test";
import { saveKey } from "../src/progress";
import { start } from "../src/survey";
import { support } from "../src/landform";

const saved = JSON.stringify({
  campus: 377510,
  version: 1,
  evening: false,
  position: { ...start, feet: support(start.x, start.z), ride: "walk" },
});
test.use({ viewport: { width: 1366, height: 768 } });
test.beforeEach(async ({ context, baseURL }) => {
  await context.setStorageState({
    cookies: [],
    origins: [{ origin: baseURL!, localStorage: [{ name: saveKey, value: saved }] }],
  });
});
test.afterEach(async ({ page }) => {
  expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBe(saved);
});

async function map(page: Page, mode: "sandbox" | "whitebox") {
  await expect(
    page.locator("body[data-ready=yes][data-panel=map][data-map-ready=yes] #world"),
  ).toHaveAttribute("data-model", mode, { timeout: 32000 });
}
const framing = (page: Page) =>
  page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const { x, z, dusk, turn, elevation, zoom } = document.body.dataset;
    return {
      x,
      z,
      dusk,
      turn,
      elevation,
      zoom,
      here: document.getElementById("here")!.style.transform,
    };
  });
async function switchAndReload(page: Page, mode: "sandbox" | "whitebox") {
  const pose = await framing(page);
  await page.locator(mode === "sandbox" ? "#color-model" : "#white-model").click();
  await map(page, mode);
  expect(await framing(page)).toEqual(pose);
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toMatchObject({
    mode,
    prefetch: "0",
  });
  await page.reload();
  await map(page, mode);
  expect(await framing(page)).toEqual(pose);
}

test("opening the map from a named walking preview keeps its framing on mode change and reload", async ({
  page,
}) => {
  await page.goto("/?place=A3&time=dusk&prefetch=0");
  await page.locator("#mapButton").click({ timeout: 32000 });
  await map(page, "sandbox");
  await switchAndReload(page, "whitebox");
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toMatchObject({
    place: "A3",
    time: "dusk",
  });
});

test("a fitted walking route keeps its framing on mode change and reload", async ({ page }) => {
  await page.goto("/sky-view?prefetch=0");
  await map(page, "whitebox");
  const overview = await framing(page);
  await page.locator("#results [data-guide=A3]").click();
  await expect(page.locator("#route-start")).toBeVisible();
  expect((await framing(page)).zoom).not.toBe(overview.zoom);
  await switchAndReload(page, "sandbox");
  await expect(page.locator("#route-destination")).toContainText("百姓大楼");
  await expect(page.locator("#route-start")).toBeVisible();
  await page.locator("[data-action=cancelRoute]").click();
  expect(new URL(page.url()).searchParams.has("route")).toBe(false);
  await page.reload();
  await map(page, "sandbox");
  await expect(page.locator("#itinerary")).toBeHidden();
});

test("a copied view near the map boundary reopens where it was rotated", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/sky-view?zoom=0.1&prefetch=0");
  await map(page, "whitebox");
  await page.mouse.move(765, 492);
  await page.mouse.down();
  await page.mouse.move(765, 312, { steps: 6 });
  await page.mouse.up();
  await page.locator("[data-action=rotate]").click();
  const pose = await framing(page);
  await page.locator("#map-layers").click();
  await page.locator("#view-link").click();
  const link = new URL(await page.locator("#link-text").inputValue());
  expect(link.origin).toBe(new URL(page.url()).origin);
  await page.goto(link.href);
  await map(page, "whitebox");
  expect(await framing(page)).toEqual(pose);
});

for (const [key, panel] of [
  ["/", "help"],
  ["p", "album"],
] as const) {
  test(
    "closing " + panel + " returns to the same sky view without loading walking assets",
    async ({ page }) => {
      const walking: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (/\/(walk-controls|ambient|reflections|turf|shade-trees)[.-]/.test(path))
          walking.push(path);
      });
      await page.goto("/sky-view?mode=whitebox&site=A3&prefetch=0");
      await map(page, "whitebox");
      await page.locator("#north").click();
      const pose = await framing(page),
        url = page.url();
      await page.keyboard.press(key);
      await expect(page.locator("body")).toHaveAttribute("data-panel", panel);
      await page.keyboard.press("Escape");
      await expect(page.locator("#collection")).toBeHidden();
      expect(walking).toEqual([]);
      await map(page, "whitebox");
      expect(page.url()).toBe(url);
      await expect(page.locator("#inspection")).toBeVisible();
      expect(await framing(page)).toEqual(pose);
    },
  );
}

test("a new inspection or route replaces the previous map bookmark", async ({ page }) => {
  await page.goto("/sky-view?site=A3&prefetch=0");
  await map(page, "whitebox");
  await page.locator("#color-model").click();
  await map(page, "sandbox");
  const params = () => new URL(page.url()).searchParams;
  await page.locator("#route-site").click();
  await expect(page.locator("#route-start")).toBeVisible();
  expect(params().has("site")).toBe(false);
  expect(params().get("route")).toBe("A3");
  await page.locator("[data-guide=D6]").click();
  await expect(page.locator("#route-start")).toBeVisible();
  const route = await framing(page);
  await page.reload();
  await map(page, "sandbox");
  await expect(page.locator("#route-start")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-guiding", "D6");
  expect(await framing(page)).toEqual(route);
  await page.locator("[data-preview=LY3]").click();
  expect(params().get("site")).toBe("LY3");
  expect(params().has("route")).toBe(false);
  await page.locator("#unselect").click();
  await page.reload();
  await map(page, "sandbox");
  await expect(page.locator("#inspection")).toBeHidden();
  await expect(page.locator("#itinerary")).toBeHidden();
});

test("a shared site keeps new layers and framing without writing each drag to history", async ({
  page,
}) => {
  await page.goto("/sky-view?site=A3&labels=0&trees=0&prefetch=0");
  await map(page, "whitebox");
  const initial = page.url();
  await page.mouse.move(800, 310);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(950, 340, { steps: 8 });
  await page.mouse.up({ button: "right" });
  expect(page.url()).toBe(initial);
  await page.locator("#frame-site").click();
  const focused = await framing(page);
  expect(Number(focused.turn)).toBeGreaterThan(1);
  await page.locator("#map-layers").click();
  await page.locator("#names-layer").click();
  await page.locator("#trees-layer").click();
  await map(page, "whitebox");
  await page.reload();
  await map(page, "whitebox");
  expect(await framing(page)).toEqual(focused);
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  for (const id of ["names-layer", "trees-layer"])
    await expect(page.locator("#" + id)).toHaveAttribute("aria-pressed", "true");
});

test("a mode change during initial route planning keeps the fitted camera on reload", async ({
  page,
}) => {
  const planner = /\/assets\/footpath-.*\.js$/;
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(planner, async (route) => {
    await wait;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(planner),
      page.goto("/sky-view?mode=sandbox&route=D6&prefetch=0", { waitUntil: "domcontentloaded" }),
    ]);
    await map(page, "sandbox");
    await page.locator("#white-model").click();
    await map(page, "whitebox");
    const overview = await framing(page);
    release();
    await expect(page.locator("#route-start")).toBeVisible();
    const fitted = await framing(page);
    expect(fitted.zoom).not.toBe(overview.zoom);
    await page.reload();
    await map(page, "whitebox");
    await expect(page.locator("#route-start")).toBeVisible();
    expect(await framing(page)).toEqual(fitted);
  } finally {
    release();
  }
});
