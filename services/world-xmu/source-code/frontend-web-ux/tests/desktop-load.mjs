// New browser and empty HTTP cache for each desktop sample. OS shader caches can survive a relaunch.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const origin = process.argv[2] || "http://127.0.0.1:3022/";
const channels = process.argv.slice(3);
for (const channel of channels.length ? channels : ["chrome", "msedge"]) {
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 256));
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 100,
      downloadThroughput: 500000,
      uploadThroughput: 125000,
    });
    await page.goto(origin, { waitUntil: "commit" });
    await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);
    await page.keyboard.press("e");
    await page.locator("#vehicle").waitFor();
    await page.keyboard.down("w");
    const result = await page.evaluate(sample);
    await page.keyboard.up("w");
    console.log(JSON.stringify({ channel, ...result, errors }));
    assert.deepEqual(errors, []);
    assert.equal(result.quality, "high");
    assert.equal(result.materials, "ready");
    assert.ok(
      result.materialTime > result.entered,
      "should have entered car before optional detail loaded",
    );
    assert.ok(result.peakSpeed > 20 && result.p95 < 40, "check speed and frame pacing");
    assert.ok(result.entered < 3400, "cold-start control response");
  } finally {
    await browser.close();
  }
}

function sample() {
  return new Promise((resolve) => {
    const c = document.getElementById("world"),
      frames = [],
      slow = [];
    const entered = performance.now();
    let last = entered,
      materialTime = 0,
      peakSpeed = 0;
    const pct = (f) => Number(frames[Math.floor((frames.length - 1) * f)].toFixed(1));
    function tick() {
      const now = performance.now();
      frames.push(now - last);
      if (now - last > 50) slow.push([Math.round(now), Math.round(now - last)]);
      last = now;
      peakSpeed = Math.max(peakSpeed, Number(document.getElementById("speed").innerText));
      if (!materialTime && c.dataset.materials) materialTime = now;
      if (now < entered + 8200) return requestAnimationFrame(tick);
      frames.sort((a, b) => a - b);
      resolve({
        ...c.dataset,
        width: c.width,
        height: c.height,
        ready: Math.round(performance.getEntriesByName("xmu-playable")[0].startTime),
        entered: Math.round(entered),
        materialTime: Math.round(materialTime),
        fps: Math.round((1000 * frames.length) / (now - entered)),
        p95: pct(0.95),
        p99: pct(0.99),
        max: pct(1),
        slow,
        peakSpeed,
      });
    }
    requestAnimationFrame(tick);
  });
}
