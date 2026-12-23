import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { saveKey } from "../src/progress";
import { findPlace } from "../src/places";
import { project, tilt } from "../src/survey";

type Mode = "whitebox" | "sandbox";
async function shown(page: Page, mode: Mode) {
  const body = page.locator("body");
  await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await expect(body).toHaveAttribute("data-panel", "map");
  await expect(body).toHaveAttribute("data-map-ready", "yes");
  await expect(page.locator("#world")).toHaveAttribute("data-model", mode);
  await expect(page.locator(mode === "whitebox" ? "#white-model" : "#color-model")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(mode === "sandbox" ? "#white-model" : "#color-model")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
}
async function open(page: Page, path: string, mode: Mode = "whitebox") {
  await page.goto(path);
  await shown(page, mode);
  expect(new URL(page.url()).pathname).toBe("/sky-view");
}
const pose = (page: Page) =>
  page.evaluate(() => {
    const { turn, elevation, zoom, x, z } = document.body.dataset;
    return {
      turn,
      elevation,
      zoom,
      x,
      z,
      here: document.querySelector<HTMLElement>("#here")!.style.transform,
    };
  });
const files = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((r) => new URL(r.name).pathname)
      .filter((n) => n.startsWith("/assets/"))
      .map((n) => n.split("/").at(-1)!),
  );
const saves = (page: Page) => page.evaluate((key) => localStorage.getItem(key), saveKey);
// The first model attribute is written immediately after rendering. Read the
// drawing buffer in that microtask, before WebGL clears it on presentation.
// This keeps the real antialiasing and does not require preserveDrawingBuffer.
type FrameWindow = Window & { initialMapFrame?: string };
function recordFirstFrame() {
  const observer = new MutationObserver((changes) => {
    for (const { target } of changes) {
      if (!(target instanceof HTMLCanvasElement) || target.id !== "world") continue;
      (window as FrameWindow).initialMapFrame = target.toDataURL();
      observer.disconnect();
      break;
    }
  });
  observer.observe(document, { attributes: true, subtree: true, attributeFilter: ["data-model"] });
}
const rgb = (image: Buffer) => sharp(image).removeAlpha().raw().toBuffer();
async function overview(page: Page) {
  const ui = await page
    .locator("#atlas :is(button,input,#here,#distance-label):visible")
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [
          node.id,
          node.textContent,
          node.getAttribute("aria-label"),
          node.getAttribute("aria-pressed"),
          x,
          y,
          width,
          height,
        ];
      }),
    );
  const camera = await pose(page);
  const data = await page.evaluate(() => (window as FrameWindow).initialMapFrame);
  expect(data).toMatch(/^data:image\/png;base64,/);
  const image = Buffer.from(data!.split(",")[1]!, "base64");
  const pixels = await rgb(image);
  // The compositor may still have the previous UI layer when the model is
  // ready. Require the displayed canvas to match every pixel of the frame.
  let displayed: Buffer | undefined;
  try {
    await expect
      .poll(
        async () => {
          displayed = await page
            .locator("#world")
            .screenshot({ style: "#ui {visibility:hidden!important}" });
          return (await rgb(displayed)).equals(pixels);
        },
        { message: "presented map matches the WebGL frame" },
      )
      .toBe(true);
  } catch (error) {
    await test.info().attach("webgl", { body: image, contentType: "image/png" });
    if (displayed)
      await test.info().attach("displayed", { body: displayed, contentType: "image/png" });
    throw error;
  }
  return { ui, camera, image };
}
async function sameOverview(page: Page, reference: Awaited<ReturnType<typeof overview>>) {
  const next = await overview(page);
  expect(next.ui).toEqual(reference.ui);
  expect(next.camera).toEqual(reference.camera);
  if (!next.image.equals(reference.image)) {
    await test.info().attach("default", { body: reference.image, contentType: "image/png" });
    await test.info().attach("whitebox", { body: next.image, contentType: "image/png" });
  }
  expect(next.image.equals(reference.image), "identical whitebox canvas").toBe(true);
}
async function shot(page: Page, name: string) {
  if (!process.env.XMUM_CAPTURES) return;
  await mkdir(process.env.XMUM_CAPTURES, { recursive: true });
  await page.screenshot({ path: join(process.env.XMUM_CAPTURES, name + ".png") });
}
const faults = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  faults.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    const u = new URL(req.url());
    if (
      (u.origin !== baseURL && !["blob:", "data:"].includes(u.protocol)) ||
      u.pathname.startsWith("/api/save")
    )
      errors.push(req.url());
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => {
          document.documentElement.dataset.copied = text;
          return Promise.resolve();
        },
      },
    }),
  );
});
test.afterEach(async ({ page }) => expect(faults.get(page)).toEqual([]));

test("sky-view default and explicit whitebox draw identical frames and leave the color resources cold", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1360, height: 800 });
  await page.addInitScript(recordFirstFrame);
  await open(page, "/sky-view");
  const first = await overview(page),
    initial = await files(page);
  expect(
    initial.filter((f) =>
      /^(map-finishes-|cladding-|parcels-|tarmac-|granite-|ceramic-|ambient-|bicycle-|turf-|reflections-|walk-controls-)/.test(
        f,
      ),
    ),
  ).toEqual([]);
  await shot(page, "sky-default");
  await open(page, "/sky-view?mode=whitebox");
  await sameOverview(page, first);
  expect((await files(page)).sort()).toEqual(initial.sort());
  await open(page, "/sky-view?mode=sandbox", "sandbox");
  expect((await overview(page)).image.equals(first.image)).toBe(false);
  await shot(page, "sky-color");
  await page.reload();
  await shown(page, "sandbox");
  expect(await saves(page)).toBeNull();
  await page.locator("#white-model").click();
  await shown(page, "whitebox");
  expect(new URL(page.url()).search).toBe("?mode=whitebox");
  await page.reload();
  await shown(page, "whitebox");
  await sameOverview(page, first);
  await open(page, "/sky-view?mode=unrecognised");
  await sameOverview(page, first);
});

test.describe("compact whitebox", () => {
  // DPR 1 keeps the presented image at the drawing buffer's resolution.
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  test("a cold explicit link, default route and reload draw identical frames", async ({ page }) => {
    await page.addInitScript(recordFirstFrame);
    await open(page, "/sky-view?mode=whitebox");
    const first = await overview(page);
    await open(page, "/sky-view");
    await sameOverview(page, first);
    await page.reload();
    await shown(page, "whitebox");
    await sameOverview(page, first);
  });
});

test("sky-view aliases redirect exactly, including legacy bookmarks and prefetch flag", async ({
  page,
  request,
}) => {
  for (const path of ["/sky-view/", "/campus", "/campus.html"]) {
    const q = "?mode=sandbox&site=A3&prefetch=0";
    const response = await request.get(path + q, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe("/sky-view" + q);
  }
  expect((await request.get("/sky-viewer")).status()).toBe(404);
  await open(page, "/campus?site=A3&prefetch=0");
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  // The cap in academic.ts is centred at 60.33 m and spans 2.66 m.
  await expect(page.locator("#site-meta")).toHaveText(/384697.*模型约 62 米/);
  expect(new URL(page.url()).search).toBe("?site=A3&prefetch=0");
});

test("sky-view returns the correct title and canonical URL before and after client navigation", async ({
  page,
  request,
}) => {
  const check = async (title: string, path: string) => {
    await expect(page).toHaveTitle("厦门大学马来西亚分校 · " + title);
    const href = await page.locator('link[rel="canonical"]').getAttribute("href");
    const address = new URL(href!);
    expect(address.pathname + address.search).toBe(path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", href!);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      await page.title(),
    );
  };
  for (const [path, title, canonical] of [
    ["/", "校园漫游", "/"],
    ["/sky-view", "建筑白模", "/sky-view"],
    ["/sky-view?mode=whitebox", "建筑白模", "/sky-view"],
    ["/sky-view?mode=sandbox&site=A3", "彩色沙盘", "/sky-view?mode=sandbox"],
  ] as const) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect(html).toContain("<title>厦门大学马来西亚分校 · " + title + "</title>");
    const target = new URL(html.match(/rel="canonical" href="([^"]+)"/)![1]!);
    expect(target.pathname + target.search).toBe(canonical);
  }
  await open(page, "/sky-view");
  await check("建筑白模", "/sky-view");
  await page.locator("#color-model").click();
  await shown(page, "sandbox");
  await check("彩色沙盘", "/sky-view?mode=sandbox");
  await page.locator(".resume").click();
  await check("校园漫游", "/");
  await page.locator("#mapButton").click();
  await check("彩色沙盘", "/sky-view?mode=sandbox");
});

test("sky-view inspection, keyboard, layers, mode switch and a copied camera restore without changing a player save", async ({
  page,
}) => {
  await page.goto("/?prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await page.keyboard.press("e");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "bike");
  await page.keyboard.press("m");
  await shown(page, "sandbox");
  const previous = await saves(page);
  expect(previous).not.toBeNull();
  await open(page, "/sky-view?prefetch=0");
  await page.getByRole("searchbox").fill("A3");
  const item = page.locator("#results [data-preview=A3]");
  await item.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#inspection")).toBeVisible();
  await expect(page.locator("#site-meta")).toContainText("模型约");
  await page.locator("[data-action=rotate]").click();
  await page.locator("[data-action=zoomOut]").click();
  await page.locator("#map-layers").click();
  await page.locator("#names-layer").click();
  await page.locator("#trees-layer").click();
  await expect(page.locator(".pin:visible")).toHaveCount(0);
  const view = await pose(page);
  await page.locator("#color-model").click();
  await shown(page, "sandbox");
  expect(await pose(page)).toEqual(view);
  expect(new URL(page.url()).searchParams.get("site")).toBe("A3");
  expect(new URL(page.url()).searchParams.get("prefetch")).toBe("0");
  await page.reload();
  await shown(page, "sandbox");
  expect(await pose(page)).toEqual(view);
  await shot(page, "sky-inspect");
  await page.locator("#map-layers").click();
  await page.locator("#view-link").click();
  const link = new URL((await page.locator("html").getAttribute("data-copied"))!);
  expect(link.pathname).toBe("/sky-view");
  expect(Object.fromEntries(link.searchParams)).toMatchObject({
    site: "A3",
    mode: "sandbox",
    labels: "0",
    trees: "0",
  });
  for (const key of ["place", "x", "z", "time", "prefetch"])
    expect(link.searchParams.has(key)).toBe(false);
  await open(page, link.href, "sandbox");
  expect(await pose(page)).toEqual(view);
  expect(await saves(page)).toBe(previous);
  await page.locator("#north").click();
  await expect
    .poll(async () => Number((await pose(page)).elevation))
    .toBeCloseTo(Math.PI / 2 - tilt, 3);
  await page.locator("#frame-site").click();
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  await page.locator("#route-site").click();
  await expect(page.locator("#route-start")).toBeVisible();
  await expect(page.locator("#route-destination")).toHaveText("百姓大楼");
  await expect(page.locator("#inspection")).toBeHidden();
  expect(await saves(page)).toBe(previous);
  await page.locator("[data-action=direct]").click();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
  expect(new URL(page.url()).pathname).toBe("/");
  expect(await saves(page)).not.toBe(previous);
});

test("sky-view hits a real A3 roof, clears on the plaza, and can walk to the inspected location", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const site = findPlace("A3")!;
  const [u, v] = project(site.marker.x, site.marker.z, site.height);
  // The roof is centred at (790, 320), away from any label and tools.
  await open(page, "/sky-view?labels=0&zoom=1&u=" + (u - 150) + "&v=" + (v + 80) + "&prefetch=0");
  await page.mouse.click(790, 320);
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  await expect(page.locator("#inspection")).toBeVisible();
  await expect(page.locator("#site-meta")).toContainText("模型约");
  await shot(page, "sky-raycast");
  const [a, b] = project(0, 19);
  await page.mouse.click(790 + a - u, 320 + b - v);
  await expect(page.locator("#inspection")).toBeHidden();
  await page.mouse.click(790, 320);
  await page.locator("#visit-site").click();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
});

test("sky-view preserves a hand-adjusted overview after switching modes and reloading", async ({
  page,
}) => {
  await open(page, "/sky-view");
  await page.locator("#north").click();
  await page.locator("[data-action=zoomIn]").click();
  await page.mouse.move(734, 406);
  await page.mouse.down();
  await page.mouse.move(833, 436, { steps: 5 });
  await page.mouse.up();
  const initial = await pose(page);
  await page.locator("#color-model").click();
  await shown(page, "sandbox");
  await page.reload();
  await shown(page, "sandbox");
  expect(await pose(page)).toEqual(initial);
  expect(await saves(page)).toBeNull();
});

test("a cold sandbox link can open whitebox at the same landmark when pigment is unavailable", async ({
  page,
}) => {
  let blocked = true;
  const grass = /\/assets\/grass-compact-.*\.webp$/;
  await page.route(grass, (route) =>
    blocked ? route.fulfill({ status: 503, body: "temporary" }) : route.continue(),
  );
  const view = "/sky-view?mode=sandbox&site=A3&zoom=0.34&turn=0.25&prefetch=0";
  await page.goto(view);
  await expect(page.getByRole("button", { name: "重新载入" })).toBeVisible();
  await expect(page.locator("#loading")).not.toContainText("WebGL");
  await page.getByRole("link", { name: "先看建筑白模" }).click();
  await shown(page, "whitebox");
  expect(new URL(page.url()).search).toBe(
    view.slice(view.indexOf("?")).replace("sandbox", "whitebox"),
  );
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  expect((await files(page)).some((s) => s.startsWith("grass-"))).toBe(false);
  const at = await pose(page);
  blocked = false;
  await page.locator("#color-model").click();
  await shown(page, "sandbox");
  expect(await pose(page)).toEqual(at);
  expect(await saves(page)).toBeNull();
});

test("a cold whitebox link retries the same address after a required model fails", async ({
  page,
}) => {
  let requests = 0;
  await page.route(/\/assets\/planting-.*\.bin$/, (route) =>
    requests++ ? route.continue() : route.fulfill({ status: 503, body: "temporary" }),
  );
  await page.goto("/sky-view?mode=whitebox&site=D6&prefetch=0");
  const address = page.url();
  await expect(page.getByRole("link", { name: "先看建筑白模" })).toHaveCount(0);
  await page.getByRole("button", { name: "重新载入" }).click({ timeout: 11000 });
  await shown(page, "whitebox");
  expect(requests).toBe(2);
  expect(page.url()).toBe(address);
  await expect(page.locator("#site-title")).toContainText("芙蓉餐厅");
  expect(await saves(page)).toBeNull();
});

test("sky-view opens a close link with a missing landscape part and retries without reloading the page", async ({
  page,
}) => {
  let requested = 0;
  await page.route(/\/assets\/parcels-.*\.bin$/, async (route) => {
    if (!requested++) return route.fulfill({ status: 503, body: "unavailable" });
    return route.continue();
  });
  await page.goto("/sky-view?mode=sandbox&site=A3&zoom=1&prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await expect(page.locator("body")).toHaveAttribute("data-map-ready", "no");
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  const view = await pose(page);
  await page.locator("#retry-map").click();
  await shown(page, "sandbox");
  await expect(page.locator("#retry-map")).toBeHidden();
  expect(requested).toBe(5);
  expect(await pose(page)).toEqual(view);
  expect(await saves(page)).toBeNull();
});

test("sky-view handles a late color survey, quick switch back and an explicit retry", async ({
  page,
}) => {
  let resume!: () => void;
  const hold = new Promise<void>((resolve) => (resume = resolve));
  let seen = 0;
  await page.route(/\/assets\/parcels-.*\.bin$/, async (route) => {
    seen++;
    if (seen === 1) {
      await hold;
      await route.fulfill({ status: 503, body: "temporarily unavailable" });
    } else await route.continue();
  });
  await open(page, "/sky-view?site=A3&prefetch=0");
  await page.locator("#color-model").click();
  await expect.poll(() => seen).toBeGreaterThan(0);
  await expect(page.locator("#color-model")).toHaveAttribute("aria-busy", "true");
  await expect(page.locator("#white-model")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#white-model").click();
  await shown(page, "whitebox");
  await expect(page.locator(".map-display [aria-busy=true]")).toHaveCount(0);
  const error = page.waitForResponse((r) => r.status() === 503);
  resume();
  await error;
  await expect(page.locator("#notice")).toBeHidden();
  await page.locator("#color-model").click();
  await shown(page, "sandbox");
  await expect(page.locator("#site-title")).toContainText("百姓大楼");
  expect(seen).toBe(5);
});

for (const [width, height] of [
  [390, 844],
  [320, 568],
  [844, 390],
  [568, 320],
  [640, 245],
] as const)
  test.describe("sky-view touch " + width, () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width, height }, deviceScaleFactor: 2 });
    test("accessible landmarks and manual link fallback", async ({ page }) => {
      await open(page, "/sky-view?prefetch=0");
      await shot(page, "sky-phone-" + width);
      await page.getByRole("searchbox").fill("A3");
      await page.locator("#results [data-preview=A3]").tap();
      await expect(page.locator("#site-title")).toContainText("百姓大楼");
      await page.locator("#color-model").tap();
      await shown(page, "sandbox");
      await page.locator("#map-layers").tap();
      await page.evaluate(() => {
        navigator.clipboard.writeText = async () => {
          throw Error("Clipboard denied");
        };
      });
      await page.locator("#view-link").tap();
      await expect(page.locator("#link-text")).toHaveValue(/\/sky-view\?mode=sandbox.*site=A3/);
      await expect(page.locator("#link-text")).toBeInViewport({ ratio: 0.99 });
      await page.locator("#map-layers").tap();
      await shot(page, "sky-touch-inspect-" + width);
      for (const selector of [
        "#site-title",
        "#frame-site",
        "#route-site",
        "#visit-site",
        "#unselect",
        "#north",
        ".resume",
        "#map-layers",
      ]) {
        const item = page.locator(selector);
        await expect(item).toBeInViewport({ ratio: 0.99 });
        expect(
          await item.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
          selector,
        ).toBe(true);
      }
      await page.locator("#visit-site").tap();
      await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
      await expect(page.locator("body")).toHaveAttribute("data-place", "A3");
    });
  });
