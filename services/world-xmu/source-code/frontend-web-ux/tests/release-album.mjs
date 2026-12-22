import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { detailFile } from "./release-parts.mjs";

export function albumChecks(origin, playable, modelCount) {
  const roll = /\/album-[\w-]{8}\.(js|css)$/;
  const kite = /\/album-kite-[\w-]{8}\.js$/;
  const face = /\/album-graduate-[\w-]{8}\.js$/;
  async function cancelGraduation(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    const hold = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await hold.promise;
      await route.continue();
    });
    await page.goto(origin.href);
    await playable(page);
    const panel = page.locator("#album");
    const choose = (name) => panel.locator("[data-place=" + name + "]").tap();
    const count = (pattern) => requests.filter((url) => pattern.test(url)).length;
    const original = () => page.evaluate(() => localStorage.getItem("world-xmu:save:v1"));
    try {
      assert.equal(count(roll) + count(kite) + count(face), 0);
      await page.locator("#pause").tap();
      await page.locator("#albumOpen").tap();
      await panel.locator("[data-place=gate]").waitFor();
      assert.equal(count(roll), 2);
      assert.equal(count(detailFile) + count(kite) + count(face), 0);
      await choose("gate");
      await expect.poll(() => count(detailFile)).toBe(1);
      await expect.poll(() => count(face)).toBe(1);
      await expect(panel.locator(".rollFilm")).toHaveCount(0);
      await panel.getByRole("button", { name: "取消" }).tap();
      await expect(panel).toHaveAttribute("data-page", "index");
      await choose("beach");
      await expect.poll(() => count(kite)).toBe(1);
      await expect(panel.locator(".rollFilm")).toHaveCount(0);
    } finally {
      hold.resolve();
    }
    await expect(panel.locator(".rollCameraHead")).toContainText("白城沙滩", { timeout: 20000 });
    await expect(panel.locator(".rollMeter")).toContainText("已入镜");
    await panel.locator("[data-back]").tap();
    await choose("gate");
    await expect(panel.locator(".rollMeter")).toContainText("正好看向你");
    await panel.locator("[data-back]").tap();
    await panel.locator(".rollHead [data-leave]").tap();
    await expect(page.locator("#stick")).toBeVisible();
    assert.equal(await original(), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("xmu.graduation.v1")), null);
    assert.equal(count(roll), 2);
    assert.equal(count(kite), 1);
    assert.equal(count(face), 1);
    modelCount(requests, "siming-detail", 1);
    assert.ok(!requests.some((url) => /^\/api\/(save|submit_issue)/.test(url)));
  }
  return [cancelGraduation];
}
