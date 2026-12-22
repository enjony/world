import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const viewer = (page: Page) => page.locator("#viewer");
const camera = (page: Page) => viewer(page).getAttribute("data-view");
async function ready(page: Page, model: "whitebox" | "sandbox") {
  await expect(viewer(page)).toHaveAttribute("data-model", model, { timeout: 45000 });
  await expect(page.locator(model === "whitebox" ? "#white" : "#color")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(viewer(page)).toHaveAttribute("data-stage", "ready", { timeout: 60000 });
  await expect(page.locator("#status")).toBeHidden();
}
async function move(page: Page) {
  const box = (await viewer(page).boundingBox())!;
  const x = Math.round(box.x + box.width * 0.51),
    y = Math.round(box.y + box.height * 0.53);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 91, y + 26, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(320);
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "doNotTrack", { get: () => "1" }),
  );
});

test("default and explicit whitebox render identically, only sandbox opts into color", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    if (req.method() !== "GET" || new URL(req.url()).pathname === "/api/save")
      errors.push(req.method() + " " + req.url());
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  let white: Buffer | undefined;
  for (const query of ["", "?mode=whitebox", "?mode=sandbox"]) {
    await page.goto("/sky-view" + query);
    const color = query.endsWith("sandbox");
    await ready(page, color ? "sandbox" : "whitebox");
    expect(new URL(page.url()).search).toBe(query);
    const pixels = await page.screenshot({ clip: { x: 380, y: 270, width: 540, height: 310 } });
    if (!white) white = pixels;
    else expect(white.equals(pixels)).toBe(!color);
    if (color) await expect(viewer(page)).toHaveAttribute("data-tree-instances", /^[1-9]/);
  }
  expect(errors).toEqual([]);
});

test("gate and topic bookmarks keep their original modes, new links keep their selected view", async ({
  page,
}) => {
  for (const query of ["gate=danan", "topic=watersports"]) {
    await page.goto("/campus?" + query);
    await expect(viewer(page)).toHaveAttribute("data-model", "sandbox");
    const name = await page.locator("#name").textContent();
    expect(name).toBeTruthy();
    await page.goto("/sky-view?" + query);
    await expect(viewer(page)).toHaveAttribute("data-model", "whitebox");
    await expect(page.locator("#name")).toHaveText(name!);
    await page.locator("#plus").click();
    const view = await camera(page);
    await page.locator("#color").click();
    await expect(page.locator("#name")).toHaveText(name!);
    expect(await camera(page)).toBe(view);
    await page.locator("#white").click();
    await expect(page.locator("#name")).toHaveText(name!);
    expect(await camera(page)).toBe(view);
    expect(new URL(page.url()).searchParams.get("mode")).toBe("whitebox");
    await page.reload();
    await expect(page.locator("#name")).toHaveText(name!);
    await expect(viewer(page)).toHaveAttribute("data-view", view!);
  }
});

for (const model of ["whitebox", "sandbox"] as const) {
  test(
    model + " supports orbit, pan, directions, refocus, guides and clean photographs",
    async ({ page }) => {
      await page.goto("/sky-view?mode=" + model);
      await ready(page, model);
      const north = page.locator("#north svg");
      const overview = await camera(page);
      await page.locator("#lake").click();
      expect(await camera(page)).not.toBe(overview);
      const bearing = await north.getAttribute("style");
      await page.locator("#pan").click();
      await expect(page.locator("#pan")).toHaveAttribute("aria-pressed", "true");
      const before = await camera(page);
      await move(page);
      expect(await camera(page)).not.toBe(before);
      expect(await north.getAttribute("style")).toBe(bearing);
      await page.locator("#rotate").click();
      await move(page);
      expect(await north.getAttribute("style")).not.toBe(bearing);
      await expect(page.locator("#detail")).toBeHidden();
      await page.keyboard.press("n");
      await expect(north).toHaveAttribute("style", /rotate\(0rad\)/);
      for (const key of ["w", "ArrowRight", "+", "-"]) {
        const prior = await camera(page);
        await page.keyboard.press(key);
        await expect.poll(() => camera(page)).not.toBe(prior);
      }
      await page.locator("#recenter").click();
      expect(await camera(page)).toBe(overview);
      await page.locator("#help").click();
      await expect(page.locator("#guide")).toBeVisible();
      await page.keyboard.press("d");
      await page.keyboard.press("Escape");
      await expect(page.locator("#guide")).toBeHidden();
      expect(await camera(page)).toBe(overview);
      await page.keyboard.press("/");
      await page.locator("#search").fill("wasd");
      await page.keyboard.press("ArrowRight");
      expect(await camera(page)).toBe(overview);
      await page.keyboard.press("Escape");
      await page.locator("#capture").click();
      const img = page.locator("#snapshot");
      await expect(img).toBeVisible();
      await expect
        .poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth))
        .toBe(await viewer(page).evaluate((e: HTMLCanvasElement) => e.width));
      const pending = page.waitForEvent("download");
      await page.locator("#download").click();
      const download = await pending;
      const file = await readFile(await download.path());
      expect(file.subarray(1, 4).toString()).toBe("PNG");
      expect(file.length).toBeGreaterThan(30000);
      await page.keyboard.press("Escape");
      await expect(page.locator("#postcard")).toBeHidden();
      expect(await camera(page)).toBe(overview);
    },
  );
}

test("copy reopens the selected camera, layers and model without unrelated parameters", async ({
  page,
  context,
}) => {
  await page.goto("/sky-view?mode=sandbox&private=omit#fragment");
  await ready(page, "sandbox");
  await context.grantPermissions(["clipboard-write", "clipboard-read"], {
    origin: new URL(page.url()).origin,
  });
  await page.locator("#browse").click();
  await page.locator("#search").fill("颂恩楼");
  await page.locator("#search").press("Enter");
  await page.locator("#next").click();
  await page.locator("#trees").click();
  await page.locator("#labels").click();
  await page.locator("#perimeter").click();
  await page.locator("#cutaway").click();
  await move(page);
  const view = await camera(page);
  await page.locator("#share").click();
  await expect(page.locator("#notice")).toContainText("已复制");
  const url = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  expect(url.origin).toBe(new URL(page.url()).origin);
  expect(url.pathname).toBe("/sky-view");
  expect(url.hash).toBe("");
  expect(url.searchParams.has("private")).toBe(false);
  expect(url.searchParams.get("angle")).toBe("2");
  expect(url.searchParams.get("place")).toBe("颂恩楼");
  expect(url.searchParams.get("view")).toBe(view);
  await page.goto(url.href);
  await ready(page, "sandbox");
  await expect(page.locator("#name")).toHaveText("颂恩楼");
  await expect(page.locator("#angle")).toContainText("机位 2");
  await expect(viewer(page)).toHaveAttribute("data-view", view!);
  for (const layer of ["#trees", "#labels", "#perimeter"])
    await expect(page.locator(layer)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#cutaway")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#white").click();
  await ready(page, "whitebox");
  expect(await camera(page)).toBe(view);
  await expect(page.locator("#name")).toHaveText("颂恩楼");
  await page.locator("#recenter").click();
  expect(await camera(page)).not.toBe(view);
});

test("a blocked clipboard offers a selected link and repeated zoom stops at the limit", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto("/sky-view?private=omit");
  await ready(page, "whitebox");
  const initial = await camera(page);
  for (let n = 0; n < 26; n++) await page.keyboard.down("=");
  await page.keyboard.up("=");
  const zoomed = await camera(page);
  expect(zoomed).not.toBe(initial);
  await page.keyboard.press("=");
  expect(await camera(page)).toBe(zoomed);
  await page.locator("#share").click();
  const input = page.locator("#copyLink input");
  await expect(input).toBeVisible();
  const link = new URL(await input.inputValue());
  expect(link.searchParams.has("private")).toBe(false);
  expect(link.searchParams.get("view")).toBe(zoomed);
  expect(link.searchParams.get("mode")).toBe("whitebox");
  expect(
    await input.evaluate(
      (field: HTMLInputElement) =>
        field.selectionStart === 0 && field.selectionEnd === field.value.length,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();
  await page.keyboard.press("c");
  expect(await camera(page)).toBe(initial);
});

test.describe("touch sky controls", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("one finger pans or rotates, two fingers zoom without picking, landscape controls stay reachable", async ({
    page,
    context,
  }) => {
    await page.goto("/sky-view");
    await ready(page, "whitebox");
    const cdp = await context.newCDPSession(page);
    const gesture = async (pinch = false) => {
      const points = (i: number) =>
        pinch
          ? [
              { x: 150 - i * 5, y: 412, id: 1 },
              { x: 240 + i * 5, y: 412, id: 2 },
            ]
          : [{ x: 149 + i * 8, y: 410, id: 1 }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(0) });
      for (let i = 1; i <= 9; i++)
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(i) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.waitForTimeout(330);
    };
    const pose = async () => (await camera(page))!.split(",").map(Number);
    for (const model of ["whitebox", "sandbox"] as const) {
      if (model === "sandbox") await page.locator("#color").tap();
      await ready(page, model);
      await page.locator("#pan").tap();
      const before = await pose();
      await gesture();
      const panned = await pose();
      expect(panned.slice(0, 3)).not.toEqual(before.slice(0, 3));
      expect(panned.slice(3)).toEqual(before.slice(3));
      await page.locator("#rotate").tap();
      await gesture();
      const turned = await pose();
      expect(turned[3]).not.toBe(before[3]);
      await gesture(true);
      expect((await pose())[5]! / turned[5]!).toBeCloseTo(0.5, 1);
      await expect(page.locator("#detail")).toBeHidden();
      await page.locator("#recenter").tap();
    }
    // A label shares the camera's drag surface but still responds to a tap.
    const marker = page.locator("#markers").getByText("情人谷", { exact: true });
    await marker.tap();
    await expect(page.locator("#name")).toHaveText("情人谷（思源谷）");
    await expect(page.locator("#photo")).toHaveAttribute("href", /place=/);
    await page.locator("#close").tap();
    await page.locator("#recenter").tap();
    await marker.press("Enter");
    await expect(page.locator("#name")).toHaveText("情人谷（思源谷）");
    await page.locator("#close").tap();
    await page.locator("#gateBrowse").tap();
    await page.locator("#gateSearch").fill("大南门");
    await page.locator("#gateList button:visible").first().tap();
    await expect(page.locator("#name")).toHaveText("大南校门");
    await page.setViewportSize({ width: 740, height: 298 });
    await page.locator("#next").tap();
    await expect(page.locator("#name")).toHaveText("群贤校门");
    await page.locator("#previous").tap();
    await page.locator("#expand").tap();
    await expect(page.locator("#gateInfo")).toBeVisible();
    await page.locator("#expand").tap();
    await page.locator("#plus").tap();
    await page.locator("#recenter").tap();
    await page.locator("#help").tap();
    await page.getByRole("button", { name: "关闭操作指南" }).tap();
    await expect(page.locator("#name")).toHaveText("大南校门");
    await expect(page.locator("#photo")).toHaveAttribute("href", /gate=danan/);
  });
});
