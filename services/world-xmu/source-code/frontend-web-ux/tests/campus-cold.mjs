import { watchStartup } from "./critical-requests.mjs";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const url = new URL("/sky-view?mode=sandbox", process.argv[2] || "http://127.0.0.1:5298/");
const trials = Number(process.argv[3] || 3);
assert.ok(Number.isInteger(trials) && trials > 0);

for (const mobile of [false, true]) {
  for (let i = 0; i < trials; i++) {
    // Measure navigation through a painted response to real input, with no cached assets.
    const browser = await chromium.launch({ channel: "chrome" });
    try {
      const page = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        deviceScaleFactor: 2,
        isMobile: mobile,
        hasTouch: mobile,
        locale: "zh-CN",
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      const checkStartup = await watchStartup(cdp, "campus");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 100,
        downloadThroughput: 500000,
        uploadThroughput: 125000,
        connectionType: "cellular4g",
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      await page.goto(url.href, { waitUntil: "commit" });
      await page.waitForFunction(
        () => performance.getEntriesByName("xmu-campus-interactive").length,
      );
      await checkStartup(page);
      const initial = await page.evaluate(() => {
        const ready = performance.getEntriesByName("xmu-campus-interactive")[0].startTime;
        const network = [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].filter((entry) => entry.responseEnd <= ready);
        return {
          ready: Math.round(ready),
          bytes: network.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
          tier: document.querySelector("#viewer").dataset.quality,
          stage: document.querySelector("#viewer").dataset.stage,
          scale: document.querySelector("#scale").style.width,
          visible:
            document.querySelector("#status").hidden &&
            document.querySelector("#color").getAttribute("aria-pressed") === "true",
        };
      });
      const plus = page.locator("#plus");
      if (mobile) await plus.tap();
      else await plus.click();
      await page.waitForFunction(
        (width) => document.querySelector("#scale").style.width !== width,
        initial.scale,
      );
      const zoomed = await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now()))),
          ),
      );
      console.log(JSON.stringify({ ...initial, zoomed: Math.round(zoomed), errors }));
      assert.deepEqual(errors, []);
      assert.equal(initial.tier, mobile ? "mobile" : "high");
      assert.equal(initial.stage, "overview");
      assert.ok(initial.visible && initial.scale);
      assert.ok(initial.bytes > 0 && initial.bytes < 400000, "First interactive sandbox transfer");
      assert.ok(zoomed < 2000, "First sandbox frame and zoom must both finish within 2 seconds");
    } finally {
      await browser.close();
    }
  }
}
