// The start mark is useful only if the gate is visible and input moves the player.
import assert from "node:assert/strict";
import { base, probe } from "./load-probe.mjs";
const reports = [];
for (const mobile of [false, true]) {
  const { requests, faults, ...reading } = await probe(
    mobile,
    mobile ? 2 : 1,
    async (page, cdp) => {
      await page.goto(new URL("/?inspect", base).href, { waitUntil: "commit" });
      await page.waitForFunction(
        () =>
          document.body.dataset.ready === "true" &&
          document.querySelector("#game").offsetWidth &&
          document.querySelector("#scene").dataset.pose,
      );
      const ready = await page.evaluate(() => {
        window.trial = { draws: [], stop: false };
        return performance.getEntriesByName("zhangzhou-interactive")[0].startTime;
      });
      if (mobile) {
        const r = await page.locator("#stick").boundingBox();
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ id: 1, x: r.x + r.width / 2, y: r.y + 7 }],
        });
      } else await page.keyboard.down("w");
      await page.waitForFunction(
        () => JSON.parse(document.querySelector("#scene").dataset.pose)[2] < 175.25,
      );
      const entered = await page.evaluate(() => Math.round(performance.now()));
      await page.waitForTimeout(2200);
      const stats = await page.evaluate((ready) => {
        window.trial.stop = true;
        const frames = window.trial.draws;
        const intervals = frames
          .slice(1)
          .map((t, i) => t - frames[i])
          .sort((a, b) => a - b);
        const assets = performance
          .getEntriesByType("navigation")
          .concat(performance.getEntriesByType("resource"))
          .filter((r) => r.name.startsWith(location.origin));
        const bytes = (rows) => rows.reduce((n, r) => n + r.transferSize, 0);
        return {
          initial: bytes(assets.filter((r) => r.responseEnd <= ready)),
          bytes: bytes(assets),
          metres: +(175.4 - JSON.parse(document.querySelector("#scene").dataset.pose)[2]).toFixed(
            2,
          ),
          draws: frames.length,
          p95: +(intervals[Math.ceil(intervals.length * 0.95) - 1] || 0).toFixed(2),
          max: +(intervals.at(-1) || 0).toFixed(2),
        };
      }, ready);
      if (mobile) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.keyboard.up("w");
      return { ready: Math.round(ready), entered, ...stats };
    },
  );
  const unwanted = requests.filter((p) =>
    /^\/assets\/(cover|finishes|chart|model|bicycle|lotus|recreation|exhibits|routes)-/.test(p),
  );
  if (unwanted.length) console.error({ unwanted });
  reports.push({
    device: mobile ? "touch" : "desktop",
    ...reading,
    unexpected: faults + unwanted.length,
  });
}
console.log(JSON.stringify(reports));
for (const r of reports)
  assert.ok(
    r.ready < 2000 &&
      r.entered < 2400 &&
      r.initial < 610000 &&
      r.bytes < 1900000 &&
      r.draws >= 45 &&
      r.p95 < 40 &&
      r.metres > 7 &&
      !r.unexpected,
    "Opening walk missed the budget: " + JSON.stringify(r),
  );
