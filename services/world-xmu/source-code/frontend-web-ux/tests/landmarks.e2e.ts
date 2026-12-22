import { expect, test } from "@playwright/test";
import { library } from "../src/pages/home/library-steps";

const landmark = /\/(library-letters|jiannan-letters|haiyun-gables)(?:-[\w-]{8})?\.glb$/;

test("Data Saver skips approach downloads and still loads the library on arrival", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true, effectiveType: "4g" },
    });
  });
  const requests: string[] = [];
  page.on("request", (r) => {
    if (landmark.test(r.url())) requests.push(r.url());
  });
  await page.goto("/?quality=balanced");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  await page.evaluate(async () => {
    const game = window.game;
    if (!game.teleport({ x: -834, z: -378 }, 0)) throw Error("No library approach");
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
  });
  const approach = await page.evaluate(() => window.game.player.z);
  expect(approach).toBeCloseTo(-378, 1);
  expect(requests).toHaveLength(0);
  const response = page.waitForResponse(landmark);
  await page.evaluate(() => window.game.teleport({ x: -834, z: -406 }, 0));
  expect((await response).ok()).toBe(true);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain("library-letters");
});

test("walk from the library photo to the glass doors and down to the road", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Vite's unbundled imports can fill the browser's default 250 entries
  // before the first optional model starts.
  await page.addInitScript(() => performance.setResourceTimingBufferSize(2048));
  const model = page.waitForResponse(landmark);
  await page.goto("/?scene=library&quality=balanced");
  const response = await model;
  expect(response.ok()).toBe(true);
  expect(response.url()).toContain("library-letters");
  await page.waitForFunction(
    (url) => window.game && performance.getEntriesByName(url).length,
    response.url(),
  );
  const timing = await page.evaluate(
    (url) => ({
      ready: performance.getEntriesByName("xmu-playable")[0]!.startTime,
      request: performance.getEntriesByName(url)[0]!.startTime,
    }),
    response.url(),
  );
  expect(timing.request).toBeGreaterThanOrEqual(timing.ready);
  await expect(page.locator("#world")).toHaveAttribute("data-library-letters", "ready");
  await page.locator("#visitSite").click();
  await expect(page.locator("#viewfinder")).toBeHidden();
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.game.player.z < -448.2);
  await page.keyboard.up("w");
  await page.waitForFunction(() => window.game.speed === 0);
  const atDoor = await page.evaluate(() => ({ ...window.game.player, height: window.game.height }));
  expect(atDoor.height).toBeCloseTo(library.base + 2, 3);
  expect(atDoor.x).toBeCloseTo(library.x, 2);
  await expect(page.locator("#location")).toHaveText("图书馆南门");
  expect(atDoor.z).toBeGreaterThan(-448.36);
  await page.keyboard.down("s");
  await page.waitForFunction(() => window.game.player.z > -431);
  await page.keyboard.up("s");
  expect(await page.evaluate(() => window.game.height)).toBeLessThan(library.base - 2);
  expect(errors).toEqual([]);
});

test.describe("touchscreen photo tour", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1",
  });

  test("load only the current site, recover a failed sign and reuse completed details", async ({
    page,
  }) => {
    const requests: string[] = [];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      const name = landmark.exec(request.url())?.[1];
      if (name) requests.push(name);
    });
    await page.route(/\/library-letters(?:-[\w-]{8})?\.glb$/, (route) => route.abort(), {
      times: 3,
    });
    await page.goto("/?scene=east-bank");
    await expect(page.locator("#sceneName")).toHaveText("芙蓉湖东岸圆台", { timeout: 20_000 });
    await expect(page.locator("#world")).toHaveAttribute("data-quality", "mobile");
    expect(requests).toEqual([]);
    const place = page.locator("#placeStudy");
    const fallback = page.waitForEvent("console", (m) =>
      m.text().includes("Landmark detail unavailable"),
    );
    await place.selectOption("scene-library");
    await fallback;
    await expect(page.locator("#world")).toHaveAttribute("data-library-letters", "error");
    await page.locator("#nextView").tap();
    await expect(page.locator("#caption")).toContainText("2 / 3");
    expect(requests).toEqual(Array(3).fill("library-letters"));
    for (const id of ["jiannan", "library", "haiyun-gables"]) {
      const model = page.waitForResponse(landmark);
      await place.selectOption("scene-" + id);
      const response = await model;
      expect(response.ok()).toBe(true);
      const name = landmark.exec(response.url())![1];
      expect(name).toBe(id === "haiyun-gables" ? id : id + "-letters");
      await expect(page.locator("#world")).toHaveAttribute("data-" + name, "ready");
    }
    await place.selectOption("scene-library");
    await page.locator("#visitSite").tap();
    await expect(page.locator("#viewfinder")).toBeHidden();
    expect(requests).toEqual([
      ...Array(3).fill("library-letters"),
      "jiannan-letters",
      "library-letters",
      "haiyun-gables",
    ]);
    expect(errors).toEqual([]);
  });
});
