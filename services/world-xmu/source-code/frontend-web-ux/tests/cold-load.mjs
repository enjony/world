// Run against an already built release with Chrome. Use a new profile for every sample.
import { watchStartup } from "./critical-requests.mjs";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const origin = process.argv[2] || "http://127.0.0.1:5298/";
const trials = Number(process.argv[3] || 3);
const results = [];
for (let trial = 0; trial < trials; trial++) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      userAgent:
        "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36",
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    const checkStartup = await watchStartup(cdp, "mobile");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 100,
      downloadThroughput: 500000,
      uploadThroughput: 125000,
      connectionType: "cellular4g",
    });
    const errors = [];
    const saves = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/save") saves.push(request.method());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await page.goto(origin, { waitUntil: "commit" });
    await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);
    await checkStartup(page);
    const { ready, initial, early } = await page.evaluate(() => {
      const ready = performance.getEntriesByName("xmu-playable")[0].startTime;
      const initial = [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ].filter((r) => r.name.startsWith(location.origin) && r.responseEnd <= ready);
      return {
        ready,
        initial: initial.reduce((sum, r) => sum + r.transferSize, 0),
        early: initial.map((r) => new URL(r.name).pathname),
      };
    });
    await page.locator("#enter").tap();
    await page.locator("#gas").waitFor();
    const response = await page.evaluate(() => performance.now());
    const gas = await page.locator("#gas").boundingBox();
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: gas.x + gas.width / 2, y: gas.y + gas.height / 2 }],
    });
    const sample = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const frames = [];
          const world = document.getElementById("world");
          let swapFrameMs = null,
            sampleSwap = world.dataset.buildings === "gate" ? 3 : 0;
          let start = performance.now(),
            last = start;
          function frame() {
            const now = performance.now();
            frames.push(now - last);
            if (sampleSwap && world.dataset.buildings === "ready") {
              swapFrameMs = Math.max(swapFrameMs ?? 0, Math.round((now - last) * 10) / 10);
              sampleSwap--;
            }
            last = now;
            if (now - start < 3300) return requestAnimationFrame(frame);
            frames.sort((a, b) => a - b);
            const pct = (p) => Math.round(frames[Math.floor((frames.length - 1) * p)] * 10) / 10;
            const network = [
              ...performance.getEntriesByType("navigation"),
              ...performance.getEntriesByType("resource"),
            ].filter((r) => r.name.startsWith(location.origin));
            resolve({
              tier: document.querySelector("#world").dataset.quality,
              materials: network.filter((r) => r.name.includes("/materials/")).length,
              fps: Math.round((frames.length * 1000) / (now - start)),
              p50: pct(0.5),
              p95: pct(0.95),
              max: pct(1),
              swapFrameMs,
              over100: frames.filter((ms) => ms > 100).length,
              bytes: network.reduce((n, r) => n + r.transferSize, 0),
              assets: network
                .filter((r) => r.initiatorType === "script")
                .map((r) => r.name.split("/").pop()),
              speed: document.querySelector("#speed").textContent,
              progress: document.querySelector("#count").textContent,
            });
          }
          requestAnimationFrame(frame);
        }),
    );
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const data = {
      initial,
      early,
      saves,
      ready: Math.round(ready),
      entered: Math.round(response),
      ...sample,
      errors,
    };
    console.log(JSON.stringify(data));
    results.push(data);
  } finally {
    await browser.close();
  }
}
assert.ok(results.length > 0);
for (const result of results) {
  assert.deepEqual(result.errors, []);
  assert.equal(result.tier, "mobile");
  assert.equal(result.materials, 0);
  assert.ok(Number(result.speed) > 0 && result.progress.startsWith("1"), "Drive through gate");
  assert.ok(
    result.ready < 2000 && result.entered < 2400,
    "First playable frame and touch response",
  );
  assert.deepEqual(result.saves, []);
  assert.ok(
    result.initial > 0 && result.initial < 610000,
    "Critical transfer, including renderer and models",
  );
  assert.ok(
    !result.early.some((path) =>
      /\/(?:siming-v3\.bin|siming-detail-[a-f0-9]{16}\.bin|scenery-|ground-|slope-map-|viewpoints-|watersports(?:-[a-f0-9]{16}\.bin|\.glb)|transit-)/.test(
        path,
      ),
    ),
    "Optional assets deferred",
  );
  assert.ok(result.bytes < 1900000, "Critical and streamed assets while driving");
  assert.ok(result.p95 < 40, "Sustained rendering in this Chrome environment");
}
