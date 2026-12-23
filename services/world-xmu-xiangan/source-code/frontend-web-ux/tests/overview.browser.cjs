const { chromium } = require("playwright");
const assert = require("node:assert/strict");

async function run() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const portrait = { width: 390, height: 844 };
    const landscape = { width: 844, height: 390 };
    const page = await browser.newPage({ viewport: portrait, hasTouch: true });
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.stack || error.message));
    page.on("response", (response) => {
      if (response.status() >= 400)
        failures.push(`${response.status()} ${response.url()}`);
    });
    page.on("requestfailed", (request) => {
      failures.push(`${request.failure()?.errorText} ${request.url()}`);
    });
    await page.goto((process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023") + "/campus");
    await page.waitForSelector("body[data-ready]");
    // The tour loads ground textures. Compare the same detail level before and after it.
    await page.locator("nav button").nth(1).click();
    await page.waitForSelector('body[data-detail="ready"]');
    await page.locator("nav button").first().click();
    // Exclude changing labels and focus indicators from the pixel comparison.
    await page.addStyleTag({ content: "body > :not(canvas){visibility:hidden!important}" });
    async function frame(size) {
      await page.setViewportSize(size);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
          ),
      );
      return page.screenshot();
    }
    const reset = () => page.evaluate(() => document.querySelector("nav button").click());
    const initial = await frame(portrait);
    await page.touchscreen.tap(190, 400);
    const tapped = await frame(landscape);
    await reset();
    assert(tapped.equals(await frame(landscape)), "tap disabled overview fitting");
    assert(initial.equals(await frame(portrait)), "portrait overview changed");
    await page.mouse.move(190, 400);
    await page.mouse.down();
    await page.mouse.move(250, 430);
    await page.mouse.up();
    const rotated = await frame(portrait);
    assert(!initial.equals(rotated), "drag did not rotate");
    await frame(landscape);
    assert(rotated.equals(await frame(portrait)), "resize lost rotation");
    await page.evaluate(() => {
      const tour = document.querySelector("#tour");
      tour.click();
      tour.click();
    });
    await frame(landscape);
    await page.evaluate(() => document.querySelector("#exitTour").click());
    assert(rotated.equals(await frame(portrait)), "tour lost rotation");
    await reset();
    const session = await page.context().newCDPSession(page);
    const touch = (type, ...xs) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: xs.map((x, id) => ({ x, y: 400, id })),
      });
    await page.evaluate(() => {
      window.touchIds = [];
      document.addEventListener("pointerdown", (event) => window.touchIds.push(event.pointerId));
    });
    await touch("touchStart", 150, 240);
    await touch("touchMove", 110, 280);
    // CDP touchEnd identifies the released finger, not the remaining one.
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [{ x: 280, y: 400, id: 1 }],
    });
    const pinched = await frame(portrait);
    assert(!initial.equals(pinched), "pinch did not zoom");
    await touch("touchMove", 175);
    await touch("touchEnd");
    assert.equal(await page.evaluate(() => window.touchIds.length), 2, "unexpected new touch");
    const dragged = await frame(portrait);
    assert(!pinched.equals(dragged), "remaining finger did not rotate");
    await frame(landscape);
    assert(dragged.equals(await frame(portrait)), "resize lost touch view");
    await reset();
    assert(initial.equals(await frame(portrait)), "reset lost overview");
    await page.evaluate(() => {
      window.cancelled = [];
      document.addEventListener("pointercancel", (event) => window.cancelled.push(event.pointerId));
    });
    await touch("touchStart", 150, 240);
    await touch("touchCancel");
    const { started, cancelled } = await page.evaluate(() => ({
      started: window.touchIds.slice(-2),
      cancelled: window.cancelled,
    }));
    assert.equal(cancelled.length, 2, "both fingers must receive cancellation");
    assert.deepEqual(new Set(cancelled), new Set(started));
    await page.touchscreen.tap(190, 400);
    assert(tapped.equals(await frame(landscape)), "cancel left overview locked");
    assert(initial.equals(await frame(portrait)), "cancel changed portrait view");
    await touch("touchStart", 150);
    await touch("touchMove", 215);
    await touch("touchEnd");
    assert(!initial.equals(await frame(portrait)), "drag blocked after cancellation");
    assert.deepEqual(failures, [], "page or resource errors during campus interaction");
    console.log("Overview, tour, pinch-to-drag and touch cancellation passed");
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
