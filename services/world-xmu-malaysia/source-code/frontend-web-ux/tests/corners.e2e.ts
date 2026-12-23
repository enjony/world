import { test, expect, type Page } from "@playwright/test";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { findPlace } from "../src/places";
import { saveKey } from "../src/progress";

const failures = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, baseURL }) => {
  const errors: string[] = [];
  failures.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (r.method() !== "GET" || (u.origin !== baseURL && !["data:", "blob:"].includes(u.protocol)))
      errors.push(r.method() + " " + u.pathname);
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.documentElement.dataset.text = value;
        },
      },
    });
    // Observe the native Web Audio graph, including action cues, without
    // substituting a fake AudioContext or touching the system clipboard.
    let count = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.documentElement.dataset.tones = String(++count);
      return start.call(this, when);
    };
  });
});
test.afterEach(async ({ page }) => expect(failures.get(page)).toEqual([]));

async function start(page: Page, path = "/?prefetch=0") {
  await page.goto(path);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
}
const value = (page: Page, key: string) =>
  page.evaluate((k) => Number(document.body.dataset[k]), key);
const pose = (page: Page) =>
  page.evaluate(() => {
    const { x, y, z, yaw, pitch, dusk, ride } = document.body.dataset;
    return { x, y, z, yaw, pitch, dusk, ride };
  });
const radar = (page: Page) =>
  page.locator("#radar").evaluate((el: HTMLCanvasElement) => el.toDataURL());
const tool = (page: Page, key: string) => page.locator(".session-tools [data-action=" + key + "]");
async function capture(page: Page, name: string) {
  if (!process.env.XMUM_CAPTURES) return;
  await mkdir(process.env.XMUM_CAPTURES, { recursive: true });
  await page.screenshot({ path: join(process.env.XMUM_CAPTURES, name + ".png") });
}
async function corners(page: Page, touch: boolean) {
  const viewport = page.viewportSize()!;
  for (const [id, right, bottom] of [
    ["#mapButton", false, false],
    [".album-button", false, false],
    [".time-toggle", false, false],
    [".session-tools [data-action=feedback]", true, false],
    [".session-tools [data-action=audio]", true, false],
    [".session-tools [data-action=recenter]", true, false],
    [".session-tools [data-action=pause]", true, false],
    [touch ? "#joy" : "#keyboard", false, true],
    ["#touch [data-action=bike]", true, true],
    ["#touch [data-action=fly]", true, true],
    ["#touch .shutter", true, true],
    ...(touch ? [["#sprint", true, true] as const] : []),
  ] as const) {
    const selector = page.locator(id);
    await expect(selector).toBeInViewport({ ratio: 0.99 });
    const r = (await selector.boundingBox())!;
    expect(r.x + r.width / 2 > viewport.width / 2, id + " horizontal side").toBe(right);
    expect(r.y + r.height / 2 > viewport.height / 2, id + " vertical side").toBe(bottom);
    if (id === "#keyboard") continue;
    expect(
      await selector.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
      id + " centre uncovered",
    ).toBe(true);
  }
}

test("four corners: a real compass changes with orientation and recenter keeps the same footing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1390, height: 788 });
  await start(page, "/?place=statue&prefetch=0");
  await corners(page, false);
  await capture(page, "corners-desktop");
  const before = await pose(page),
    first = await radar(page);
  expect(first.length).toBeGreaterThan(3000);
  await page.mouse.move(700, 345);
  await page.mouse.down();
  await page.mouse.move(1010, 515, { steps: 7 });
  await page.mouse.up();
  await expect.poll(() => value(page, "yaw")).not.toBeCloseTo(Number(before.yaw), 1);
  await expect.poll(() => radar(page)).not.toBe(first);
  await tool(page, "recenter").click();
  await expect.poll(() => pose(page)).toEqual(before);
  await expect.poll(() => radar(page)).toBe(first);
  await expect(page.getByRole("button", { name: "拍摄陈嘉庚像" })).toBeVisible();
  await page.locator("#mapButton").click();
  await expect(page.locator("#world")).toHaveAttribute("data-model", "sandbox");
  await page.getByRole("searchbox").fill("A3");
  await page.locator("#results [data-guide=A3]").click();
  await page.locator("#route-start").click();
  await expect(page.locator("body")).toHaveAttribute("data-guiding", "A3");
  await expect.poll(() => radar(page)).not.toBe(first);
  await capture(page, "corners-route");
});

test("four corners: pause freezes play and the menu can resume, set the time, open help, map and album", async ({
  page,
}) => {
  await start(page);
  const pause = tool(page, "pause"),
    body = page.locator("body");
  await page.keyboard.down("w");
  await expect.poll(() => value(page, "z")).toBeLessThan(114);
  await pause.click();
  await expect(body).toHaveAttribute("data-panel", "pause");
  await page.keyboard.up("w");
  const stopped = await pose(page);
  await page.keyboard.down("d");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.up("d");
  expect(await pose(page)).toEqual(stopped);
  await capture(page, "corners-pause");
  await page.locator("#collection [data-action=resume]").click();
  await expect(body).toHaveAttribute("data-panel", "walk");
  expect(await pose(page)).toEqual(stopped);
  await pause.click();
  await page.locator("#collection [data-action=time]").click();
  await expect(body).toHaveAttribute("data-dusk", "1.00");
  await pause.click();
  await page.locator("#collection [data-action=help]").click();
  await expect(body).toHaveAttribute("data-panel", "help");
  await page.keyboard.press("Escape");
  await pause.click();
  await page.locator("#collection [data-action=album]").click();
  await expect(body).toHaveAttribute("data-panel", "album");
  await page.keyboard.press("Escape");
  await pause.click();
  await page.locator("#collection [data-action=map]").click();
  await expect(page.locator("#world")).toHaveAttribute("data-model", "sandbox");
  await page.locator(".resume").click();
  await expect(body).toHaveAttribute("data-panel", "walk");
});

test("four corners: feedback stays local and never sends a draft, starts a ride or replaces a save", async ({
  page,
}) => {
  await start(page);
  await tool(page, "feedback").click();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "feedback");
  const note = page.locator("#feedback-note"),
    copy = page.locator("#copy-feedback");
  await expect(copy).toBeDisabled();
  await note.pressSequentially("WASD EFCM / test");
  await expect(copy).toBeEnabled();
  await copy.click();
  await expect(page.locator("#feedback-message")).toContainText("已复制");
  expect(await page.locator("html").getAttribute("data-text")).toMatch(
    /校门广场.*步行.*校园坐标.*\nWASD EFCM \/ test/,
  );
  await capture(page, "corners-feedback");
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "walk");
  expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toBeNull();
  await tool(page, "feedback").click();
  await expect(note).toHaveValue("");
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error("blocked");
    };
  });
  await note.fill("拍照");
  await copy.click();
  await expect(page.locator("#feedback-copy")).toHaveValue(/校门广场.*\n拍照/);
});

test("four corners: audio starts muted, produces a real shutter cue only after opt-in and stops on mute", async ({
  page,
}) => {
  await start(page);
  const sound = tool(page, "audio");
  const count = () => page.evaluate(() => Number(document.documentElement.dataset.tones ?? 0));
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await page.locator(".shutter").click();
  expect(await count()).toBe(0);
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect.poll(count).toBeGreaterThanOrEqual(2);
  const before = await count();
  await page.locator(".shutter").click();
  await expect.poll(count).toBeGreaterThan(before);
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  const after = await count();
  await page.locator(".shutter").click();
  expect(await count()).toBe(after);
});

test.describe("four corners on touch", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  test("corner buttons stay reachable on narrow devices, in landscape and after returning from whitebox", async ({
    page,
  }) => {
    await page.goto("/sky-view?mode=whitebox&prefetch=0");
    await expect(page.locator("#world")).toHaveAttribute("data-model", "whitebox", {
      timeout: 32000,
    });
    await page.locator(".resume").tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [320, 568],
      [568, 320],
      [375, 667],
    ] as const) {
      await page.setViewportSize({ width, height });
      await corners(page, true);
      await capture(page, "corners-" + width);
      await tool(page, "pause").tap();
      await page.locator("#collection .continue").tap();
    }
    await page.locator("#mapButton").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-model", "whitebox");
    await page.locator("#color-model").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-model", "sandbox");
    await page.getByRole("searchbox").fill("B");
    await page.locator("#results [data-place=B]").tap();
    await expect(page.locator("#location")).toHaveText(findPlace("B")!.name);
    await corners(page, true);
  });
  test("short phone viewports keep the route, objective and thumb controls separate", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 450 });
    await page.goto("/sky-view?site=A3&prefetch=0");
    await expect(page.locator("#inspection")).toBeVisible({ timeout: 32000 });
    const separate = async (a: string, b: string) => {
      const p = (await page.locator(a).boundingBox())!,
        q = (await page.locator(b).boundingBox())!;
      expect(
        p.x + p.width <= q.x ||
          q.x + q.width <= p.x ||
          p.y + p.height <= q.y ||
          q.y + q.height <= p.y,
        a + " and " + b,
      ).toBe(true);
    };
    await separate("#site-meta", "#unselect");
    await page.locator("#route-site").tap();
    await expect(page.locator("#route-start")).toBeVisible();
    await separate("#route-length", "#route-start");
    await expect(
      page.locator("#route-destination").evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).resolves.toBe(true);
    await page.locator("#route-start").tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
    await page.locator("#touch [data-action=fly]").tap();
    await expect(page.locator("#altitude")).toBeVisible();
    for (const [width, height] of [
      [320, 450],
      [375, 422],
      [430, 384],
      [480, 320],
      [568, 270],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.locator("#touch [data-action=bike]").tap();
      await expect(page.locator("#notice")).toContainText("先降落");
      await expect(
        page.locator("#mission").evaluate((e) => e.scrollWidth <= e.clientWidth),
      ).resolves.toBe(true);
      await separate(".time-toggle", ".session-tools");
      for (const box of ["#notice", "#mission"])
        for (const control of ["#joy", ".travel-actions", "#altitude"])
          await separate(box, control);
    }
    await page.setViewportSize({ width: 390, height: 422 });
    const session = await context.newCDPSession(page);
    await session.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 59, bottom: 34 } });
    await expect
      .poll(async () => (await page.locator("#mapButton").boundingBox())!.y)
      .toBeGreaterThanOrEqual(59);
    const pill = (await page.locator("#mission").boundingBox())!;
    expect(pill.y + pill.height).toBeLessThanOrEqual(422 - 34);
  });
  test("two thumbs: hold sprint to accelerate at mid-stick, release and lose contact without latching", async ({
    page,
    context,
  }) => {
    await start(page);
    const joy = (await page.locator("#joy").boundingBox())!,
      sprint = page.locator("#sprint"),
      b = (await sprint.boundingBox())!;
    const stick = { id: 1, x: joy.x + joy.width * 0.5, y: joy.y + joy.height * 0.3 };
    const right = { id: 2, x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 };
    const input = await context.newCDPSession(page);
    await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [stick] });
    const speed = async () => {
      const t = Date.now(),
        z = await value(page, "z");
      await page.waitForTimeout(900);
      return (z - (await value(page, "z"))) / ((Date.now() - t) * 0.001);
    };
    await expect.poll(() => value(page, "z")).toBeLessThan(114);
    const cruise = await speed();
    expect(cruise).toBeGreaterThan(1.5);
    await input.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [stick, right],
    });
    await expect(sprint).toHaveAttribute("aria-pressed", "true");
    const quick = await speed();
    expect(quick).toBeGreaterThan(cruise * 1.28);
    await input.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await expect(sprint).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#joy span")).toHaveCSS("transform", "none");
    await sprint.tap();
    await expect(sprint).toHaveAttribute("aria-pressed", "false");
    await tool(page, "pause").tap();
    await page.locator(".continue").tap();
    const rest = await pose(page);
    await page.waitForTimeout(240);
    expect(await pose(page)).toEqual(rest);
  });
});
