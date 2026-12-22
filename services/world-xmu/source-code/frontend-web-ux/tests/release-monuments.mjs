import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { modelParts } from "./release-parts.mjs";

export function monumentChecks(origin, playable, modelCount) {
  async function visit(page, name) {
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到" + name, exact: true }).tap();
    await expect(page.locator("#location")).toContainText(name);
  }

  async function separatePlazas(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    // Delay one result until the visitor is across campus. Finishing that
    // model must never start the other one in the background.
    const held = Promise.withResolvers();
    const first = modelParts("chen-jiageng")[0];
    await page.route("**" + first, async (route) => {
      await held.promise;
      await route.continue();
    });
    try {
      await page.goto(origin.href);
      await playable(page);
      await Promise.all([page.waitForRequest("**" + first), visit(page, "群贤楼群")]);
      await visit(page, "艺术学院");
    } finally {
      held.resolve();
    }
    await page.locator('#world[data-chen-jiageng="ready"]').waitFor();
    await visit(page, "群贤楼群");
    modelCount(requests, "chen-jiageng", 1);
    assert.ok(!requests.some((file) => file.includes("/luxun-")));
  }

  async function independentPlazas(page, requests) {
    // An in-flight transfer at the previous stop does not own the next
    // camera. Show Chen Jiageng while one Lu Xun part is still pending.
    const held = Promise.withResolvers();
    const first = modelParts("luxun")[0];
    await page.route("**" + first, async (route) => {
      await held.promise;
      await route.continue();
    });
    try {
      await Promise.all([
        page.waitForRequest("**" + first),
        page.goto(new URL("/?place=鲁迅广场&angle=4", origin).href),
      ]);
      assert.ok(!requests.some((file) => file.includes("/chen-jiageng-")));
      await page.locator("#placeStudy").selectOption("陈嘉庚铜像");
      await page.locator('#world[data-luxun="loading"][data-chen-jiageng="ready"]').waitFor();
    } finally {
      held.resolve();
    }
    await page.locator('#world[data-monuments="ready"]').waitFor();
    await expect(page.locator("#caption")).toContainText("陈嘉庚铜像");
    modelCount(requests, "chen-jiageng", 1);
    modelCount(requests, "luxun", 1);
  }

  async function leaveApproach(page, requests) {
    await leave(page, requests, false);
  }

  async function resetApproach(page, requests) {
    await leave(page, requests, true);
  }

  async function leave(page, requests, reset) {
    const held = Promise.withResolvers();
    const luxun = /\/luxun-[a-f0-9]{16}\.bin$/;
    const starts = () => requests.filter((file) => luxun.test(file)).length;
    await page.route(luxun, async (route) => {
      await held.promise;
      await route.continue();
    });
    await page.addInitScript(() => {
      const request = window.fetch;
      window.priorities = [];
      window.fetch = (url, options) => {
        if (String(url).includes("/luxun-")) window.priorities.push(options?.priority);
        return request(url, options);
      };
    });
    try {
      await page.goto(origin.href);
      await playable(page);
      await page.locator('#world[data-buildings="ready"]').waitFor();
      await visit(page, "颂恩楼");
      await expect.poll(starts).toBe(2);
      if (reset) {
        // Release both held responses just after the first frame back
        // at the gate. The next distance poll would be too late.
        await page.evaluate(async () => {
          document.querySelector("#pause").click();
          document.querySelector("#reset").click();
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        });
        await expect(page.locator("#location")).toHaveText("大南校门");
      } else await visit(page, "艺术学院");
    } finally {
      held.resolve();
    }
    await page.waitForFunction(
      () =>
        performance.getEntriesByType("resource").filter((e) => e.name.includes("/luxun-")).length >=
        2,
    );
    await page.waitForTimeout(350);
    assert.equal(starts(), 2);
    await visit(page, "建南大会堂");
    await page.locator('#world[data-luxun="ready"]').waitFor();
    modelCount(requests, "luxun", 1);
    assert.ok(!requests.some((file) => file.includes("/chen-jiageng-")));
    assert.deepEqual(
      await page.evaluate(() => window.priorities),
      modelParts("luxun").map((_, i) => (i < 2 ? "low" : "high")),
    );
  }

  return [separatePlazas, independentPlazas, leaveApproach, resetApproach];
}
