import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Entry } from "../../development-automation/parts";

const inventory: Entry[] = JSON.parse(
  readFileSync(new URL("../../../dist/resources.json", import.meta.url), "utf8"),
);
function treeParts(preview: boolean, white = false) {
  return inventory
    .filter(
      (row) =>
        row.preview === preview &&
        (white ? /^(spray|frond)\./ : /^(spray|frond|palm|bark)\./).test(row.name),
    )
    .flatMap((row) => row.urls.map((url) => "/" + url))
    .sort();
}
const all = new Set([...treeParts(true), ...treeParts(false)]);
async function hiddenMap(page: Page, query: string) {
  // Watch request starts too, including speculative requests still in flight.
  const requests: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (all.has(path)) requests.push(path);
  });
  await page.goto("/sky-view?trees=0&" + query);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await ready(page);
  await expect(page.locator("#trees-layer")).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
      ),
  );
  expect(requests).toEqual([]);
  return () => [...requests].sort();
}
const ready = (page: Page) => expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");
const frame = (page: Page) =>
  page.locator("#world").screenshot({ style: "#ui {visibility:hidden!important}" });
const toggle = (page: Page) => page.locator("#trees-layer").click();

test("a tree-free whitebox opens without masks and restores exactly after a layer round trip", async ({
  page,
}) => {
  const requests = await hiddenMap(page, "prefetch=0");
  const bare = await frame(page);
  await page.locator("#map-layers").click();
  await toggle(page);
  await expect.poll(requests).toEqual(treeParts(true, true));
  await ready(page);
  const planted = await frame(page);
  expect(planted.equals(bare)).toBe(false);
  await toggle(page);
  await expect.poll(async () => (await frame(page)).equals(bare)).toBe(true);
  await toggle(page);
  await expect.poll(async () => (await frame(page)).equals(planted)).toBe(true);
  expect(requests()).toEqual(treeParts(true, true));
});

test("a hidden overview starts no foliage hints and the first walk supplies the missing trees", async ({
  page,
}) => {
  const requests = await hiddenMap(page, "mode=sandbox&zoom=.24");
  await page.locator(".resume").click();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk", { timeout: 32000 });
  expect(requests().filter((url) => treeParts(true).includes(url))).toEqual(treeParts(true));
  await page.keyboard.press("m");
  await ready(page);
  await expect(page.locator("#trees-layer")).toHaveAttribute("aria-pressed", "false");
});

test("a hidden close sandbox requests only full tree materials when shown", async ({ page }) => {
  const requests = await hiddenMap(page, "mode=sandbox&zoom=1&prefetch=0");
  await page.locator("#map-layers").click();
  await toggle(page);
  await expect.poll(requests).toEqual(treeParts(false));
  await ready(page);
  await page.locator("#map-layers").click();
  await page.locator(".resume").click();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk", { timeout: 32000 });
  expect(requests()).toEqual(treeParts(false));
});

test("a missing leaf mask keeps the layer out of the frame until explicit retry", async ({
  page,
}) => {
  let tries = 0;
  await page.route(/\/assets\/frond-compact-.*\.webp$/, (route) =>
    ++tries === 1 ? route.fulfill({ status: 503, body: "temporary failure" }) : route.continue(),
  );
  const requests = await hiddenMap(page, "mode=whitebox&prefetch=0");
  const bare = await frame(page);
  await page.locator("#map-layers").click();
  await toggle(page);
  await expect(page.locator("body")).toHaveAttribute("data-map-ready", "no");
  expect((await frame(page)).equals(bare)).toBe(true);
  await page.locator("#map-layers").click();
  await page.locator("#retry-map").click();
  await ready(page);
  expect(tries).toBe(2);
  expect(requests().filter((path) => path.includes("/spray-"))).toHaveLength(1);
  expect((await frame(page)).equals(bare)).toBe(false);
});

test("switching a tree-free mobile map to color defers compact textures until they are needed", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  try {
    const requests = await hiddenMap(page, "zoom=1&prefetch=0");
    await page.locator("#color-model").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-model", "sandbox");
    await ready(page);
    expect(requests()).toEqual([]);
    await page.locator("#map-layers").tap();
    await page.locator("#trees-layer").tap();
    await expect.poll(requests).toEqual(treeParts(true));
    await ready(page);
  } finally {
    await page.close();
  }
});
