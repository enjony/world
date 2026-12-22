// Exercise real input on the packed, precompressed viewer. The separate
// campus-cold test measures first zoom with both devices at DPR 2.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { watchStartup } from "./critical-requests.mjs";
const base = new URL(process.argv[2]);
assert(base.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const cold = [
  ["/sky-view", "whitebox"],
  ["/sky-view?mode=sandbox", "sandbox"],
];
const reports = [];
for (const phone of [false, true]) {
  for (const [path, mode] of cold) {
    const browser = await chromium.launch({ channel: "chrome" });
    try {
      const page = await browser.newPage({
        viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        deviceScaleFactor: phone ? 2 : 1,
        isMobile: phone,
        hasTouch: phone,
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
      const errors = [],
        saves = [],
        requests = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (e) => {
        if (e.type() === "error") errors.push(e.text());
      });
      page.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (path === "/api/save") saves.push(r.method());
        if (path.startsWith("/assets/")) requests.push(path);
      });
      await page.goto(new URL(path, base).href, { waitUntil: "commit" });
      await page.waitForFunction(
        () => performance.getEntriesByName("xmu-campus-interactive", "mark").length > 0,
      );
      await checkStartup(page);
      const start = await page.evaluate(() => {
        const world = document.querySelector("#viewer");
        const compass = document.querySelector("#north svg");
        const ready = performance.getEntriesByName("xmu-campus-interactive", "mark")[0].startTime;
        const video = world.getBoundingClientRect();
        const first = performance
          .getEntriesByType("resource")
          .concat(performance.getEntriesByType("navigation"))
          .filter((r) => new URL(r.name).origin === location.origin && r.responseEnd <= ready);
        let x = Math.round(video.x + video.width * 0.5),
          y = Math.round(video.y + video.height * 0.52);
        for (let i = 0; i < 20 && document.elementFromPoint(x, y) !== world; i++) y += 5;
        if (document.elementFromPoint(x, y) !== world) throw new Error("Cannot reach model");
        const read = () => compass.style.transform;
        window.trial = { read, initial: read(), times: [], entered: 0, stop: false };
        function pulse(t) {
          const trial = window.trial;
          if (trial.entered || trial.initial !== read()) {
            if (!trial.entered) trial.entered = performance.now();
            trial.times.push(t);
          }
          if (!trial.stop) requestAnimationFrame(pulse);
        }
        requestAnimationFrame(pulse);
        return {
          x,
          y,
          ready: Math.round(ready),
          initial: first.reduce((a, r) => a + r.transferSize, 0),
          active: world.dataset.model || "unknown",
          visible: world.width > 250 && world.height > 250,
        };
      });
      const { x, y } = start;
      const touch = async (type, x) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
        });
      if (phone) await touch("touchStart", x);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
      }
      for (let i = 1; i <= 92; i++) {
        const pos = x + Math.round(Math.sin(i / 13) * Math.min(140, x * 0.66));
        if (phone) await touch("touchMove", pos);
        else await page.mouse.move(pos, y);
        if (i === 2)
          await page.waitForFunction(() => window.trial.entered > 0, null, { timeout: 4500 });
      }
      if (phone) await touch("touchEnd", 0);
      else await page.mouse.up();
      const metrics = await page.evaluate(() => {
        const trial = window.trial;
        trial.stop = true;
        const times = trial.times,
          intervals = times
            .slice(1)
            .map((t, i) => t - times[i])
            .sort((a, b) => a - b);
        const resources = performance.getEntriesByType("resource");
        return {
          entered: Math.round(trial.entered),
          frames: times.length,
          p95: +(intervals[Math.ceil(intervals.length * 0.95) - 1] || 0).toFixed(2),
          max: +(intervals.at(-1) || 0).toFixed(2),
          bytes: resources.reduce((s, r) => s + r.transferSize, 0),
          changed: trial.read() !== trial.initial,
        };
      });
      const unrelated = requests.filter(
        (path) =>
          /\/(feedback|issues|App|egret|hero|transit|watersports|ground|desktop|images)-|\/materials\//.test(
            path,
          ) ||
          (mode === "sandbox"
            ? path.includes("/campus-white-")
            : /\/(campus-site|siming-gate|siming-detail)-/.test(path)),
      );
      reports.push({
        device: phone ? "touch" : "desktop",
        path,
        mode,
        active: start.active,
        ready: start.ready,
        entered: metrics.entered,
        initial: start.initial,
        p95: metrics.p95,
        max: metrics.max,
        frames: metrics.frames,
        bytes: metrics.bytes,
        gesture: metrics.changed && start.visible,
        unexpected: unrelated.length + saves.length + errors.length,
      });
      if (errors.length || saves.length || unrelated.length)
        console.error({ errors, saves, unrelated });
    } finally {
      await browser.close();
    }
  }
}
console.log(JSON.stringify(reports));
for (const r of reports) {
  assert.ok(
    r.active === r.mode && r.gesture && r.frames >= 45 && !r.unexpected,
    "Interaction failed: " + JSON.stringify(r),
  );
  assert.ok(
    r.ready < 2000 && r.entered < 2400 && r.p95 < 40 && r.initial < 610000 && r.bytes < 1900000,
    "Cold load or motion budget missed: " + JSON.stringify(r),
  );
}
