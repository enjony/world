const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const dir = process.argv[2];
  if (!dir) throw Error("Supply local capture directory");
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 640 } });
    p.on("pageerror", console.error);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status());
    });
    await p.goto("http://127.0.0.1:3023/campus?audit=1");
    await p.waitForSelector("body[data-ready]", { timeout: 120000 });
    await p.click("#start");
    await p.screenshot({ path: path.join(dir, "walk.png") });
    await p.click("#map");
    for (let y = 251257; y < 251281; y += 4)
      for (let x = 435184; x < (y < 251277 ? 435216 : 435208); x += 4) {
        const data = await p.evaluate(([x, y]) => window.captureGrid(x, y), [x, y]);
        fs.writeFileSync(
          path.join(dir, x + "-" + y + ".png"),
          Buffer.from(data.split(",")[1], "base64"),
        );
        console.log(x, y);
      }
  } finally {
    await b.close();
  }
})();
