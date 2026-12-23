const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const key = "xmu-xiangan:route:v1";
(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge", headless: process.env.HEADED !== "1" });
  try {
    const p = await browser.newPage({ viewport: { width: 720, height: 480 } });
    await p.goto((process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023") + "/campus");
    await p.waitForSelector("body[data-ready]", { timeout: 120000 });
    for (const [x, z, yaw, length] of [
      [415, -300, 0, 95],
      [350, -378, Math.PI / 2, 35],
    ]) {
      await p.evaluate(
        ([key, x, z, yaw]) =>
          localStorage.setItem(key, JSON.stringify({ x, z, yaw, mode: "walk" })),
        [key, x, z, yaw],
      );
      await p.locator("#resume").evaluate((el) => el.click());
      await p.waitForSelector("body.playing");
      await p.keyboard.down("Shift");
      let distance = 0;
      for (let step = 0; step < 100 && distance < length; step++) {
        await p.keyboard.down("w");
        await p.waitForTimeout(800);
        await p.keyboard.up("w");
        const saved = await p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
        const next = (saved.x - x) * Math.sin(yaw) - (saved.z - z) * Math.cos(yaw);
        assert.ok(Math.abs((saved.x - x) * Math.cos(yaw) + (saved.z - z) * Math.sin(yaw)) < 0.1);
        assert.ok(next > distance, JSON.stringify(saved));
        distance = next;
      }
      await p.keyboard.up("Shift");
      console.log({ x, z, distance });
      assert.ok(distance >= length);
      await p.click("#map");
    }
  } finally {
    await browser.close();
  }
})();
