// Use a clean Chrome process and a cold cache for each independent operation.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
export const base = new URL(process.argv[2]);
assert.ok(
  base.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname) &&
    !base.username &&
    !base.password,
  "Use a local release build",
);

export async function probe(phone, dpr, interaction) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      deviceScaleFactor: dpr,
      isMobile: phone,
      hasTouch: phone,
      locale: "zh-CN",
    });
    await page.addInitScript(() => {
      // The viewer can draw at 30 Hz on a 60 Hz display. Time the first
      // WebGL submission per frame separately from the browser's rAFs.
      const raf = window.requestAnimationFrame.bind(window);
      let stamp;
      window.requestAnimationFrame = (callback) =>
        raf((t) => {
          stamp = t;
          try {
            callback(t);
          } finally {
            stamp = undefined;
          }
        });
      const proto = WebGL2RenderingContext.prototype;
      const submit = proto.drawElementsInstanced;
      proto.drawElementsInstanced = function (...args) {
        const current = window.trial;
        if (
          current &&
          !current.stop &&
          stamp !== undefined &&
          this.canvas.id === "scene" &&
          current.draws.at(-1) !== stamp
        )
          current.draws.push(stamp);
        return submit.apply(this, args);
      };
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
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

    const value = await interaction(page, cdp);
    if (errors.length || saves.length) console.error({ errors, saves });
    return { ...value, requests, faults: errors.length + saves.length };
  } finally {
    await browser.close();
  }
}
