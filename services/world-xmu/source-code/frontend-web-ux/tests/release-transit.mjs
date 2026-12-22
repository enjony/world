import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { detailFile, modelParts } from "./release-parts.mjs";

export function transitChecks(origin, playable, modelCount) {
  const model = modelParts("transit");
  const shared = /\/transit-(path|platform)-[\w-]{8}\.js$/;
  const fleet = /\/transit-[\w-]{8}\.js$/;
  const panel = /\/transit-map-[\w-]{8}\.(js|css)$/;

  async function start(page, saveData) {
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
  return [transitOnDemand, transitAfterDistrict];
}
