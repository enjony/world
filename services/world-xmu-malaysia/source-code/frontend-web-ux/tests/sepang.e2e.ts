import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import type { Entry } from "../../development-automation/parts";

const inventory: Entry[] = JSON.parse(
  readFileSync(new URL("../../../dist/resources.json", import.meta.url), "utf8"),
);
const plate = (stage: string, code: string) =>
  inventory.find(
    (r) => r.name.startsWith("plate-" + stage + "-") && r.name.endsWith("-" + code + ".webp"),
  )!;
const ready = async (page: Page) =>
  expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
const files = (page: Page) =>
  page.evaluate(() =>
    (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).map((r) => ({
      url: new URL(r.name).pathname.slice(1),
      size: r.transferSize,
      start: r.startTime,
    })),
  );
const loaded = async (page: Page, asset: Entry) =>
  (await files(page)).filter((r) => asset.urls.includes(r.url));
const detail = plate("detail", "mall");
const study = plate("study", "mall");

test("Sepang plans and site meshes follow visits, keep panel zoom and reuse immutable parts", async ({
  page,
}) => {
  await page.goto("/?prefetch=0");
  await ready(page);
  expect(
    (await files(page)).filter((r) => /\/(?:sepang-|plate-|site-plates-)/.test(r.url)),
  ).toEqual([]);
  await page.keyboard.press("m");
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-map-ready", "yes");
  await page.locator('[data-filter="街区"]').click();
  await expect(page.locator("#district-map path:visible")).toHaveCount(16);
  await expect(page.locator("#results [data-preview]")).toHaveCount(16);
  await expect(page).toHaveURL(/[?&]area=blocks/);
  await page.locator("#results [data-preview=sw2]").click();
  await expect(page.locator("[data-district=sw2]")).toHaveAttribute("data-selected", "");
  await expect(page.locator("#open-plates")).toBeHidden();
  await page.locator("#color-model").click();
  await expect(page.locator("#color-model")).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-filter="建筑"]').click();
  await expect(page.locator("#results [data-preview]")).toHaveCount(10);
  await page.locator("#results [data-preview=mall]").click();
  await expect(page.locator("#world")).toHaveAttribute("data-sites", /\bmall\b/);
  await expect(page.locator("#site-english")).toHaveText("KIPMall Kota Warisan");
  const url = page.url();
  expect(
    (await files(page)).filter((r) => /\/(?:plate-|site-plates-|sepang-erl-)/.test(r.url)),
  ).toEqual([]);
  const started = await page.evaluate(() => performance.now());
  await page.locator("#open-plates").click();
  const image = page.locator(".plate-paper img");
  await expect(image).toHaveAttribute("alt", /精建/);
  await expect(image).toHaveJSProperty("naturalWidth", 3200);
  await expect(image).toHaveJSProperty("naturalHeight", 2200);
  const parts = await loaded(page, detail);
  expect(parts).toHaveLength(detail.urls.length);
  expect(parts.every((p) => p.start >= started && p.size > 0)).toBe(true);
  expect(await loaded(page, study)).toEqual([]);
  await page.locator("#plate-zoom").click();
  const paper = page.locator(".plate-paper");
  await paper.evaluate((el) => el.scrollTo(130, 110));
  await page.locator("#plate-study").click();
  await expect(image).toHaveAttribute("alt", /白模/);
  await expect(paper).toHaveJSProperty("scrollLeft", 130);
  await expect(paper).toHaveJSProperty("scrollTop", 110);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#plate-save").click(),
  ]);
  expect(download.suggestedFilename()).toBe("XMUM-mall-study.webp");
  expect(
    createHash("sha256")
      .update(readFileSync(await download.path()))
      .digest("base64url"),
  ).toBe(study.hash);
  await page.keyboard.press("Escape");
  await expect(page.locator("#site-plates")).toHaveCount(0);
  await expect(page.locator("#inspection")).toBeVisible();
  expect(page.url()).toBe(url);
  await page.reload();
  await ready(page);
  await expect(page.locator("#site-english")).toHaveText("KIPMall Kota Warisan");
  expect(await loaded(page, detail)).toEqual([]);
  await page.locator("#open-plates").click();
  await expect(image).toHaveAttribute("alt", /精建/);
  const repeat = await loaded(page, detail);
  expect(repeat).toHaveLength(detail.urls.length);
  expect(repeat.every((p) => p.size === 0)).toBe(true);
});

test("a failed plate retries without losing the building, camera or other sheet", async ({
  page,
}) => {
  await page.route("**/" + detail.urls[0], (r) => r.abort(), { times: 1 });
  await page.goto("/sky-view?site=mall&prefetch=0");
  await ready(page);
  await page.locator("#open-plates").click();
  await expect(page.locator("#plate-retry")).toBeVisible();
  await expect(page.locator("#plate-save")).toBeHidden();
  await page.locator("#plate-retry").click();
  await expect(page.locator(".plate-paper img")).toHaveAttribute("alt", /精建/);
  await page.locator("#plate-close").click();
  await expect(page.locator("#inspection")).toBeVisible();
  await expect(page.locator("#world")).toHaveAttribute("data-model", "whitebox");
});

test.describe("Sepang on a phone", () => {
  test.use({
    viewport: { width: 360, height: 760 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  test("inspect the mall, plan a clinic trip, enter a shopfront and reload off campus", async ({
    page,
  }) => {
    await page.goto("/sky-view?mode=sandbox&area=buildings&prefetch=0");
    await ready(page);
    await page.locator("#query").tap();
    await page.locator("#results [data-preview=mall]").tap();
    await expect(page.locator(".pin[data-place=mall]")).toBeInViewport({ ratio: 1 });
    await page.locator("#open-plates").tap();
    await expect(page.locator("#plate-save")).toBeInViewport({ ratio: 1 });
    await page.locator("#plate-zoom").tap();
    await page.locator("#plate-study").tap();
    await expect(page.locator(".plate-paper img")).toHaveAttribute("alt", /白模/);
    await page.locator("#plate-close").tap();
    await page.locator("#query").tap();
    await page.locator('[data-filter="生活"]').tap();
    await expect(page.locator("#results [data-preview]")).toHaveCount(34);
    await page.locator("#query").fill("Klinik Cosmo");
    await page.locator("#results [data-guide=cosmo]").tap();
    await expect(page.locator("#route-start")).toBeEnabled();
    await expect(page.locator("#route-destination")).toContainText("Cosmo");
    await page.locator("#itinerary [data-action=direct]").tap();
    const body = page.locator("body");
    await expect(body).toHaveAttribute("data-panel", "walk");
    await expect(body).toHaveAttribute("data-place", "cosmo");
    await expect(page.locator("#world")).toHaveAttribute("data-sites", /\bavenue\b/);
    const pose = () => body.evaluate((el) => [el.dataset.x, el.dataset.z, el.dataset.yaw]);
    const clinic = await pose();
    await page.reload();
    await ready(page);
    expect(await pose()).toEqual(clinic);
    await expect(body).toHaveAttribute("data-place", "cosmo");
    await expect(page.locator("#world")).toHaveAttribute("data-sites", /\bavenue\b/);
  });
});
