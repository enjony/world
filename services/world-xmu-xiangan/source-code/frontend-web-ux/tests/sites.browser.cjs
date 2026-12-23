const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto(
      (process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023") + "/campus?mode=sandbox",
    );
    await page.waitForSelector("body[data-ready]");
    assert.equal(await page.locator("#site option").count(), 137);
    const readings = new Set();
    await page.click("#layers");
    await page.click("#contours");
    assert.equal(await page.locator("#reliefKey").isVisible(), true);
    await page.click("#start");
    await page.waitForSelector("#altimeter");
    assert.match(await page.innerText("#altimeter"), /海拔约 \d+ 米/);
    await page.click("#car");
    await page.waitForSelector('body[data-mode="car"]');
    await page.click("#map");
    for (const label of [
      "笃行2",
      "思源餐厅",
      "大车库附房",
      "综合实验楼",
      "爱秋体育馆（综合体育馆）",
      "八闽园",
      "信息学院（国家示范性软件学院）",
      "德旺图书馆",
    ]) {
      await page.selectOption("#site", { label });
      assert.ok((await page.innerText("#status")).startsWith(label + " · 地面海拔约"));
      await page.click("#visit");
      await page.waitForSelector('body[data-mode="fly"].playing');
      readings.add(await page.innerText("#altimeter"));
      await page.click("#map");
      await page.waitForSelector("#site");
    }
    assert.ok(readings.size >= 3, JSON.stringify([...readings]));
    await page.click("#layers");
    assert.equal(await page.locator("#reliefKey").isVisible(), true);
    console.log([...readings]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.selectOption("#site", { label: "南安13" });
    await page.click("#visit");
    await page.waitForSelector('body[data-mode="fly"].playing');
    assert.deepEqual(errors, []);
    console.log("Campus directory and fly-in passed");
  } finally {
    await browser.close();
  }
})();
