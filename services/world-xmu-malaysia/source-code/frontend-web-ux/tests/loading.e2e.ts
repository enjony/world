import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { canteens, local } from "../src/survey";
import type { Entry } from "../../development-automation/parts";

// A full texture may be either one WebP or several encoded parts. Test
// exactly the filenames emitted by this production build, including both.
const inventory: Entry[] = JSON.parse(
  readFileSync(new URL("../../../dist/resources.json", import.meta.url), "utf8"),
);
const shared = /^(?:granite|ceramic|palm|bark|grass|spray|frond)\.webp$/;
function materialFiles(preview: boolean, include: (name: string) => boolean) {
  return inventory
    .filter((e) => e.preview === preview && include(e.name))
    .flatMap((e) => e.urls.map((u) => u.split("/").at(-1)!))
    .sort();
}
const mapParts = (preview: boolean) => materialFiles(preview, (name) => shared.test(name));
const detailedFiles = new Set(
  materialFiles(false, (name) => inventory.some((i) => i.preview && i.name === name)),
);

const atlas = /^(map-tools-|map-finishes-|parcels-|cladding-)/;
const survey = /^(map-finishes-|parcels-|cladding-)/;
function expectOverview(items: string[]) {
  expect(items.some((k) => /^map-tools-.*\.js$/.test(k))).toBe(true);
  expect(items.filter((k) => survey.test(k))).toEqual([]);
}
async function expectDetail(page: Page) {
  await expect
    .poll(async () => (await names(page)).filter((k) => /^parcels-/.test(k)).length)
    .toBe(4);
  await waitMap(page);
  expect((await names(page)).some((k) => /^cladding-/.test(k))).toBe(true);
}
const ground =
  /^(?:sky-|tarmac-|pavers-|ambient-|rain-|shade-trees-|turf-|foyer-|canteen-|reflections-|memorial-|waterfront-detail-)/;
const optional = /^(?:album|footpath|bicycle|moving-parts|traveller|feedback)-/;
const bronze = /^casting-.*\.(?:glb|bin)$/;
const ready = (page: Page) =>
  expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 30000 });
const waitMap = (page: Page) =>
  expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");

async function resources(page: Page) {
  return page.evaluate(() => {
    const start = performance.getEntriesByName("xmum-playable")[0]!.startTime;
    const files = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((r) => r.name.startsWith(location.origin + "/assets/"))
      .map((r) => ({ file: r.name.split("/").at(-1)!, size: r.transferSize, start: r.startTime }));
    return { start, files, bytes: files.reduce((a, b) => a + b.size, 0) };
  });
}
const names = async (page: Page) => (await resources(page)).files.map((e) => e.file);
const faults = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  faults.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("request", (r) => {
    if (new URL(r.url()).origin !== baseURL || r.url().includes("/api/save")) errors.push(r.url());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
});
test.afterEach(async ({ page }) => expect(faults.get(page)).toEqual([]));

test("cold walk, immutable repeat, map on demand and save-aware restart without prefetch", async ({
  page,
}) => {
  await page.goto("/?prefetch=0");
  await ready(page);
  const cold = await resources(page);
  const initial = cold.files.map((r) => r.file);
  expect(cold.bytes).toBeGreaterThan(100_000);
  expect(initial.some((k) => /^casting-compact-.*\.glb$/.test(k))).toBe(true);
  expect(initial.some((k) => /^ambient-/.test(k))).toBe(true);
  expect(initial.some((k) => /^walk-controls-.*\.js$/.test(k))).toBe(true);
  expect(
    initial.some(
      (k) =>
        atlas.test(k) || detailedFiles.has(k) || optional.test(k) || /^(foyer|canteen)-/.test(k),
    ),
  ).toBe(false);
  await page.reload();
  await ready(page);
  const repeat = await resources(page);
  expect(repeat.files.map((r) => r.file).sort()).toEqual(initial.sort());
  expect(repeat.files.filter((r) => r.size > 0)).toEqual([]);
  await page.keyboard.press("m");
  await waitMap(page);
  const onDemand = await names(page);
  expectOverview(onDemand);
  expect(onDemand.filter((k) => detailedFiles.has(k))).toEqual([]);
  await page.locator("[data-action=locate]").click();
  await expectDetail(page);
  await page.getByRole("searchbox").fill("运动场");
  await page.locator("#results [data-place=field]").click();
  await expect(page.locator("body")).toHaveAttribute("data-place", "field");
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(page.locator("body")).toHaveAttribute("data-place", "field");
  const field = await names(page);
  expect(
    field.filter(
      (k) =>
        atlas.test(k) ||
        bronze.test(k) ||
        detailedFiles.has(k) ||
        optional.test(k) ||
        /^(foyer|memorial)-/.test(k),
    ),
  ).toEqual([]);
  for (let visit = 0; visit < 2; visit++) {
    await page.keyboard.press("p");
    await expect(page.locator("dialog .photos")).toBeVisible();
    expect((await names(page)).filter((k) => optional.test(k))).toEqual([
      expect.stringMatching(/^album-/),
    ]);
    await page.keyboard.press("Escape");
  }
  console.log(
    JSON.stringify({
      cold: cold.bytes,
      repeat: repeat.bytes,
      assets: initial.length,
      field: field.length,
    }),
  );
});

test("glass and deck lights load at the lake, stay out of the atlas and reuse the cached module", async ({
  page,
}) => {
  const shore = async () =>
    (await resources(page)).files.filter((f) => /^waterfront-detail-.*\.js$/.test(f.file));
  await page.goto("/?place=gate&prefetch=0");
  await ready(page);
  await afterStartup(page);
  expect(await shore()).toEqual([]);
  for (const code of ["bridge", "island"]) {
    await page.keyboard.press("m");
    await waitMap(page);
    if (code === "bridge") expect(await shore()).toEqual([]);
    await page.locator("#results [data-place=" + code + "]").click();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    await expect.poll(shore).toHaveLength(1);
    expect((await shore())[0]!.size).toBeGreaterThan(0);
  }
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(page.locator("body")).toHaveAttribute("data-place", "island");
  expect(await shore()).toHaveLength(1);
  expect((await shore())[0]!.size).toBe(0);
});

test("bicycle downloads on the first ride, then reuses the module and the browser cache", async ({
  page,
}) => {
  await page.goto("/?place=field&prefetch=0");
  await ready(page);
  const body = page.locator("body");
  const moduleFiles = async () =>
    (await resources(page)).files.filter((r) => /^bicycle-.*\.js$/.test(r.file));
  await afterStartup(page);
  expect(await moduleFiles()).toEqual([]);
  for (let ride = 0; ride < 2; ride++) {
    await page.keyboard.press("e");
    await expect(body).toHaveAttribute("data-ride", "bike");
    await expect.poll(moduleFiles).toHaveLength(1);
    expect((await moduleFiles())[0]!.size).toBeGreaterThan(0);
    if (!ride) {
      await page.keyboard.press("e");
      await expect(body).toHaveAttribute("data-ride", "walk");
    }
  }
  await page.keyboard.press("m");
  await waitMap(page);
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(body).toHaveAttribute("data-ride", "bike");
  await expect.poll(moduleFiles).toHaveLength(1);
  expect((await moduleFiles())[0]!.size).toBe(0);
  await page.keyboard.press("e");
  await expect(body).toHaveAttribute("data-ride", "walk");
  await page.keyboard.press("m");
  await waitMap(page);
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(body).toHaveAttribute("data-ride", "walk");
  await afterStartup(page);
  expect(await moduleFiles()).toEqual([]);
});

test("dining rooms load on approach, stay off the atlas and reuse the cached module", async ({
  page,
}) => {
  const hall = async () =>
    (await resources(page)).files.filter((r) => /^canteen-.*\.js$/.test(r.file));
  await page.goto("/sky-view?mode=sandbox&site=D6&prefetch=0");
  await ready(page);
  await waitMap(page);
  expect(await hall()).toEqual([]);
  await page.goto("/?place=D6&prefetch=0");
  await ready(page);
  await afterStartup(page);
  expect(await hall()).toEqual([]);
  await page.keyboard.down("w");
  await expect.poll(hall).toHaveLength(1);
  await page.keyboard.up("w");
  expect((await hall())[0]!.size).toBeGreaterThan(0);
  for (const site of canteens) {
    const p = local(site.base, 0, site.front + 2);
    await page.goto("/?x=" + p.x + "&z=" + p.z + "&yaw=" + site.base.yaw + "&prefetch=0");
    await ready(page);
    expect(await hall()).toHaveLength(1);
    expect((await hall())[0]!.size).toBe(0);
    await page.keyboard.press("m");
    await waitMap(page);
    await page.keyboard.press("m");
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    expect(await hall()).toHaveLength(1);
  }
});

test("A3 foyer only loads on approach or an indoor resume, even without prefetch", async ({
  page,
}) => {
  await page.goto("/?place=gate&prefetch=0");
  await ready(page);
  const hall = async () => (await names(page)).filter((name) => /^foyer-.*\.js$/.test(name));
  expect(await hall()).toEqual([]);
  await page.keyboard.press("m");
  await waitMap(page);
  await page.locator("#results [data-place=A3]").click();
  await expect.poll(hall).toHaveLength(1);
  await page.keyboard.press("m");
  await waitMap(page);
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  expect(await hall()).toHaveLength(1);
  await page.goto("/?x=0&z=-4.1&yaw=0&pitch=0&prefetch=0");
  await ready(page);
  await expect(page.locator("#location")).toHaveText("百姓大楼门厅");
  expect(await hall()).toHaveLength(1);
  await page.goto("/?x=-18&z=-6.62&yaw=-1.57&pitch=0&prefetch=0");
  await ready(page);
  await expect(page.locator("#location")).toHaveText("百姓大楼侧廊");
  const resumed = await resources(page);
  expect(resumed.files.filter(({ file }) => /^foyer-.*\.js$/.test(file))).toMatchObject([
    { size: 0 },
  ]);
  expect(resumed.files.filter(({ file }) => /^canteen-|^footpath-|^bicycle-/.test(file))).toEqual(
    [],
  );
});

test("atlas stays independent of walk, detail follows zoom, then enter the avenue", async ({
  page,
}) => {
  await page.goto("/sky-view?mode=sandbox&prefetch=0");
  await ready(page);
  await waitMap(page);
  const overview = await names(page);
  expectOverview(overview);
  expect(overview.some((k) => /^walk-controls-/.test(k))).toBe(false);
  expect(
    overview.filter((k) => ground.test(k) || detailedFiles.has(k) || optional.test(k)),
  ).toEqual([]);
  await page.locator("[data-action=locate]").click();
  await expect
    .poll(async () => (await names(page)).filter((k) => /^granite-\d+-/.test(k)).length)
    .toBeGreaterThan(0);
  await expectDetail(page);
  expect((await names(page)).filter((k) => ground.test(k))).toEqual([]);
  await page.getByRole("searchbox").fill("陈嘉庚");
  await page.locator("#results [data-place=statue]").click();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await expect
    .poll(async () => (await names(page)).filter((k) => /^casting-\d+-/.test(k)).length)
    .toBe(5);
  const both = await names(page);
  expect(both.some((k) => /^walk-controls-.*\.js$/.test(k))).toBe(true);
  expect(both.filter((k) => /^turf-.*\.js$/.test(k))).toHaveLength(1);
  expect(both.filter((k) => /^reflections-.*\.js$/.test(k))).toHaveLength(1);
  expect(both.some((k) => /^ambient-/.test(k))).toBe(true);
  expect(new Set(both).size).toBe(both.length);
});

async function measureHints(page: Page, saveData: boolean, hold = false) {
  // Model the Network Information API. The cancellation case holds hints
  // until aborted. All explicit requests still reach the built service.
  await page.addInitScript(
    ({ saveData, hold }) => {
      const link = Object.assign(new EventTarget(), {
        effectiveType: "4g",
        rtt: 50,
        downlink: 10,
        saveData,
      });
      Object.defineProperty(navigator, "connection", { value: link, configurable: true });
      const stats = { max: 0, low: 0, active: 0, first: Infinity };
      Object.assign(window, { stats });
      const real = window.fetch.bind(window);
      const fetchWithStats = async (url: RequestInfo | URL, options?: RequestInit) => {
        if (options?.priority !== "low") return real(url, options);
        stats.first = Math.min(stats.first, performance.now());
        stats.low++;
        stats.max = Math.max(stats.max, ++stats.active);
        try {
          if (hold)
            await new Promise<never>((_, reject) => {
              const signal = options.signal!;
              signal.addEventListener("abort", () => reject(signal.reason), { once: true });
            });
          return await real(url, options);
        } finally {
          stats.active--;
        }
      };
      Object.assign(window, { fetch: fetchWithStats });
    },
    { saveData, hold },
  );
  return () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            stats: { max: number; low: number; first: number; active: number };
          }
        ).stats,
    );
}
const afterStartup = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
      ),
  );

test("restoring a flight honours the entry URL's prefetch opt-out after movement clears it", async ({
  page,
}) => {
  const status = await measureHints(page, false);
  await page.goto("/?prefetch=0");
  await ready(page);
  await page.keyboard.press("f");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
  await page.keyboard.press("m");
  await waitMap(page);
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
  await afterStartup(page);
  expect((await status()).low).toBe(0);
  await page.keyboard.press("m");
  await waitMap(page);
  expectOverview(await names(page));
  await page.locator("[data-action=locate]").click();
  await expectDetail(page);
  expect((await status()).low).toBe(0);
});

function disableSaver(page: Page) {
  return page.evaluate(() => {
    const link = (navigator as unknown as { connection: EventTarget & { saveData: boolean } })
      .connection;
    link.saveData = false;
    link.dispatchEvent(new Event("change"));
  });
}

const fullSky = materialFiles(false, (name) => name === "sky.webp");
const skyRequests = async (page: Page) =>
  (await names(page)).filter((name) => fullSky.includes(name)).sort();

test("a stationary clean view redraws when the detailed sky arrives", async ({ page }) => {
  await measureHints(page, true);
  await page.goto("/?clean=1&clock=0&x=0&z=150&y=90&yaw=.7&pitch=.65");
  await ready(page);
  await afterStartup(page);
  expect(fullSky.length).toBeGreaterThan(0);
  expect(await skyRequests(page)).toEqual([]);
  // Only sky in this crop. The clock and camera stay fixed throughout.
  const crop = () => page.screenshot({ clip: { x: 172, y: 60, width: 670, height: 204 } });
  const opening = await crop();
  await disableSaver(page);
  await expect.poll(() => skyRequests(page)).toEqual(fullSky);
  await expect.poll(async () => (await crop()).equals(opening)).toBe(false);
  // Promotion must settle without depending on player input or an animation.
  const clear = await crop();
  await afterStartup(page);
  expect((await crop()).equals(clear)).toBe(true);
});

for (const [surface, view] of [
  ["lake", "place=bridge"],
  ["entrance glass", "x=0&y=1.68&z=7.1&yaw=0&pitch=.05"],
  ["foyer floor", "x=1.44&y=1.61&z=-4.34&yaw=.19&pitch=-.39"],
] as const)
  test(
    "the " + surface + " reflection settles with late textures at a fixed pose",
    async ({ page }) => {
      const status = await measureHints(page, true);
      await page.goto("/?clean=1&clock=.8&" + view);
      await ready(page);
      await afterStartup(page);
      expect((await status()).low).toBe(0);
      const initial = await page.screenshot();
      await disableSaver(page);
      await expect.poll(() => skyRequests(page)).toEqual(fullSky);
      await page.waitForLoadState("networkidle");
      await afterStartup(page);
      const settled = await page.screenshot();
      expect(initial.equals(settled)).toBe(false);
      // An aspect change invalidates every projected mirror. Returning to
      // exactly the original view must not reveal any previously stale pixels.
      const size = page.viewportSize()!;
      await page.setViewportSize({ ...size, width: size.width - 50 });
      await afterStartup(page);
      await page.setViewportSize(size);
      await afterStartup(page);
      expect((await page.screenshot()).equals(settled)).toBe(true);
    },
  );

test("idle requests start after first play, respect Data Saver and cap at two low priority parts", async ({
  page,
}) => {
  const status = await measureHints(page, true);
  await page.goto("/");
  await ready(page);
  await afterStartup(page);
  const base = await resources(page);
  expect(base.files.some((e) => detailedFiles.has(e.file))).toBe(false);
  expect((await status()).low).toBe(0);
  await disableSaver(page);
  await expect.poll(async () => (await status()).low).toBeGreaterThan(5);
  const result = await status();
  expect(result.max).toBe(2);
  expect(result.first).toBeGreaterThan(base.start);
  await expect.poll(() => skyRequests(page)).toEqual(fullSky);
  const after = await resources(page);
  const files = after.files.filter((e) => detailedFiles.has(e.file));
  expect(files.length).toBeGreaterThan(1);
  expect(files.every((f) => f.start > base.start)).toBe(true);
  expect(after.files.some((e) => atlas.test(e.file))).toBe(false);
  expect(new Set(files.map((f) => f.file)).size).toBe(files.length);
});

test("offline, hidden and slow states suspend hints while map details remain available on demand", async ({
  page,
}) => {
  const status = await measureHints(page, false, true);
  await page.goto("/?place=field");
  await ready(page);
  const active = async () => (await status()).active;
  await expect.poll(active).toBe(2);
  await page.context().setOffline(true);
  await expect.poll(active).toBe(0);
  await page.context().setOffline(false);
  await expect.poll(active).toBe(2);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(active).toBe(0);
  await page.evaluate(() => {
    const link = (navigator as unknown as { connection: EventTarget & { effectiveType: string } })
      .connection;
    link.effectiveType = "3g";
    link.dispatchEvent(new Event("change"));
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.keyboard.press("m");
  await waitMap(page);
  await page.locator("[data-action=locate]").click();
  await expect
    .poll(async () => (await names(page)).some((k) => /^granite-\d+-/.test(k)))
    .toBe(true);
  await waitMap(page);
  expect((await status()).low).toBe(4);
  expect(await active()).toBe(0);
});

for (const [width, height, query, zoomed] of [
  [800, 900, "place=field", false],
  [3000, 1800, "", true],
  [1280, 720, "place=field&zoom=invalid", true],
  [1280, 720, "site=A3", true],
  [1280, 720, "site=A3&zoom=.35", false],
] as const)
  test("map startup uses its actual zoom at " + width + "px " + query, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/sky-view?mode=sandbox&prefetch=0&" + query);
    await ready(page);
    await waitMap(page);
    const zoom = Number(await page.locator("body").getAttribute("data-zoom"));
    expect(zoom >= 0.55).toBe(zoomed);
    const cold = await resources(page);
    const current = mapParts(!zoomed),
      other = mapParts(zoomed);
    const materials = cold.files
      .map((f) => f.file)
      .filter((f) => current.includes(f) || other.includes(f))
      .sort();
    console.log(JSON.stringify({ width, zoom, bytes: cold.bytes, materials: materials.length }));
    expect(materials).toEqual(current);
    expect(cold.files.filter((f) => ground.test(f.file))).toEqual([]);
    await page.reload();
    await ready(page);
    await waitMap(page);
    const repeat = await resources(page);
    expect(repeat.files.map((f) => f.file).sort()).toEqual(cold.files.map((f) => f.file).sort());
    expect(repeat.bytes).toBe(0);
  });

test("overview prefetch follows readiness and the zoom reuses every part", async ({ page }) => {
  const status = await measureHints(page, false);
  await page.goto("/sky-view?mode=sandbox");
  await ready(page);
  await waitMap(page);
  const full = mapParts(false);
  await expect.poll(async () => (await status()).low).toBeGreaterThan(0);
  await expect.poll(async () => (await status()).active).toBe(0);
  const before = await resources(page);
  const hints = before.files.filter((f) => full.includes(f.file));
  expect(hints.length).toBeGreaterThan(0);
  expect(hints.length).toBeLessThan(full.length);
  expect(hints.every((f) => f.start > before.start)).toBe(true);
  expect((await status()).max).toBeLessThanOrEqual(2);
  await page.locator("[data-action=locate]").click();
  await expect
    .poll(async () => (await names(page)).filter((f) => full.includes(f)).length)
    .toBe(full.length);
  await waitMap(page);
  const both = await names(page);
  expect(both.filter((f) => full.includes(f)).sort()).toEqual(full);
  expect(both.filter((f) => ground.test(f))).toEqual([]);
});

test("touch screens avoid the desktop pass and high resolution sources", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
  });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/?place=field&prefetch=0");
    await ready(page);
    const cold = await resources(page);
    expect(cold.bytes).toBeGreaterThan(100_000);
    await page.reload();
    await ready(page);
    const repeat = await resources(page);
    expect(repeat.files.map((f) => f.file).sort()).toEqual(cold.files.map((f) => f.file).sort());
    expect(repeat.bytes).toBe(0);
    console.log(
      JSON.stringify({
        touchCold: cold.bytes,
        touchRepeat: repeat.bytes,
        items: repeat.files.length,
      }),
    );
    await page.locator("nav [data-action=map]").tap();
    await waitMap(page);
    await page.locator("[data-action=locate]").tap();
    await page.locator("[data-action=zoomIn]").tap();
    await expect
      .poll(async () => Number(await page.locator("body").getAttribute("data-zoom")))
      .toBeGreaterThan(0.55);
    await waitMap(page);
    await page.getByRole("button", { name: "返回漫游" }).tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    const items = await names(page);
    expect(items.filter((k) => /^ambient-/.test(k) || detailedFiles.has(k))).toEqual([]);
    expect(items.some((k) => survey.test(k))).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
