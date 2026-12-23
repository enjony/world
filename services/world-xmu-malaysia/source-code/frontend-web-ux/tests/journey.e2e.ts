import { test, expect, type Page } from "@playwright/test";
import { join } from "node:path";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { places, route } from "../src/places";
import { saveKey } from "../src/progress";
import { azimuth, local, inverse, px } from "../src/survey";
import { crossing } from "../src/perimeter";

const faults = new WeakMap<Page, string[]>();
const ready = async (page: Page, path = "/") => {
  await page.goto(path);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
};
const data = (page: Page, key: string) => page.locator("body").getAttribute("data-" + key);
const number = async (page: Page, key: string) => Number(await data(page, key));
async function capture(page: Page, name: string) {
  if (!process.env.XMUM_CAPTURES) return;
  await mkdir(process.env.XMUM_CAPTURES, { recursive: true });
  await page.screenshot({ path: join(process.env.XMUM_CAPTURES, name + ".png"), timeout: 16000 });
}
async function visit(page: Page, code: string) {
  const panel = page.locator("body");
  const p = places.find((x) => x.code === code)!;
  if ((await data(page, "panel")) !== "map") await page.keyboard.press("m");
  await expect(panel).toHaveAttribute("data-panel", "map");
  const search = page.getByRole("searchbox");
  await search.fill(p.name);
  await page.locator('#results [data-place="' + code + '"]').click();
  await expect(panel).toHaveAttribute("data-panel", "walk");
  await expect
    .poll(
      async () =>
        Math.hypot((await number(page, "x")) - p.spawn.x, (await number(page, "z")) - p.spawn.z),
      { message: code + " must land at the surveyed viewpoint" },
    )
    .toBeLessThan(0.04);
}
test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  faults.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (req) => {
    if (req.failure()?.errorText !== "net::ERR_ABORTED") errors.push("Failed " + req.url());
  });
  page.on("request", (req) => {
    if (!req.url().startsWith(baseURL + "/") && !/^(blob:|data:)/.test(req.url()))
      errors.push("External dependency " + req.url());
    if (req.url().includes("/api/save")) errors.push("Unexpected server save");
  });
  page.on("response", (res) => {
    if (res.status() >= 400) errors.push(res.status() + " " + res.url());
  });
});
test.afterEach(async ({ page }) => expect(faults.get(page)).toEqual([]));

test("walk through the gate to A3 and retrace the same route", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page);
  await capture(page, "01-entry");
  const y = await number(page, "y");
  expect(y).toBeCloseTo(-3.15);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await expect
    .poll(async () => await number(page, "z"), { timeout: 36000, intervals: [200, 400, 800] })
    .toBeLessThan(-0.6);
  await page.keyboard.up("w");
  await expect.poll(async () => await number(page, "y")).toBeGreaterThan(-0.05);
  await capture(page, "02-entrance");
  await page.keyboard.down("s");
  await expect
    .poll(async () => await number(page, "z"), { timeout: 36000, intervals: [200, 400, 700] })
    .toBeGreaterThan(108);
  await page.keyboard.up("s");
  await page.keyboard.up("Shift");
  expect(await number(page, "y")).toBeCloseTo(y, 1);
  await capture(page, "03-return");
});
test("walk from the outer sidewalk across both lanes and cycle back to the landing", async ({
  page,
}) => {
  const start = local(crossing, 7.54, 12.16);
  const readLane = async () =>
    inverse(crossing, { x: await number(page, "x"), z: await number(page, "z") });
  await ready(page, `/?prefetch=0&time=dusk&x=${start.x}&z=${start.z}&yaw=${crossing.yaw}&pitch=0`);
  expect((await readLane()).z).toBeCloseTo(12.16, 1);
  await capture(page, "outside-crossing");
  await page.keyboard.down("w");
  await expect
    .poll(async () => (await readLane()).z, { timeout: 22000, intervals: [120] })
    .toBeLessThan(-9.8);
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "bike");
  await page.keyboard.down("s");
  await expect
    .poll(async () => (await readLane()).z, { timeout: 23000, intervals: [120] })
    .toBeGreaterThan(11.5);
  await page.keyboard.up("s");
  expect((await readLane()).x).toBeCloseTo(7.54, 1);
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes");
  expect((await readLane()).z).toBeGreaterThan(11.4);
  expect(await data(page, "ride")).toBe("bike");
});

test("A3 glass doors, foyer, save, exit and reclosure through real controls", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/?x=0.15&z=6&yaw=0&pitch=-0.07&prefetch=0");
  const button = page.getByRole("button", { name: "打开百姓大楼玻璃门" });
  await expect(button).toBeHidden();
  await page.keyboard.down("w");
  await expect.poll(() => data(page, "blocked")).toBe("true");
  await page.keyboard.up("w");
  await expect(button).toBeVisible();
  const stopped = await number(page, "z");
  expect(stopped).toBeGreaterThan(-2.6);
  expect(stopped).toBeLessThan(-2.4);
  await capture(page, "20-door");
  await page.keyboard.press("r");
  await expect(button).toBeHidden();
  await expect.poll(() => number(page, "door")).toBe(1);
  await capture(page, "21-open");
  await page.keyboard.down("w");
  await expect(page.locator("#location")).toHaveText("百姓大楼门厅");
  await expect.poll(() => number(page, "z")).toBeLessThan(-4.4);
  await page.keyboard.up("w");
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");
  const inside = await number(page, "z");
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await page.reload();
  await expect(page.locator("#location")).toHaveText("百姓大楼门厅");
  expect(await number(page, "z")).toBeCloseTo(inside, 1);
  expect(await number(page, "door")).toBe(1);
  await capture(page, "22-restored-foyer");
  await page.keyboard.press("e");
  await expect(page.locator("#notice")).toContainText("门厅外");
  await page.keyboard.press("f");
  await expect(page.locator("#notice")).toContainText("遮挡");
  await page.keyboard.down("w");
  await expect.poll(() => data(page, "blocked")).toBe("true");
  await page.keyboard.up("w");
  expect(await number(page, "z")).toBeGreaterThan(-8.25);
  expect(await number(page, "z")).toBeLessThan(-7.6);
  await page.keyboard.down("s");
  await expect.poll(() => number(page, "z")).toBeGreaterThan(4.8);
  await page.keyboard.up("s");
  await expect.poll(() => number(page, "door")).toBe(0);
  await page.keyboard.down("w");
  await expect.poll(() => data(page, "blocked")).toBe("true");
  await page.keyboard.up("w");
  expect(await number(page, "z")).toBeCloseTo(stopped, 1);
  await expect(button).toBeVisible();
});
for (const side of [-1, 1]) {
  test(
    "A3 gallery " + side + " keeps the door open through a saved walk and returns to the court",
    async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 600 });
      await ready(page, "/?x=0&z=-2.5&yaw=0&pitch=0&prefetch=0");
      const held = async (key: string, condition: () => Promise<boolean>) => {
        await page.keyboard.down(key);
        try {
          await expect.poll(condition, { intervals: [40] }).toBe(true);
        } finally {
          await page.keyboard.up(key);
        }
      };
      await page.keyboard.press("r");
      await expect.poll(() => number(page, "door")).toBe(1);
      await held("w", async () => (await number(page, "z")) < -7.58);
      await held(side > 0 ? "d" : "a", async () => side * (await number(page, "x")) > 19.3);
      await expect(page.locator("#location")).toHaveText("百姓大楼侧廊");
      await expect(page.locator("#location-en")).toHaveText("A3 · Gallery");
      expect(await number(page, "door")).toBe(1);
      await page.getByRole("button", { name: "视角回正" }).click();
      await expect.poll(async () => side * (await number(page, "yaw"))).toBeGreaterThan(1.54);
      const x = await number(page, "x");
      expect(Math.abs(x)).toBeCloseTo(19.41, 1);
      await capture(page, "23-gallery-" + side);
      await page.keyboard.press("m");
      await expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");
      await page.keyboard.press("m");
      await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
      await page.reload();
      await expect(page.locator("#location")).toHaveText("百姓大楼侧廊");
      expect(await number(page, "x")).toBeCloseTo(x, 1);
      expect(await number(page, "door")).toBe(1);
      await page.keyboard.press("e");
      await expect(page.locator("#notice")).toContainText("门厅外");
      await page.keyboard.press("f");
      await expect(page.locator("#notice")).toContainText("遮挡");
      await held("w", async () => side * (await number(page, "x")) < 0.51);
      await expect(page.locator("#location")).toHaveText("百姓大楼门厅");
      await expect(page.locator("#location-en")).toHaveText("A3 · Foyer");
      await page.getByRole("button", { name: "视角回正" }).click();
      await expect.poll(async () => Math.cos(await number(page, "yaw"))).toBeLessThan(-0.97);
      await held("w", async () => (await number(page, "z")) > 4);
      await expect.poll(() => number(page, "door")).toBe(0);
      await expect(page.locator("#location")).toHaveText("百姓大楼");
    },
  );
}
test("cycle, save, reopen, take off, climb, land and switch to dusk", async ({ page }) => {
  const body = page.locator("body");
  await ready(page);
  await page.keyboard.press("e");
  await expect(body).toHaveAttribute("data-ride", "bike");
  await page.keyboard.down("w");
  await expect.poll(async () => await number(page, "z")).toBeLessThan(109);
  await page.keyboard.up("w");
  await page.keyboard.press("m");
  await expect(body).toHaveAttribute("data-panel", "map");
  await expect(page.locator("#atlas")).toBeVisible();
  const z = await number(page, "z");
  await ready(page);
  await expect(body).toHaveAttribute("data-ride", "bike");
  expect(Math.abs((await number(page, "z")) - z)).toBeLessThan(1.4);
  await page.keyboard.press("f");
  await expect(body).toHaveAttribute("data-ride", "fly");
  await expect.poll(async () => await number(page, "y")).toBeGreaterThan(16);
  await page.keyboard.down("Space");
  await expect.poll(async () => await number(page, "y")).toBeGreaterThan(29);
  await page.keyboard.up("Space");
  await capture(page, "04-flight");
  await page.keyboard.press("f");
  await expect(body).toHaveAttribute("data-ride", "walk");
  await page.keyboard.press("t");
  await expect.poll(async () => await number(page, "dusk")).toBe(1);
  await capture(page, "05-evening");
});
test("lift off from both residence courtyards without leaving the map arrival point", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/sky-view?prefetch=0");
  const body = page.locator("body");
  const fly = page.getByRole("button", { name: "起飞或降落" });
  for (const code of ["D1", "LY1"]) {
    await visit(page, code);
    const ground = await number(page, "y");
    await capture(page, "courtyard-" + code);
    await fly.click();
    await expect(body).toHaveAttribute("data-ride", "fly");
    await expect.poll(() => number(page, "y")).toBeGreaterThan(ground + 18);
    await fly.click();
    await expect(body).toHaveAttribute("data-ride", "walk");
    expect(await number(page, "y")).toBeCloseTo(ground);
    await expect(body).toHaveAttribute("data-place", code);
  }
});
test("the bike is visible in play and excluded from the actual downloaded postcard", async ({
  page,
}) => {
  // Compare the static turf and centre line in the bottom half of the
  // screen with an unobstructed view from the very same saddle height.
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/?place=field&prefetch=0");
  await page.mouse.move(488, 192);
  await page.mouse.down();
  await page.mouse.move(488, 312, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => number(page, "pitch")).toBeCloseTo(-0.2814, 2);
  await page.keyboard.press("e");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "bike");
  await expect(page.locator("#notice")).toBeHidden();
  await capture(page, "28-handlebars");
  await page.keyboard.press("h");
  const rider = await page.screenshot();
  await page.keyboard.press("c");
  await expect(page.locator("body")).toHaveAttribute("data-photos", "1");
  await page.keyboard.press("p");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".photos .download").click(),
  ]);
  const frame = places.find((p) => p.code === "field")!.spawn;
  const pitch = frame.pitch - 120 * 0.00272;
  await ready(
    page,
    `/?x=${frame.x}&z=${frame.z}&y=1.51&yaw=${frame.yaw}&pitch=${pitch}&clean=1&prefetch=0`,
  );
  const lower = (img: Buffer | string) =>
    sharp(img)
      .extract({ left: 206, top: 326, width: 612, height: 274 })
      .removeAlpha()
      .raw()
      .toBuffer();
  const clean = await lower(await page.screenshot());
  const changed = async (img: Buffer | string) => {
    const pixels = await lower(img);
    return (
      pixels.reduce((sum, n, i) => sum + Number(Math.abs(n - clean[i]!) > 32), 0) / pixels.length
    );
  };
  const shown = await changed(rider);
  const saved = await changed(await download.path());
  console.log("Lower frame fraction changed in play and on the postcard", shown, saved);
  expect(shown).toBeGreaterThan(0.04);
  expect(saved).toBeLessThan(0.015);
});
test.describe("touch directory", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
  });
  test("a new building code brings the exact result and its route button back into view", async ({
    page,
    context,
  }) => {
    await ready(page, "/sky-view?place=field&prefetch=0");
    const search = page.getByRole("searchbox"),
      results = page.locator("#results");
    await search.tap();
    const bounds = (await results.boundingBox())!;
    const session = await context.newCDPSession(page);
    for (let i = 0; i <= 12; i++) {
      const touchPoints = [
        {
          id: 1,
          x: bounds.x + bounds.width * 0.4,
          y: bounds.y + bounds.height * (0.85 - i * 0.06),
        },
      ];
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints,
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => results.evaluate((el) => el.scrollTop)).toBeGreaterThan(120);
    await search.fill("b");
    await expect(results.locator("[data-place]").first()).toHaveAttribute("data-place", "B");
    const plan = results.locator("[data-guide=B]");
    await expect(plan).toBeInViewport({ ratio: 1 });
    await capture(page, "phone-search-after-scroll");
    await plan.tap();
    await expect(page.locator("#route-start")).toBeVisible();
    await expect(page.locator("#route-destination")).toHaveText("国际学术交流中心");
    await page.locator("#route-start").tap();
    const body = page.locator("body");
    await expect(body).toHaveAttribute("data-panel", "walk");
    await expect(body).toHaveAttribute("data-guiding", "B");
    await page.locator("nav [data-action=map]").tap();
    await search.fill("Ｂ");
    await search.press("Enter");
    await expect(body).toHaveAttribute("data-panel", "walk");
    await expect(body).toHaveAttribute("data-place", "B");
    await expect(body).toHaveAttribute("data-guiding", "");
  });
});

test("map pan, wheel zoom, search by alias and verified arrival at all 30 destinations", async ({
  page,
}) => {
  await ready(page, "/sky-view");
  await capture(page, "06-atlas");
  const before = await number(page, "zoom");
  await page.mouse.move(620, 325);
  await page.mouse.wheel(0, -180);
  await expect.poll(async () => await number(page, "zoom")).toBeGreaterThan(before);
  const pin = page.locator("#here");
  const x = (await pin.boundingBox())!.x;
  await page.mouse.move(639, 208);
  await page.mouse.down();
  await page.mouse.move(751, 230, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await pin.boundingBox())!.x).toBeGreaterThan(x + 60);
  await page.getByRole("searchbox").fill("图书馆");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
  for (const p of places) await visit(page, p.code);
  await ready(page, "/?place=384697");
  await expect(page.locator("#location")).toHaveText("百姓大楼");
});
test("orbit the map, keep pins aligned, then pick an exact point on the pitch from above", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1220, height: 740 });
  await ready(page, "/sky-view?place=field&prefetch=0");
  const front = places.find((p) => p.code === "field")!.spawn;
  const turn = () => number(page, "turn");
  await page.mouse.move(676, 400);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(759, 459, { steps: 6 });
  await page.mouse.up({ button: "right" });
  await expect.poll(turn).toBeCloseTo(0.664, 2);
  await expect.poll(() => number(page, "elevation")).toBeCloseTo(0.354, 2);
  await noPinOverlap(page);
  await capture(page, "25-orbit");
  await page.getByRole("button", { name: "全览" }).click();
  await expect.poll(turn).toBe(0);
  await expect.poll(() => number(page, "elevation")).toBe(0);
  await page.getByRole("button", { name: "我的位置" }).click();
  await page.getByRole("button", { name: "旋转地图" }).click();
  await expect.poll(turn).toBeCloseTo(Math.PI / 4, 3);
  await page.keyboard.press("v");
  await expect(page.getByRole("button", { name: "切换到斜视" })).toBeVisible();
  await expect
    .poll(() => number(page, "elevation"))
    .toBeCloseTo(Math.PI / 2 - Math.asin(1 / Math.sqrt(3)), 3);
  await noPinOverlap(page);
  await capture(page, "26-overhead");
  const pointer = (await page.locator("#here").boundingBox())!;
  const zoom = await number(page, "zoom");
  const dx = 9.5,
    dz = 6.25,
    angle = azimuth + Math.PI / 4;
  // User marker and the target are in a real, unobstructed part of the ground.
  const x =
    pointer.x + pointer.width / 2 + px * zoom * (Math.cos(angle) * dx - Math.sin(angle) * dz);
  const y =
    pointer.y + pointer.height / 2 + px * zoom * (Math.sin(angle) * dx + Math.cos(angle) * dz);
  await page.keyboard.press("h");
  await page.mouse.dblclick(x, y, { delay: 50 });
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await expect
    .poll(async () =>
      Math.hypot(
        (await number(page, "x")) - front.x - dx,
        (await number(page, "z")) - front.z - dz,
      ),
    )
    .toBeLessThan(0.43);
});
test("bookmarked map zoom and map labels survive a resize while the interface is hidden", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/sky-view?place=field&zoom=3.25&prefetch=0");
  const frame = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  await page.getByRole("button", { name: "放大" }).click();
  await expect.poll(() => number(page, "zoom")).toBe(3.5);
  await page.getByRole("button", { name: "全览" }).click();
  await expect.poll(() => number(page, "zoom")).toBeLessThan(1);
  await page.keyboard.press("h");
  await expect(page.locator("#ui")).toBeHidden();
  await page.setViewportSize({ width: 900, height: 500 });
  await frame();
  await page.keyboard.press("h");
  await expect(page.locator("#atlas")).toBeVisible();
  await frame();
  await noPinOverlap(page);
  await capture(page, "map-labels-after-resize");
  await page.locator('.pin[data-place="A3"]').click();
  await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
});

test.describe("short landscape map", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
  });
  test("rotation keeps the bookmarked player and fitted route clear of controls", async ({
    page,
  }) => {
    const landscape = { width: 568, height: 320 };
    await ready(page, "/sky-view?place=field&zoom=3.5&prefetch=0");
    await page.setViewportSize(landscape);
    await expect(page.locator("#here")).toBeInViewport({ ratio: 1 });
    await capture(page, "landscape-bookmark");
    await page.setViewportSize({ width: 320, height: 568 });
    await ready(page, "/sky-view?place=B&prefetch=0");
    await page.getByRole("searchbox").fill("D2");
    await page.locator("#results [data-guide=D2]").tap();
    await expect(page.locator("#route-start")).toBeVisible();
    const line = page.locator("#route-line path").first();
    await expect(line).toHaveAttribute("d", /^M.*L/);
    const portrait = (await line.getAttribute("d"))!;
    await page.setViewportSize(landscape);
    await expect(line).not.toHaveAttribute("d", portrait);
    const clear = async () => {
      await expect(page.locator("#route-end")).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(() => {
          const path = document.querySelector<SVGPathElement>("#route-line path")!;
          const tools = document.querySelector(".tools")!.getBoundingClientRect();
          const end = document.querySelector("#route-end")!.getBoundingClientRect();
          if (
            document
              .elementFromPoint(end.x + end.width / 2, end.y + end.height / 2)
              ?.closest("button")
          )
            return false;
          for (let i = 0; i < path.getTotalLength(); i += 3) {
            const p = path.getPointAtLength(i);
            if (p.x > tools.left && p.y > tools.top && p.x < tools.right && p.y < tools.bottom)
              return false;
          }
          return true;
        }),
      ).toBe(true);
      await noPinOverlap(page);
    };
    await clear();
    await capture(page, "landscape-route-end");
    await page.locator("#route-start").tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    await page.locator("nav [data-action=map]").tap();
    await expect(page.locator("#route-start")).toBeVisible();
    await clear();
    await page.locator("#itinerary [data-action=direct]").tap();
    await expect(page.locator("body")).toHaveAttribute("data-place", "D2");
  });
});

test("map labels support wheel zoom, dragging and a separate deliberate click", async ({
  page,
}) => {
  await ready(page, "/sky-view?prefetch=0");
  const pin = page.locator('.pin[data-place="A3"]');
  const before = await number(page, "zoom");
  await pin.hover();
  await page.mouse.wheel(0, -140);
  await expect.poll(() => number(page, "zoom")).toBeGreaterThan(before);
  const rect = (await pin.boundingBox())!;
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 94, y - 45, { steps: 9 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await pin.boundingBox())!.x - rect.x)).toBe(94);
  await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
  await pin.click();
  await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
});
test("an empty plinth cannot earn a postcard, and a failed statue download can be retried", async ({
  page,
}) => {
  await ready(page, "/?place=field&prefetch=0");
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => (release = resolve));
  // Truncate one required chunk after the player has tried to photograph the plinth.
  await page.route(
    /\/casting-0-.*\.bin$/,
    async (request) => {
      await delayed;
      await request.fulfill({ status: 200, body: Buffer.alloc(1) });
    },
    { times: 1 },
  );
  try {
    await page.keyboard.press("p");
    await page.getByRole("button", { name: "前往陈嘉庚像拍照" }).click();
    await expect(page.getByRole("button", { name: "正在载入陈嘉庚像" })).toBeDisabled();
    await capture(page, "postcard-awaiting-statue");
    await page.keyboard.press("c");
    await expect(page.locator("#notice")).toContainText("最近随拍");
    expect(await number(page, "photos")).toBe(0);
  } finally {
    release();
  }
  const retry = page.getByRole("button", { name: "重新载入陈嘉庚像" });
  await expect(retry).toBeEnabled();
  await expect(page.locator("#flash")).toHaveCSS("opacity", "0");
  await capture(page, "postcard-retry");
  await retry.click();
  const shutter = page.getByRole("button", { name: "拍摄陈嘉庚像" });
  await expect(shutter).toBeEnabled();
  await capture(page, "postcard-recovered");
  await shutter.click();
  await expect(page.locator("body")).toHaveAttribute("data-photos", "1");
  await page.keyboard.press("p");
  await expect(page.getByRole("link", { name: "保存最近随拍" })).toBeVisible();
  await expect(page.getByRole("link", { name: "保存陈嘉庚像" })).toBeVisible();
});

test("opening a panel in the shutter frame keeps the walk photo and correct count", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  // Pause between animation frames so the two real inputs cannot be separated by a render.
  const start = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: start });
  await ready(page, "/?place=statue&prefetch=0");
  await page.clock.pauseAt(start + 60000);
  const before = await page.screenshot();
  await page.keyboard.press("c");
  await page.keyboard.press("m");
  await page.clock.resume();
  await expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");
  await page.keyboard.press("p");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "保存陈嘉庚像" }).click(),
  ]);
  // Compare the static centre of the first-person image, away from all controls.
  const centre = (img: Buffer | string) =>
    sharp(img)
      .extract({ left: 312, top: 100, width: 400, height: 300 })
      .removeAlpha()
      .raw()
      .toBuffer();
  const scene = await centre(before),
    saved = await centre(await download.path());
  const error = saved.reduce((sum, n, i) => sum + Math.abs(n - scene[i]!), 0) / scene.length;
  expect(error).toBeLessThan(12);
  await page.getByRole("button", { name: "前往百姓大楼拍照" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
  await page.clock.pauseAt(start + 120000);
  await page.keyboard.press("c");
  await page.keyboard.press("p");
  await page.clock.resume();
  await expect(page.locator("#dialog-title")).toContainText("2 / 7");
  await expect(page.locator(".photo-preview")).toHaveCount(2);
});

test("postcard direction, duplicate shots, local album and download", async ({ page }) => {
  await ready(page);
  await page.keyboard.press("c");
  await expect(page.locator("#notice")).toContainText("靠近");
  expect(await number(page, "photos")).toBe(0);
  await visit(page, "statue");
  await page.mouse.move(500, 180);
  await page.mouse.down();
  await page.mouse.move(500, 410, { steps: 7 });
  await page.mouse.up();
  await expect(page.locator("#objective")).toContainText("抬头");
  await page.keyboard.press("c");
  await expect(page.locator("#notice")).toContainText("靠近");
  expect(await number(page, "photos")).toBe(0);
  await visit(page, "statue");
  await page.mouse.move(620, 320);
  await page.mouse.down();
  await page.mouse.move(228, 320, { steps: 7 });
  await page.mouse.up();
  await page.keyboard.press("c");
  await expect(page.locator("#notice")).toContainText("靠近");
  expect(await number(page, "photos")).toBe(0);
  for (const [i, p] of route.entries()) {
    await visit(page, p.code);
    await page.keyboard.press("c");
    await expect(page.locator("body")).toHaveAttribute("data-photos", String(i + 1));
    if (i === 0) {
      await page.keyboard.press("c");
      await expect(page.locator("#notice")).toContainText("已更新");
      expect(await number(page, "photos")).toBe(1);
    }
  }
  await ready(page);
  await page.keyboard.press("p");
  await expect(page.locator("dialog img")).toHaveCount(route.length);
  await expect(page.locator(".hint")).toContainText("已集齐");
  await capture(page, "07-album");
  const pending = page.waitForEvent("download");
  await page.locator("dialog a").first().click();
  const download = await pending;
  expect(download.suggestedFilename()).toContain("陈嘉庚像");
  expect(await download.failure()).toBeNull();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).not.toBeVisible();
  // With all seven postcards stamped, the compass points to the door
  // inside A3. Back through it and the album tick should be upright.
  await ready(page, "/?x=0&z=-6.6&yaw=.12&pitch=0&prefetch=0");
  await expect(page.getByRole("button", { name: "转向正门出口" })).toBeVisible();
  const arrow = page.locator("#arrow");
  await expect(arrow).toHaveAttribute("data-icon", "pointer");
  await page.keyboard.down("s");
  try {
    await expect.poll(() => number(page, "z")).toBeGreaterThan(-2.8);
  } finally {
    await page.keyboard.up("s");
  }
  await expect(arrow).toHaveAttribute("data-icon", "check");
  await capture(page, "07a-album-return");
  await expect(arrow).toHaveCSS("transform", "none", { timeout: 1200 });
  await page.getByRole("button", { name: "查看校园明信片" }).click();
  await expect(page.locator("dialog img")).toHaveCount(route.length);
});

test.describe("touch phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("a statue outside the portrait frame stays a free shot until re-centred", async ({
    page,
    context,
  }) => {
    await ready(page, "/?place=statue&prefetch=0");
    const session = await context.newCDPSession(page);
    const turn = async (dx: number) => {
      const eye = { id: 1, x: 165, y: 422 };
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [eye] });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...eye, x: eye.x + dx }],
      });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    // 29° is within the desktop tolerance, but the phone sees only 20° on either side.
    await turn(91);
    await expect(page.locator("#objective")).toContainText("向左看");
    await page.locator("#touch .shutter").tap();
    await expect(page.locator("#notice")).toContainText("靠近");
    expect(await number(page, "photos")).toBe(0);
    await turn(-91);
    await page.getByRole("button", { name: "拍摄陈嘉庚像" }).tap();
    await expect(page.locator("body")).toHaveAttribute("data-photos", "1");
    await page.locator("nav [data-action=album]").tap();
    await expect(page.getByRole("link", { name: "保存最近随拍" })).toBeVisible();
    await expect(page.getByRole("link", { name: "保存陈嘉庚像" })).toBeVisible();
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-photos", "1");
    await page.locator("nav [data-action=album]").tap();
    await expect(page.locator(".photo-preview")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "保存陈嘉庚像" })).toBeVisible();
  });
  test("tap the A3 door, enter with the stick and step back outdoors", async ({
    page,
    context,
  }) => {
    await ready(page, "/?x=0&z=0&yaw=0&pitch=-0.04&prefetch=0");
    const button = page.getByRole("button", { name: "打开百姓大楼玻璃门" });
    await expect(button).toBeVisible();
    await capture(page, "23-phone-door");
    await button.tap();
    await expect.poll(() => number(page, "door")).toBe(1);
    const session = await context.newCDPSession(page);
    const stick = (await page.locator("#joy").boundingBox())!;
    const middle = { id: 1, x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
    for (const dy of [-31, 31]) {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [middle] });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...middle, y: middle.y + dy }],
      });
      if (dy < 0) await expect.poll(() => number(page, "z"), { intervals: [100] }).toBeLessThan(-4);
      else await expect.poll(() => number(page, "z")).toBeGreaterThan(4);
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      if (dy < 0) {
        await expect(page.locator("#location")).toHaveText("百姓大楼门厅");
        await capture(page, "24-phone-lobby");
      }
    }
    await expect.poll(() => number(page, "door")).toBe(0);
  });
  test("joystick and simultaneous camera drag, capture and landscape map travel", async ({
    page,
    context,
  }) => {
    await ready(page);
    await capture(page, "08-phone");
    const session = await context.newCDPSession(page);
    const stick = (await page.locator("#joy").boundingBox())!;
    const center = { id: 1, x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
    const eye = { id: 2, x: 321, y: 325 };
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [center, eye],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { ...center, y: center.y - 37 },
        { ...eye, x: 282 },
      ],
    });
    await expect.poll(async () => await number(page, "z")).toBeLessThan(112);
    await expect.poll(async () => await number(page, "yaw")).toBeGreaterThan(0.15);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.locator("nav [data-action=map]").tap();
    await capture(page, "09-phone-map");
    await page.getByRole("searchbox").tap();
    await page.getByRole("searchbox").fill("音乐岛");
    await page.locator("#results [data-place=island]").tap();
    await expect(page.locator("body")).toHaveAttribute("data-place", "island");
    await page.locator("#touch .shutter").tap();
    await expect(page.locator("body")).toHaveAttribute("data-photos", "1");
    await page.locator("nav [data-action=album]").tap();
    const preview = page.locator(".photo-preview");
    await expect(preview).toBeVisible();
    await expect(preview.locator("img")).toHaveCSS("object-fit", "contain");
    await preview.tap();
    const print = page.locator(".print img");
    await expect(print).toBeVisible();
    expect(
      await print.evaluate(
        (el) => (el as HTMLImageElement).naturalHeight > (el as HTMLImageElement).naturalWidth,
      ),
    ).toBe(true);
    await capture(page, "10-portrait-postcard");
    await page.locator(".print .back").tap();
    await expect(preview).toBeVisible();
    await page.locator("#collection [data-action=close]").tap();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator("#touch [data-action=bike]").tap();
    await expect(page.locator("body")).toHaveAttribute("data-ride", "bike");
    await capture(page, "10-landscape");
    await page.locator("nav [data-action=map]").tap();
    await page.locator("[data-action=zoomIn]").tap();
    await page.getByRole("button", { name: "返回漫游" }).tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  });
});

test("both dining halls have open porticos, a level D6 apron and two flights at Ling Yun", async ({
  page,
}) => {
  // data-y reports metres to two decimals. The 115 mm kerb at D6
  // leads onto one flat apron. Only Ling Yun has a stair landing.
  for (const [code, y, door] of [
    ["D6", 0.12, 15.45],
    ["LY3", 1.62, 21.4],
  ] as const) {
    await ready(page, "/?place=" + code);
    const place = places.find((p) => p.code === code)!;
    const distance = async () =>
      Math.hypot(
        (await number(page, "x")) - place.target.x,
        (await number(page, "z")) - place.target.z,
      );
    expect(await distance()).toBeGreaterThan(41);
    const levels = await page.evaluateHandle(() => {
      const body = document.body;
      const heights = new Set([Number(body.dataset.y)]);
      const observer = new MutationObserver(() => heights.add(Number(body.dataset.y)));
      observer.observe(body, { attributes: true, attributeFilter: ["data-y"] });
      return { heights, observer };
    });
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await expect.poll(() => data(page, "blocked"), { timeout: 18000 }).toBe("true");
    await page.keyboard.up("w");
    await expect.poll(distance).toBeCloseTo(door, 1);
    await expect.poll(() => number(page, "y")).toBeCloseTo(y, 2);
    const checkLevels = async () => {
      const seen = await levels.evaluate(({ heights }) => {
        const path = [...heights];
        heights.clear();
        // A level landing no longer publishes duplicate data-y mutations.
        // Start the return leg at the actual height reached on the way in.
        heights.add(Number(document.body.dataset.y));
        return path;
      });
      if (code === "D6") expect(seen.sort()).toEqual([0, 0.12]);
      else expect(seen).toEqual(expect.arrayContaining([0, 0.81, 1.62]));
    };
    await checkLevels();
    // The player stops within arm's reach of the glazing. A dark drum or
    // full-height centre stiles used to cover most of the visible room.
    const { width, height } = page.viewportSize()!;
    const centre = await page.screenshot({
      clip: {
        x: Math.floor(width * 0.2),
        y: Math.floor(height * 0.2),
        width: Math.floor(width * 0.6),
        height: Math.floor(height * 0.6),
      },
    });
    const pixels = await sharp(centre).greyscale().raw().toBuffer();
    const lit = pixels.reduce((n, y) => n + Number(y > 80), 0);
    expect(lit / pixels.length, code + " room behind the glass").toBeGreaterThan(0.55);
    await capture(page, "entrance-" + code);
    await page.keyboard.down("s");
    await expect.poll(distance, { timeout: 15000 }).toBeGreaterThan(38);
    await page.keyboard.up("s");
    await page.keyboard.up("Shift");
    await expect.poll(() => number(page, "y")).toBeCloseTo(0, 2);
    await checkLevels();
    await levels.evaluate(({ observer }) => observer.disconnect());
    await levels.dispose();
  }
});

async function noPinOverlap(page: Page) {
  const overlaps = await page.evaluate(() => {
    const seen = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".pin:not([hidden]),#here,.directory,.resume,.tools,.map-tip,#itinerary",
      ),
    )
      .map((el) => ({
        mark: el.dataset.place ?? el.id,
        box: el.getBoundingClientRect(),
        pin: el.classList.contains("pin"),
      }))
      .filter(({ box: r }) => r.width && r.height);
    const bad = [];
    const path = document.querySelector<SVGPathElement>("#route-line path")!;
    for (let i = 0; i < path.getTotalLength(); i += 4) {
      const p = path.getPointAtLength(i);
      for (const { pin, box, mark } of seen) {
        if (
          pin &&
          p.x >= box.left - 4 &&
          p.x <= box.right + 4 &&
          p.y >= box.top - 4 &&
          p.y <= box.bottom + 4
        )
          bad.push("route / " + mark);
      }
    }
    for (const a of seen)
      if (a.pin)
        for (const b of seen) {
          if (a === b) continue;
          const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
          const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
          if (x > 0.3 && y > 0.3) bad.push(a.mark + " / " + b.mark);
        }
    return bad;
  });
  expect(overlaps).toEqual([]);
}

test("optional walking guide loads on request, follows steps and leaves direct travel available", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/?prefetch=0");
  const planner = () =>
    page.evaluate(
      () =>
        performance.getEntriesByType("resource").filter((e) => e.name.includes("/footpath-"))
          .length,
    );
  expect(await planner()).toBe(0);
  await page.locator("#mission").click();
  const start = page.locator("#route-start");
  await expect(start).toBeVisible();
  await expect.poll(planner).toBe(1);
  await expect(page.locator("#route-destination")).toHaveText("陈嘉庚像");
  await expect.poll(async () => await number(page, "remaining")).toBeGreaterThan(12);
  await noPinOverlap(page);
  await capture(page, "14-statue-route");
  await start.click();
  await expect(page.locator("body")).toHaveAttribute("data-guiding", "statue");
  const z = await number(page, "z");
  await page.keyboard.down("w");
  await expect.poll(async () => await number(page, "z")).toBeLessThan(z - 2);
  expect(await number(page, "remaining")).toBeLessThan(12);
  await expect(page.locator("body")).toHaveAttribute("data-guiding", "");
  await page.keyboard.up("w");
  await expect(page.locator("#notice")).toContainText("已到达");
  await page.keyboard.press("m");
  await page.getByRole("searchbox").fill("红塔");
  await page.getByRole("button", { name: "步行至林间红塔" }).click();
  await expect(start).toBeVisible();
  await expect(page.locator("#route-line path").first()).toHaveAttribute("d", /^M.*L.*L/);
  await expect.poll(async () => await number(page, "remaining")).toBeGreaterThan(330);
  await noPinOverlap(page);
  await capture(page, "15-tower-route");
  await page.getByRole("button", { name: "结束路线" }).click();
  await expect(start).toBeHidden();
  await expect(page.locator("#route-line path").first()).toHaveAttribute("d", "");
  await expect.poll(planner).toBe(1);
  await visit(page, "tower");
});
test.describe("touch directions", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("dragging on a pin moves the map and a fresh tap visits the pin", async ({
    page,
    context,
  }) => {
    await ready(page, "/sky-view?place=A3&prefetch=0");
    const pin = page.locator('.pin[data-place="A3"]');
    await expect(pin).toBeVisible();
    const rect = (await pin.boundingBox())!;
    const session = await context.newCDPSession(page);
    for (let i = 0; i <= 6; i++) {
      const touchPoints = [
        { id: 1, x: rect.x + rect.width / 2 + i * 8, y: rect.y + rect.height / 2 + i * 12 },
      ];
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints,
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(async () => Math.round((await pin.boundingBox())!.y - rect.y)).toBe(72);
    await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
    await pin.tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
  });
  test("touch twist and pinch reproject the live path with no unintended teleport", async ({
    page,
    context,
  }) => {
    await ready(page, "/?place=bridge&prefetch=0");
    await page.locator("nav [data-action=map]").tap();
    await page.getByRole("searchbox").fill("水上音乐广场");
    await page.getByRole("button", { name: "步行至水上音乐广场" }).tap();
    await expect(page.locator("#route-start")).toBeVisible();
    const path = page.locator("#route-line path").first();
    const initial = (await path.getAttribute("d"))!;
    const initialHeading = await number(page, "turn");
    const session = await context.newCDPSession(page);
    const twist = async (n: number) => {
      const a = 0.056 * n,
        r = 64 - n * 0.8;
      const touchPoints = [-1, 1].map((sign, id) => ({
        id,
        x: 196 + sign * Math.cos(a) * r,
        y: 414 + sign * Math.sin(a) * r,
      }));
      await session.send("Input.dispatchTouchEvent", {
        type: n ? "touchMove" : "touchStart",
        touchPoints,
      });
    };
    for (let i = 0; i <= 8; i++) await twist(i);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => number(page, "turn")).toBeCloseTo(initialHeading + 0.448, 2);
    await expect(path).not.toHaveAttribute("d", initial);
    await page.getByRole("button", { name: "切换到俯视" }).tap();
    await expect(page.getByRole("button", { name: "切换到斜视" })).toBeVisible();
    await noPinOverlap(page);
    await capture(page, "27-touch-twist");
    await expect(page.locator("body")).toHaveAttribute("data-place", "bridge");
    await expect(page.locator("body")).toHaveAttribute("data-guiding", "island");
    await page.locator("#route-start").tap();
    await expect(page.locator("#mission-title")).toContainText("步行路线");
  });
  test("a search started before map tools arrive keeps labels clear as the sheet widens", async ({
    page,
  }) => {
    let release!: () => void;
    const readyForTools = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/map-tools-.*\.js$/, async (route) => {
      await readyForTools;
      await route.continue();
    });
    await ready(page, "/?place=bridge&prefetch=0");
    await page.locator("nav [data-action=map]").tap();
    await expect(page.locator(".pin[data-place=tangerine]")).toBeVisible();
    await page.getByRole("searchbox").fill("水上音乐广场");
    // Check the first layout that includes the lazy stylesheet, before
    // a later WebGL frame can correct an overlap.
    const layout = await page.evaluateHandle(() => {
      const atlas = document.getElementById("atlas")!;
      const directory = atlas.querySelector(".directory")!;
      const pin = atlas.querySelector(".pin[data-place=tangerine]")!;
      const initial = directory.getBoundingClientRect().width;
      const first = new Promise<boolean>((resolve) => {
        const observer = new MutationObserver(() => {
          if (!atlas.querySelector(".sky-actions")) return;
          observer.disconnect();
          const sheet = directory.getBoundingClientRect();
          const label = pin.getBoundingClientRect();
          resolve(
            sheet.width > initial &&
              (!label.width || label.top >= sheet.bottom || label.left >= sheet.right),
          );
        });
        observer.observe(atlas, { childList: true });
      });
      return { first };
    });
    release();
    await expect(page.locator(".sky-actions")).toBeAttached();
    expect(await layout.evaluate(({ first }) => first)).toBe(true);
    await layout.dispose();
    await noPinOverlap(page);
  });
  test("touch walking guide avoids map controls and routes around the lake", async ({ page }) => {
    await ready(page, "/?place=bridge&prefetch=0");
    await page.locator("nav [data-action=map]").tap();
    const search = page.getByRole("searchbox");
    await search.fill("水上音乐广场");
    await expect(page.getByRole("button", { name: "步行至水上音乐广场" })).toBeVisible();
    await noPinOverlap(page);
    await capture(page, "16-phone-search");
    await page.getByRole("button", { name: "步行至水上音乐广场" }).tap();
    await expect(page.locator("#route-start")).toBeVisible();
    await expect(page.locator("#results")).toBeHidden();
    await expect.poll(async () => await number(page, "remaining")).toBeGreaterThan(140);
    await expect(page.locator("#route-end")).toBeInViewport();
    await expect(page.locator(".pin[data-featured][data-place=island]")).toBeVisible();
    await noPinOverlap(page);
    await capture(page, "17-phone-route");
    await page.locator('[data-action="zoomIn"]').tap();
    await noPinOverlap(page);
    await page.locator("#route-start").tap();
    await expect(page.locator("#mission-title")).toContainText("步行路线");
    await capture(page, "18-phone-turn");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator("nav [data-action=map]").tap();
    await expect(page.locator("#route-start")).toBeVisible();
    await noPinOverlap(page);
    await capture(page, "19-landscape-route");
    await page.locator('[data-action="direct"]').tap();
    await expect(page.locator("body")).toHaveAttribute("data-place", "island");
    await expect(page.locator("body")).toHaveAttribute("data-guiding", "");
  });
});

const savedPosition = (page: Page) => page.evaluate((key) => localStorage.getItem(key), saveKey);

test("a walk bookmark survives map reload without replacing a prior save until the player acts", async ({
  page,
}) => {
  await ready(page, "/sky-view?prefetch=0");
  await visit(page, "LY3");
  const previous = await savedPosition(page);
  expect(previous).not.toBeNull();
  const body = page.locator("body");
  await ready(page, "/?place=bridge&time=dusk&prefetch=0");
  await page.keyboard.press("m");
  await expect(body).toHaveAttribute("data-map-ready", "yes");
  await page.reload();
  await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await expect(body).toHaveAttribute("data-panel", "map");
  await expect(body).toHaveAttribute("data-place", "bridge");
  await expect(body).toHaveAttribute("data-dusk", "1.00");
  expect(await savedPosition(page)).toBe(previous);
  await page.keyboard.press("m");
  await expect(body).toHaveAttribute("data-panel", "walk");
  await page.keyboard.press("t");
  await expect(body).toHaveAttribute("data-dusk", "0.00");
  await page.keyboard.press("m");
  await expect(body).toHaveAttribute("data-panel", "map");
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
    "/sky-view?mode=sandbox&prefetch=0",
  );
  expect(await savedPosition(page)).not.toBe(previous);
  await page.reload();
  await expect(body).toHaveAttribute("data-place", "bridge", { timeout: 32000 });
  await expect(body).toHaveAttribute("data-dusk", "0.00");
  await ready(page, "/?place=field&time=dusk&prefetch=0");
  const x = await number(page, "x"),
    z = await number(page, "z");
  await page.keyboard.down("w");
  await expect
    .poll(async () => Math.hypot((await number(page, "x")) - x, (await number(page, "z")) - z))
    .toBeGreaterThan(1);
  await page.keyboard.up("w");
  await page.keyboard.press("m");
  await expect(body).toHaveAttribute("data-panel", "map");
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
    "/sky-view?mode=sandbox&prefetch=0",
  );
  await page.reload();
  await expect(body).toHaveAttribute("data-place", "field", { timeout: 32000 });
  await expect(body).toHaveAttribute("data-dusk", "1.00");
  expect(Math.hypot((await number(page, "x")) - x, (await number(page, "z")) - z)).toBeGreaterThan(
    1,
  );
});

test.describe("touch bookmark", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("a map bookmark survives return and reload until explicit travel", async ({ page }) => {
    const body = page.locator("body");
    await ready(page, "/sky-view?place=field&time=dusk&zoom=1&prefetch=0");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByRole("button", { name: "返回漫游" }).tap();
    await expect(body).toHaveAttribute("data-panel", "walk");
    expect(new URL(page.url()).searchParams.has("zoom")).toBe(false);
    await page.reload();
    await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
    await expect(body).toHaveAttribute("data-panel", "walk");
    await expect(body).toHaveAttribute("data-place", "field");
    await expect(body).toHaveAttribute("data-dusk", "1.00");
    expect(await savedPosition(page)).toBeNull();
    await page.locator("nav [data-action=map]").tap();
    await page.getByRole("searchbox").fill("A3");
    await page.locator("#results [data-place=A3]").tap();
    await expect(body).toHaveAttribute("data-panel", "walk");
    expect(new URL(page.url()).search).toBe("");
    await page.reload();
    await expect(body).toHaveAttribute("data-place", "A3", { timeout: 32000 });
    await expect(body).toHaveAttribute("data-dusk", "1.00");
    expect(await savedPosition(page)).not.toBeNull();
  });
});

test("an idle restored flight keeps the saved light when previewing a time bookmark", async ({
  page,
}) => {
  await ready(page, "/?place=field&prefetch=0");
  await page.keyboard.press("f");
  await expect.poll(() => number(page, "y")).toBeGreaterThan(18);
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
  const previous = await savedPosition(page);
  expect(previous).not.toBeNull();
  await ready(page, "/?time=dusk&prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
  await expect(page.locator("body")).toHaveAttribute("data-dusk", "1.00");
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
  expect(await savedPosition(page)).toBe(previous);
  await ready(page, "/?prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-dusk", "0.00");
});

test("holding a movement key across the map waits for a fresh press", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/?prefetch=0");
  await page.keyboard.down("w");
  await expect.poll(() => number(page, "z")).toBeLessThan(113);
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-map-ready", "yes");
  await page.keyboard.press("v");
  await expect.poll(() => number(page, "elevation")).toBeGreaterThan(0);
  const here = page.locator("#here");
  const before = (await here.boundingBox())!;
  await page.keyboard.down("w"); // Native auto-repeat while the key is still down.
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  expect((await here.boundingBox())!.y).toBeCloseTo(before.y, 1);
  await page.keyboard.press("m");
  const stopped = await number(page, "z");
  await page.keyboard.down("w");
  await page.keyboard.press("t");
  await expect.poll(() => number(page, "dusk")).toBeGreaterThan(0.2);
  expect(await number(page, "z")).toBe(stopped);
  await page.keyboard.up("w");
  await page.keyboard.down("w");
  await expect.poll(() => number(page, "z")).toBeLessThan(stopped - 1);
  await page.keyboard.up("w");
});

test("keyboard focus supports holding the flight altitude buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/?prefetch=0");
  await page.keyboard.press("f");
  await expect.poll(() => number(page, "y")).toBeGreaterThan(18);
  const up = page.getByRole("button", { name: "升高" });
  for (let i = 0; i < 12 && !(await up.evaluate((b) => b === document.activeElement)); i++)
    await page.keyboard.press("Tab");
  await expect(up).toBeFocused();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await expect.poll(() => number(page, "y")).toBeGreaterThan(27);
  await page.keyboard.up("Enter");
  const high = await number(page, "y");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "降低" })).toBeFocused();
  await page.keyboard.down("Space");
  await expect.poll(() => number(page, "y")).toBeLessThan(high - 3);
  await page.keyboard.up("Space");
});

test.describe("two-thumb controls", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 } });
  test("tap actions while steering, release outside to cancel, stop on map", async ({
    page,
    context,
  }) => {
    await ready(page, "/?prefetch=0");
    const session = await context.newCDPSession(page);
    async function center(selector: string, id: number) {
      const b = (await page.locator(selector).boundingBox())!;
      return { id, x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }
    const stick = await center("#joy", 1);
    stick.y -= 18;
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [stick] });
    await expect.poll(() => number(page, "z")).toBeLessThan(114);
    async function tap(selector: string, cancel = false) {
      const key = await center(selector, 2);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [stick, key],
      });
      if (cancel) {
        key.x = 190;
        key.y = 320;
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [stick, key],
        });
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [key] });
    }
    await tap("#touch [data-action=bike]");
    await expect(page.locator("body")).toHaveAttribute("data-ride", "bike");
    const z = await number(page, "z");
    await tap("#touch [data-action=bike]", true);
    await expect.poll(() => number(page, "z")).toBeLessThan(z - 1);
    await expect(page.locator("body")).toHaveAttribute("data-ride", "bike");
    await tap("#touch [data-action=fly]");
    await expect(page.locator("#altitude")).toBeVisible();
    await tap("#touch .shutter");
    await expect(page.locator("#notice")).toContainText("已拍摄");
    await tap("nav [data-action=map]");
    await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.getByRole("button", { name: "返回漫游" }).tap();
    await expect(page.locator("#joy span")).toHaveCSS("transform", "none");
    await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
  });
  test("flight messages leave the altitude readout and buttons clear in both orientations", async ({
    page,
  }) => {
    await ready(page, "/?prefetch=0");
    await page.locator("#touch [data-action=fly]").tap();
    await expect(page.locator("#altitude")).toBeVisible();
    for (const viewport of [
      { width: 375, height: 667 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport);
      const notice = page.locator("#notice");
      await page.locator("#touch [data-action=bike]").tap();
      await expect(notice).toContainText("先降落");
      await page.locator("#touch .shutter").tap();
      await expect(notice).toContainText("已拍摄");
      await expect(page.locator("#flash")).toHaveCSS("opacity", "0");
      await expect(notice).toBeInViewport({ ratio: 1 });
      const n = (await notice.boundingBox())!,
        a = (await page.locator("#altitude").boundingBox())!;
      expect(
        n.y + n.height <= a.y ||
          a.y + a.height <= n.y ||
          n.x + n.width <= a.x ||
          a.x + a.width <= n.x,
      ).toBe(true);
      await capture(page, "flight-message-" + viewport.width);
    }
  });
});
