import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 20000 });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}
async function requests(page: Page) {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((e) => {
        const r = e as PerformanceResourceTiming;
        return {
          path: new URL(r.name).pathname,
          bytes: r.transferSize,
          raw: r.decodedBodySize,
          start: r.startTime,
        };
      })
      .filter((e) => e.path.startsWith("/assets/")),
  );
}
const aerial = /^\/assets\/(cover|finishes|chart)-/;
const walking = /^\/assets\/(walk|relief|paving|leaf|heavens|palm|bark|bough)-/;
const evening = /^\/assets\/evening-/;
const fine =
  /^\/assets\/(fine-textures-|heavens-hd-|(?:paving|meadow|palm|bark|granite|tar|tiles)-\d+-)/;

test("cold walk never requests the atlas, repeat visit reuses hashed assets, M loads the interactive model once and the drawing stays optional", async ({
  page,
}) => {
  await page.goto("/?prefetch=0");
  await ready(page);
  const cold = await requests(page);
  expect(cold.some((r) => walking.test(r.path))).toBe(true);
  expect(cold.some((r) => /\/architecture-0-/.test(r.path))).toBe(true);
  expect(
    cold.some(
      (r) =>
        aerial.test(r.path) ||
        evening.test(r.path) ||
        fine.test(r.path) ||
        /^(\/assets\/)(lotus|recreation|routes|bicycle|exhibits|polished-stone)-/.test(r.path),
    ),
  ).toBe(false);
  expect(cold.every((r) => r.raw < 100000)).toBe(true);
  const transfer = cold.reduce((sum, r) => sum + r.bytes, 0);
  expect(transfer).toBeGreaterThan(200000);
  await page.goto("/?prefetch=0&repeat=1");
  await ready(page);
  const repeat = await requests(page);
  const reused = repeat.filter((r) => cold.some((c) => c.path === r.path) && r.bytes === 0);
  console.log(
    "Cold walk",
    cold.length,
    "assets",
    transfer,
    "bytes, repeat",
    reused.length,
    "cached of",
    repeat.length,
  );
  expect(reused.length).toBeGreaterThanOrEqual(cold.length - 1);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  const firstMap = await requests(page);
  expect(firstMap.some((r) => aerial.test(r.path))).toBe(false);
  expect(firstMap.filter((r) => r.path.startsWith("/assets/model-"))).toHaveLength(1);
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  const first = (await requests(page)).filter((r) => aerial.test(r.path));
  expect(first.some((r) => /finishes-0-/.test(r.path))).toBe(true);
  expect(first.some((r) => /cover-0-/.test(r.path))).toBe(true);
  expect(new Set(first.map((r) => r.path)).size).toBe(first.length);
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  const repeated = await requests(page);
  expect(repeated.filter((r) => aerial.test(r.path))).toHaveLength(first.length);
  expect(repeated.filter((r) => r.path.startsWith("/assets/model-"))).toHaveLength(1);
});

test("direct map requests only the shared kit, terrain and interactive model until explicit travel", async ({
  page,
}) => {
  await page.goto("/sky-view?prefetch=0");
  await ready(page);
  await expect(page.locator("#atlas")).toBeVisible();
  const map = await requests(page);
  expect(map.some((r) => aerial.test(r.path))).toBe(false);
  expect(map.some((r) => r.path.startsWith("/assets/land-"))).toBe(true);
  expect(map.some((r) => r.path.startsWith("/assets/model-"))).toBe(true);
  expect(map.some((r) => walking.test(r.path) || fine.test(r.path))).toBe(false);
  expect(map.every((r) => r.raw < 100000)).toBe(true);
  await page.locator("#browse").click();
  await page.locator("#places button").filter({ hasText: "湖畔荷塘" }).click();
  await page.locator('[data-action="visit"]').click();
  await expect(page.locator("#game")).toBeVisible();
  await expect
    .poll(async () => (await requests(page)).some((r) => r.path.startsWith("/assets/lotus-")))
    .toBe(true);
  const visit = await requests(page);
  expect(visit.some((r) => walking.test(r.path))).toBe(true);
  expect(visit.some((r) => fine.test(r.path))).toBe(false);
  expect(visit.filter((r) => r.path.includes("architecture-0-"))).toHaveLength(1);
});

test("on a fast network, desktop textures follow interactivity without duplicate requests", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        saveData: false,
        effectiveType: "4g",
        downlink: 12,
      }),
    });
  });
  await page.goto("/");
  await ready(page);
  const mark = await page.evaluate(
    () => performance.getEntriesByName("zhangzhou-interactive")[0]!.startTime,
  );
  await expect
    .poll(async () => (await requests(page)).filter((r) => fine.test(r.path)).length, {
      timeout: 15000,
    })
    .toBeGreaterThan(3);
  const downloads = (await requests(page)).filter((r) => fine.test(r.path));
  expect(downloads.every((r) => r.start > mark)).toBe(true);
  expect(new Set(downloads.map((r) => r.path)).size).toBe(downloads.length);
  console.log(
    "Interactive",
    Math.round(mark),
    "ms, first detail",
    Math.round(downloads[0]!.start),
    "ms",
  );
});
test("sunset is requested on first use and reused on repeat and restore", async ({ page }) => {
  await page.goto("/?prefetch=0");
  await ready(page);
  const parts = async () => (await requests(page)).filter((r) => evening.test(r.path));
  expect(await parts()).toHaveLength(0);
  await page.keyboard.press("t");
  await expect.poll(async () => (await parts()).length).toBeGreaterThan(0);
  const first = await parts();
  await page.keyboard.press("t");
  await page.keyboard.press("t");
  await expect(page.locator("[data-action=dusk]")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await ready(page);
  await expect(page.locator("[data-action=dusk]")).toHaveAttribute("aria-pressed", "true");
  const saved = await parts();
  expect(saved.map((p) => p.path).sort()).toEqual(first.map((p) => p.path).sort());
  expect(saved.every((p) => p.bytes === 0)).toBe(true);
});

test("phone, slow connections and data saver do not speculate", async ({ browser, baseURL }) => {
  for (const flag of ["phone", "saveData", "weak"]) {
    const phone = flag === "phone";
    const context = await browser.newContext({
      baseURL,
      hasTouch: phone,
      isMobile: phone,
      viewport: phone ? { width: 390, height: 844 } : { width: 1200, height: 800 },
    });
    try {
      if (!phone)
        await context.addInitScript((mode) => {
          Object.defineProperty(navigator, "connection", {
            configurable: true,
            value: Object.assign(new EventTarget(), {
              saveData: mode === "saveData",
              effectiveType: mode === "weak" ? "2g" : "4g",
            }),
          });
        }, flag);
      const page = await context.newPage();
      await page.goto("/");
      await ready(page);
      await page.waitForTimeout(650);
      const opening = await requests(page);
      expect(
        opening.some((r) => fine.test(r.path) || aerial.test(r.path)),
        flag,
      ).toBe(false);
      await page.locator("#mapButton").click();
      await expect(page.locator("#atlas")).toBeVisible();
      expect(
        (await requests(page)).some((r) => aerial.test(r.path) || fine.test(r.path)),
        flag,
      ).toBe(false);
      await page.locator("[data-action=drawing]").click();
      await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
      expect(
        (await requests(page)).some((r) => aerial.test(r.path)),
        flag,
      ).toBe(true);
    } finally {
      await context.close();
    }
  }
});

test("a failed survey leaves the walk usable and a retry reuses the completed chunks", async ({
  page,
}) => {
  let attempts = 0;
  let fail!: () => void;
  const release = new Promise<void>((done) => {
    fail = done;
  });
  const paths: string[] = [];
  page.on("request", (r) => {
    if (aerial.test(new URL(r.url()).pathname)) paths.push(new URL(r.url()).pathname);
  });
  await page.route("**/assets/finishes-0-*.bin", async (r) => {
    if (++attempts !== 1) return r.continue();
    await release;
    await r.fulfill({ status: 503, body: "Offline" });
  });
  await page.goto("/?prefetch=0");
  await ready(page);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.locator("[data-action=drawing]").click();
  try {
    await expect(page.locator("#transfer")).toContainText("正在载入精细鸟瞰");
    await expect(page.locator("#scene")).toHaveAttribute("data-model", "sandbox");
  } finally {
    fail();
  }
  await expect(page.locator("#transfer")).toBeHidden();
  await expect(page.locator("#toast")).toContainText("精细鸟瞰暂时无法载入");
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  await page.getByRole("button", { name: "骑行" }).click();
  await expect(page.locator('[data-action="ride"]')).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("m");
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  expect(attempts).toBe(2);
  expect(paths.length - new Set(paths).size).toBe(1);
});

test("a saved lakeside visit starts at the pond without fetching sport or map data", async ({
  page,
}) => {
  await page.goto("/?place=lotus&prefetch=0");
  await ready(page);
  await expect(page.locator("#location")).toHaveText("湖畔荷塘");
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(page.locator("#location")).toHaveText("湖畔荷塘");
  const names = (await requests(page)).map((r) => r.path);
  expect(names.some((p) => p.startsWith("/assets/lotus-"))).toBe(true);
  expect(names.some((p) => p.startsWith("/assets/recreation-") || aerial.test(p))).toBe(false);
});

test("arcade art loads on arrival, with floor reflections only on the desktop tier", async ({
  page,
}) => {
  for (const quality of ["high", "mobile"]) {
    await page.goto("/?place=arcade&prefetch=0&quality=" + quality);
    await ready(page);
    const files = await requests(page);
    expect(files.filter((r) => r.path.startsWith("/assets/exhibits-"))).toHaveLength(1);
    expect(files.filter((r) => r.path.startsWith("/assets/polished-stone-"))).toHaveLength(
      quality === "high" ? 1 : 0,
    );
    expect(files.filter((r) => r.path.startsWith("/assets/contact-"))).toHaveLength(
      quality === "high" ? 1 : 0,
    );
    expect(files.some((r) => aerial.test(r.path) || evening.test(r.path))).toBe(false);
  }
});

test("the bicycle is loaded once on demand and restored on a saved ride", async ({ page }) => {
  await page.goto("/?inspect&prefetch=0");
  await ready(page);
  const bicycle = async () =>
    (await requests(page)).filter((r) => r.path.startsWith("/assets/bicycle-"));
  expect(await bicycle()).toHaveLength(0);
  const saddle = page.locator("canvas[data-bicycle=true]");
  await page.keyboard.press("b");
  await expect(saddle).toHaveCount(1);
  await page.keyboard.press("b");
  await expect(saddle).toHaveCount(0);
  await page.keyboard.press("b");
  await expect(saddle).toHaveCount(1);
  expect(await bicycle()).toHaveLength(1);
  await page.reload();
  await ready(page);
  await expect(saddle).toHaveCount(1);
  await page.keyboard.press("f");
  await expect(saddle).toHaveCount(0);
});

test("a bridge walk link opens at the boardwalk and fetches only the nearby scene", async ({
  page,
}) => {
  await page.goto("/?tour=bridges&prefetch=0&time=dusk");
  await ready(page);
  await expect(page.locator("#timing")).toContainText("寻桥 0/6");
  await expect(page.locator("#waypoint")).toContainText("西汊木栈四");
  const url = new URL(page.url());
  expect(url.searchParams.get("tour")).toBeNull();
  expect(url.searchParams.get("prefetch")).toBe("0");
  const files = await requests(page);
  expect(files.some((r) => r.path.startsWith("/assets/lotus-"))).toBe(true);
  expect(files.some((r) => evening.test(r.path))).toBe(true);
  expect(
    files.some(
      (r) => aerial.test(r.path) || /^\/assets\/(recreation|exhibits|bicycle)-/.test(r.path),
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "结束寻桥" }).click();
  await page.reload();
  await ready(page);
  await expect(page.locator("#timing")).toBeHidden();
});

test("a mobile walk starts with real previews and upgrades once after input is available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        saveData: false,
        effectiveType: "4g",
        downlink: 12,
      }),
    });
  });
  const paths: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/assets/")) paths.push(path);
  });
  await page.goto("/?quality=mobile&inspect");
  await ready(page);
  const mark = await page.evaluate(
    () => performance.getEntriesByName("zhangzhou-interactive")[0]!.startTime,
  );
  const first = (await requests(page)).filter((r) => r.path.includes("-first-"));
  expect(first).toHaveLength(10);
  expect(first.reduce((sum, r) => sum + r.raw, 0)).toBeLessThan(110000);
  expect(first.some((r) => r.path.startsWith("/assets/heavens-first-") && r.raw > 15000)).toBe(
    true,
  );
  expect(first.every((r) => r.start < mark)).toBe(true);
  await page.keyboard.down("w");
  await expect
    .poll(() => page.locator("#scene").evaluate((c) => JSON.parse(c.dataset.pose!)[2]))
    .toBeLessThan(175);
  await page.keyboard.up("w");
  const regular = async () =>
    (await requests(page)).filter((r) => r.path.endsWith(".webp") && !r.path.includes("-first-"));
  await expect.poll(async () => (await regular()).length, { timeout: 12000 }).toBe(10);
  expect((await regular()).every((r) => r.start > mark)).toBe(true);
  expect(paths.some((p) => fine.test(p) || aerial.test(p))).toBe(false);
  expect(new Set(paths).size).toBe(paths.length);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  expect(new Set(paths).size).toBe(paths.length);
});
