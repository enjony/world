import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { detailFile, modelParts } from "./release-parts.mjs";

export function transitChecks(origin, playable, modelCount) {
  const model = modelParts("transit");
  const shared = /\/transit-(path|platform)-[\w-]{8}\.js$/;
  const fleet = /\/transit-[\w-]{8}\.js$/;
  const cabin = /\/passenger-[\w-]{8}\.(js|css)$/;
  const panel = /\/transit-map-[\w-]{8}\.(js|css)$/;

  async function watchParts(page, saveData) {
    await page.addInitScript(
      ({ saveData, model }) => {
        Object.defineProperty(navigator, "connection", {
          value: { saveData, effectiveType: "4g" },
        });
        const fetch = window.fetch;
        window.busParts = [];
        window.fetch = (url, options) => {
          if (model.includes(new URL(url, location.href).pathname)) {
            const world = document.getElementById("world");
            window.busParts.push([world.dataset.buildings, options.priority]);
          }
          return fetch(url, options);
        };
      },
      { saveData, model },
    );
  }

  async function start(page, saveData) {
    await watchParts(page, saveData);
    await page.goto(origin.href, { waitUntil: "commit" });
    await playable(page);
    assert.deepEqual(await page.evaluate(() => window.busParts), []);
  }

  async function openMap(page, beforeReady) {
    await page.locator("#pause").tap();
    await page.locator("#busOpen").tap();
    await beforeReady?.();
    await expect(page.locator("#busMap")).toBeVisible({ timeout: 16000 });
    await expect(page.locator("#busIntro")).toHaveText("33 站 · 45 个站台 · 40 条线路");
    await expect(page.locator("#busPlatform option")).toHaveCount(45);
  }

  async function transitOnDemand(page, requests) {
    await start(page, true);
    assert.ok(!requests.some((path) => fleet.test(path) || panel.test(path) || shared.test(path)));
    const district = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await district.promise;
      await route.continue();
    });
    try {
      await openMap(page, async () => {
        await expect.poll(() => requests.some((path) => fleet.test(path))).toBe(true);
        await expect.poll(() => requests.filter((path) => panel.test(path)).length).toBe(2);
        // The guide normally shares these imports, but data saving disabled its warm-up.
        await expect.poll(() => requests.filter((path) => shared.test(path)).length).toBe(2);
        assert.deepEqual(await page.evaluate(() => window.busParts), []);
        await expect(page.locator("#busMap")).not.toBeVisible();
        district.resolve();
      });
    } finally {
      district.resolve();
    }
    assert.deepEqual(
      await page.evaluate(() => window.busParts),
      model.map(() => ["ready", "high"]),
    );
    assert.ok(!requests.some((p) => cabin.test(p)));
    await page.locator("#busPlatform").selectOption("huliBack");
    await page.locator("#busRide").tap();
    await expect(page.locator("#rideStart")).toBeVisible({ timeout: 12000 });
    const loaded = requests.filter((p) => cabin.test(p));
    assert.equal(loaded.length, 2);
    await page.locator("#rideBack").tap();
    await expect(page.locator("#rideTicket")).toHaveCount(0);
    await page.locator("#busRide").tap();
    await expect(page.locator("#rideStart")).toBeVisible();
    assert.deepEqual(
      requests.filter((p) => cabin.test(p)),
      loaded,
    );
    await page.locator("#rideBack").tap();
    await page.locator("#busClose").tap();
    await page.locator("#busOpen").tap();
    await expect(page.locator("#busMap")).toBeVisible();
    modelCount(requests, "transit", 1);
    assert.equal(requests.filter((p) => fleet.test(p)).length, 1);
    const paths = requests.filter((path) => shared.test(path));
    assert.equal(paths.length, 2);
    assert.equal(new Set(paths).size, 2);
    assert.ok(!requests.some((p) => p.endsWith(".glb")));
  }

  async function transitAfterDistrict(page, requests) {
    await start(page, false);
    await page.locator('#world[data-buildings="ready"]').waitFor();
    await page.locator('#world[data-transit="ready"]').waitFor({ timeout: 20000 });
    assert.deepEqual(
      await page.evaluate(() => window.busParts),
      model.map(() => ["ready", "low"]),
    );
    assert.ok(!requests.some((p) => panel.test(p)));
    await openMap(page);
    modelCount(requests, "transit", 1);
    assert.equal(requests.filter((p) => fleet.test(p)).length, 1);
    assert.ok(requests.some((p) => panel.test(p)));
  }

  // A direct ticket opens while only the gate's height grid is installed.
  // Hold back the full grid. The cabin can load, the route elevations and
  // platform collision shapes must wait for the district swap.
  async function directRideBeforeGround(page, requests) {
    const ground = Promise.withResolvers();
    await watchParts(page, true);
    let requested = false;
    await page.route(/\/ground-[\w-]{8}\.js$/, async (route) => {
      requested = true;
      await ground.promise;
      await route.continue();
    });
    try {
      await page.goto(new URL("?ride=coast", origin).href, { waitUntil: "commit" });
      await playable(page);
      await expect.poll(() => requests.some((p) => cabin.test(p))).toBe(true);
      await expect.poll(() => requests.some((p) => fleet.test(p))).toBe(true);
      await expect.poll(() => requested).toBe(true);
      await expect(page.locator("#rideTicket")).toBeVisible();
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
      assert.deepEqual(
        requests.filter((p) => model.includes(p)),
        [],
      );
    } finally {
      ground.resolve();
    }
    await expect(page.locator("#rideStart")).toBeVisible({ timeout: 20000 });
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
    assert.deepEqual(
      await page.evaluate(() => window.busParts),
      model.map(() => ["ready", "high"]),
    );
    await page.locator("#rideStart").tap();
    await page.locator("#rideBoard").tap();
    await page.locator("#rideSkip").tap();
    await expect(page.locator("#rideBell")).toHaveText("下车", { timeout: 20000 });
    await page.locator("#rideBell").tap();
    await expect(page.locator("#hail")).toHaveText("厦大白城 · 乘车");
    await page.locator("#hail").tap();
    await expect(page.locator("#rideTicket h2")).toHaveText("厦大白城");
    modelCount(requests, "transit", 1);
  }
  return [transitOnDemand, transitAfterDistrict, directRideBeforeGround];
}
