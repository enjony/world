const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const dir = process.argv[2];
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge", headless: process.env.HEADED !== "1" });
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 600 } });
    p.on("pageerror", (e) => console.error(e));
    await p.addInitScript(() =>
      localStorage.setItem(
        "xmu-xiangan:route:v1",
        JSON.stringify({ x: -67, z: 166, yaw: 0, mode: "walk" }),
      ),
    );
    await p.goto((process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023") + "/campus");
    await p.waitForSelector("body[data-ready]", { timeout: 120000 });
    for (const [label, x, z, yaw] of [
      ["front", -67, 166, 0],
      ["east", -5, 113, -Math.PI / 2],
      ["north", -67, 31, Math.PI],
      ["west", -130, 113, Math.PI / 2],
      ["entry", -67, 154, 0],
      ["landing", -67, 141, 0],
    ]) {
      await p.evaluate(
        ([x, z, yaw]) =>
          localStorage.setItem("xmu-xiangan:route:v1", JSON.stringify({ x, z, yaw, mode: "walk" })),
        [x, z, yaw],
      );
      await p.locator("#resume").evaluate((el) => el.click());
      await p.waitForSelector("body.playing");
      await p.mouse.move(450, 300);
      await p.mouse.down();
      await p.mouse.move(450, 233);
      await p.mouse.up();
      await p.waitForTimeout(500);
      const saved = await p.evaluate(() =>
        JSON.parse(localStorage.getItem("xmu-xiangan:route:v1")),
      );
      if (saved.x !== x || saved.z !== z)
        throw Error(label + " fell back to " + JSON.stringify(saved));
      await p.screenshot({ path: path.join(dir, label + ".png") });
      console.log(label, await p.innerText("#altimeter"));
      await p.click("#map");
    }
  } finally {
    await b.close();
  }
})();
