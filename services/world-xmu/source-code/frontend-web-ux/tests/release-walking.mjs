import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { detailFile } from "./release-parts.mjs";

export function walkingChecks(origin, playable, modelCount) {
  const module = /\/walking-route-[\w-]{8}\.js$/;
  async function walkOnDemand(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    const wait = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await wait.promise;
      await route.continue();
    });
    const count = (pattern) => requests.filter((file) => pattern.test(file)).length;
    const target = page.locator("#target");
    const state = (name) => expect(target).toHaveAttribute("data-route", name, { timeout: 20000 });
    const map = () => page.locator("#pause").tap();
    const choose = (name) => page.getByTitle("导航到" + name, { exact: true }).tap();
    const cancel = () => page.getByRole("button", { name: "取消导航", exact: true }).tap();
    await page.goto(origin.href);
    await playable(page);
    try {
      await map();
      assert.equal(count(module) + count(detailFile), 0);
      await choose("芙蓉湖");
      await state("planning");
      await expect.poll(() => count(module)).toBe(1);
      await expect.poll(() => count(detailFile)).toBe(1);
      await expect(target).toBeDisabled();
      await map();
      await cancel();
      await state("");
    } finally {
      wait.resolve();
    }
    await page.locator('#world[data-buildings="ready"]').waitFor();
    await state("");
    await map();
    await choose("白城沙滩");
    await state("ready");
    await expect(target).toContainText("白城沙滩");
    await target.tap();
    await expect(target).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#bearing")).toBeVisible();
    await map();
    await choose("芙蓉湖");
    await state("ready");
    await expect(target).toContainText("芙蓉湖");
    await expect(target).toHaveAttribute("aria-pressed", "false");
    await map();
    await cancel();
    await state("");
    assert.equal(count(module), 1);
    modelCount(requests, "siming-detail", 1);
    // Scenery uses the same stop coordinates as buses to keep planting off platforms.
    // Navigation at the gate must not load the fleet, tickets or distant models.
    const optional =
      /\/(?:album|trials?|passenger|transit|monuments|chen-jiageng|luxun|campus-site|campus-overview|campus-white|site-transfer)-/;
    const stops = /^\/assets\/transit-stops-[\w-]{8}\.js$/;
    assert.deepEqual(
      requests.filter((path) => optional.test(path) && !stops.test(path)),
      [],
    );
    assert.ok(count(stops) <= 1);
    assert.equal(count(/\/api\/(save|submit_issue)/), 0);
  }
  return [walkOnDemand];
}
