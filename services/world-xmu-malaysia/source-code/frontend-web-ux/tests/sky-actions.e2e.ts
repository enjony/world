import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { saveKey } from "../src/progress";
import { arms, islands, ring } from "../src/perimeter";
import { support } from "../src/landform";
import { local, projection, px, type Point } from "../src/survey";

async function ready(page: Page, mode: string) {
  await expect(
    page.locator("body[data-ready=yes][data-panel=map][data-map-ready=yes] #world"),
  ).toHaveAttribute("data-model", mode, { timeout: 32000 });
}

// Check visible bounds as well as hits. A control can still receive a tap
// at its centre when the button immediately above covers its upper edge.
async function layout(page: Page) {
  const issues = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const problems: string[] = [];
    const visible = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".directory,.map-display,.sky-actions,.map-bearing,.map-navigation,.map-tip,.tools,#here,.pin:not([hidden]),#itinerary,#inspection",
      ),
    )
      .map((el) => ({
        name: el.id || el.dataset.place || el.className,
        rect: el.getBoundingClientRect(),
      }))
      .filter(({ rect }) => rect.width && rect.height);
    for (const [i, { rect: r, name }] of visible.entries()) {
      if (
        r.left < -0.5 ||
        r.top < -0.5 ||
        r.right > innerWidth + 0.5 ||
        r.bottom > innerHeight + 0.5
      )
        problems.push(name + " clipped");
      for (const { rect: q, name: other } of visible.slice(i + 1)) {
        if (
          Math.min(r.right, q.right) - Math.max(r.x, q.x) > 0.5 &&
          Math.min(r.bottom, q.bottom) - Math.max(r.y, q.y) > 0.5
        ) {
          problems.push(name + " overlaps " + other);
        }
      }
    }
    for (const el of document.querySelectorAll<HTMLElement>(
      "#atlas button:not(#results button),#query",
    )) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
      if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
        problems.push(el.id + " obscured");
    }
    return problems;
  });
  expect(issues).toEqual([]);
  for (const [selector, right, bottom] of [
    ["#query", false, false],
    ["#map-help", true, false],
    ["#pan-drag", false, true],
    ["[data-action=zoomOut]", true, true],
  ] as const) {
    const node = page.locator(selector);
    await expect(node).toBeInViewport({ ratio: 0.99 });
    const rect = (await node.boundingBox())!,
      viewport = page.viewportSize()!;
    expect(rect.x + rect.width / 2 > viewport.width / 2, selector).toBe(right);
    expect(rect.y + rect.height / 2 > viewport.height / 2, selector).toBe(bottom);
  }
}
const pose = (page: Page) =>
  page.evaluate(() => {
    const { turn, elevation, zoom } = document.body.dataset;
    return {
      turn: Number(turn),
      elevation: Number(elevation),
      zoom: Number(zoom),
      marker: document.getElementById("here")!.style.transform,
    };
  });

// Use the actual camera from the share action. A junction can fit inside
// the canvas and still be entirely hidden by the compass or zoom controls.
async function visiblePerimeter(page: Page) {
  const { width, height } = page.viewportSize()!;
  const controls = await page
    .locator(
      ".directory,.map-display,.sky-actions,.map-bearing,.map-navigation,.map-tip,.tools,.pin:visible",
    )
    .evaluateAll((nodes) =>
      nodes.flatMap((el) => {
        const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
        return width && height ? [{ name: el.className, left, right, top, bottom }] : [];
      }),
    );
  await page.locator("#share-view").click();
  await expect(page.locator("#link-text")).toBeVisible();
  const params = new URL(await page.locator("#link-text").inputValue()).searchParams;
  await page.locator("#map-layers").click();
  const at = (key: string) => Number(params.get(key));
  const axes = projection(at("turn"), at("elevation"));
  const screen = ({ x, z }: Point) => {
    const [u, v] = axes.project(x, z, support(x, z));
    return [
      width / 2 + (u - at("u")) * at("zoom"),
      height / 2 + (v - at("v")) * at("zoom"),
    ] as const;
  };
  const gap = (cx: number, cy: number, { left, right, top, bottom }: (typeof controls)[number]) =>
    Math.hypot(Math.max(left - cx, 0, cx - right), Math.max(top - cy, 0, cy - bottom));
  for (const [i, road] of ring.entries()) {
    const [cx, cy] = screen(road[0]!);
    // Include the outer pavement and a small separation from the button.
    const radius = (islands[i]! + 12.73) * px * at("zoom");
    const id = width + "×" + height + " junction " + (i + 1);
    expect(Math.min(cx, width - cx, cy, height - cy), id).toBeGreaterThan(radius + 4);
    if (height > width) {
      expect(Math.min(cx, width - cx), id).toBeGreaterThan(10);
      expect(Math.min(cy, height - cy), id).toBeGreaterThan(75);
    }
    for (const control of controls)
      expect(gap(cx, cy, control), id + " behind " + control.name).toBeGreaterThan(radius + 4);
  }
  // The outer walk can bulge past the junctions on a curve. Follow the
  // actual verge along all four streets, excluding the outbound feeders.
  const fixed = controls.filter((el) => !el.name.startsWith("pin"));
  for (const arm of arms.slice(0, 4)) {
    let clear = Infinity;
    for (const p of arm.path) {
      const [x, y] = screen(local(p, 0, arm.verge(p.at, 1).walk + 2.56));
      clear = Math.min(clear, x, y, width - x, height - y);
      for (const el of fixed) clear = Math.min(clear, gap(x, y, el));
    }
    expect(clear, width + "×" + height + " footway " + arm.start).toBeGreaterThan(4);
  }
}

async function checkPhoto(page: Page, touch: boolean, mode: string) {
  const raw = await page
    .locator("#world")
    .screenshot({ style: "#ui{visibility:hidden!important}" });
  const dimensions = await page
    .locator("#world")
    .evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.height]);
  const downloading = page.waitForEvent("download");
  const save = page.locator("#save-view");
  if (touch) await save.tap();
  else await save.click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe(
    "XMUM-" + (mode === "whitebox" ? "建筑白模" : "彩色沙盘") + ".jpg",
  );
  const image = await readFile(await download.path());
  const meta = await sharp(image).metadata();
  expect(meta.format).toBe("jpeg");
  expect([meta.width, meta.height]).toEqual(dimensions);
  // JPEG and the browser resample the canvas differently. Compare average
  // colours across a grid of the entire clean frame, including all corners.
  const pixels = (data: Buffer) =>
    sharp(data).removeAlpha().resize(48, 36, { fit: "fill" }).raw().toBuffer();
  const [expected, result] = await Promise.all([pixels(raw), pixels(image)]);
  const mae = result.reduce((sum, x, i) => sum + Math.abs(x - expected[i]!), 0) / result.length;
  expect(mae).toBeLessThan(5);
  await download.delete();
}
for (const touch of [false, true])
  test.describe("sky-view four corners " + (touch ? "touch" : "desktop"), () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: touch ? 2 : 1,
      viewport: touch ? { width: 390, height: 844 } : { width: 1360, height: 800 },
    });
    test("switch models, rotate, pan, zoom, open help, share and download the real map", async ({
      page,
      context,
    }) => {
      const faults: string[] = [];
      page.on("pageerror", (e) => faults.push(e.message));
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (url: string) => {
              document.documentElement.dataset.link = url;
            },
          },
        }),
      );
      const session = await context.newCDPSession(page);
      const click = async (selector: string) => {
        const item = page.locator(selector);
        if (touch) await item.tap();
        else await item.click();
      };
      const drag = async () => {
        const { width, height } = page.viewportSize()!;
        const x = Math.round(width * 0.53),
          y = Math.round(height * 0.48);
        if (!touch) {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + 60, y + 20, { steps: 5 });
          await page.mouse.up();
          return;
        }
        for (let i = 0; i <= 5; i++) {
          await session.send("Input.dispatchTouchEvent", {
            type: i ? "touchMove" : "touchStart",
            touchPoints: [{ id: 1, x: x + 12 * i, y: y + 4 * i }],
          });
        }
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      await page.goto("/sky-view?prefetch=0");
      await ready(page, "whitebox");
      for (const mode of ["whitebox", "sandbox"]) {
        if (mode === "sandbox") {
          const before = await pose(page);
          await click("#color-model");
          await ready(page, mode);
          expect(await pose(page)).toEqual(before);
        }
        await layout(page);
        await click("#map-help");
        await expect(page.locator("#dialog-title")).toHaveText("鸟瞰操作指南");
        await click("#collection [data-action=close]");
        await ready(page, mode);
        await checkPhoto(page, touch, mode);
        await click("#orbit-drag");
        await expect(page.locator("#orbit-drag")).toHaveAttribute("aria-pressed", "true");
        const start = await pose(page);
        await drag();
        await expect.poll(async () => (await pose(page)).turn).toBeCloseTo(start.turn + 0.48, 3);
        await click("#pan-drag");
        const turned = await pose(page);
        await drag();
        await expect.poll(async () => (await pose(page)).marker).not.toBe(turned.marker);
        expect((await pose(page)).turn).toBe(turned.turn);
        await click("[data-action=zoomIn]");
        await expect.poll(async () => (await pose(page)).zoom).toBeGreaterThan(turned.zoom);
        const panned = await pose(page);
        await click("#share-view");
        const address = new URL((await page.locator("html").getAttribute("data-link"))!);
        expect(address.pathname).toBe("/sky-view");
        expect(address.searchParams.get("mode")).toBe(mode);
        expect(Number(address.searchParams.get("turn"))).toBeCloseTo(panned.turn, 3);
        await page.goto(address.href);
        await ready(page, mode);
        expect(await pose(page)).toEqual(panned);
        await click("[data-action=center]");
        await expect.poll(async () => await pose(page)).toEqual(start);
        expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBeNull();
      }
      expect(faults).toEqual([]);
    });

    test("controls stay clear of each other and the overview fits on rotation", async ({
      page,
      context,
    }) => {
      const sizes: [number, number, number?, number?, number?][] = touch
        ? [
            [390, 844, 0, 34, 47],
            [844, 390, 44, 21],
            [320, 568],
            [568, 320],
            [320, 480],
            [568, 240],
            [640, 245, 45, 9],
            [393, 620],
            [800, 525],
            [820, 1180],
            [874, 382, 62, 20],
            [428, 926, 0, 34, 59],
          ]
        : [
            [1280, 390],
            [1366, 768],
            [1440, 700],
            [1024, 600],
            [741, 500],
            [620, 472],
            [680, 365],
          ];
      const session = await context.newCDPSession(page);
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "clipboard", { value: undefined }),
      );
      await page.goto("/sky-view?prefetch=0");
      await ready(page, "whitebox");
      for (const [width, height, side = 0, bottom = 0, top = 0] of sizes) {
        await session.send("Emulation.setSafeAreaInsetsOverride", {
          insets: { left: side, right: side, bottom, top },
        });
        await page.setViewportSize({ width, height });
        await layout(page);
        await visiblePerimeter(page);
      }
      await page.locator("#color-model").click();
      await ready(page, "sandbox");
      await visiblePerimeter(page);
      // Resizing preserves a manual camera until the player requests
      // the whole campus again. The overview then follows rotation.
      const original = await pose(page);
      await page.locator("[data-action=zoomIn]").click();
      await expect.poll(async () => (await pose(page)).zoom).toBeGreaterThan(original.zoom);
      const manual = await pose(page);
      await page.setViewportSize({ width: 812, height: 375 });
      await layout(page);
      expect((await pose(page)).zoom).toBe(manual.zoom);
      await page.locator("[data-action=center]").click();
      await layout(page);
      await visiblePerimeter(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await layout(page);
      await visiblePerimeter(page);
    });
  });
