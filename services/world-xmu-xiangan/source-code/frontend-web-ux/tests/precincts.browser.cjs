const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const dir = process.argv[2];
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 560 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(120000);
    await page.goto((process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023") + "/campus?mode=sandbox");
    await page.waitForSelector("body[data-ready]");
    for (const [id, label] of [
      ["aiqiu", "爱秋体育馆（综合体育馆）"],
      ["furong", "芙蓉1"],
      ["library", "德旺图书馆"],
      ["wenxuan", "文宣楼"],
      ["kunluan", "坤銮楼（国际学院/海外教育学院）"],
      ["xuewu", "学武楼"],
    ]) {
      await page.selectOption("#site", { label });
      assert.ok((await page.innerText("#status")).startsWith(label));
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      await page.screenshot({ path: path.join(dir, id + ".png") });
      console.log(label);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
