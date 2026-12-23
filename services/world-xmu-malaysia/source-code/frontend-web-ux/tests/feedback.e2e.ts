import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { saveKey, photoKey } from "../src/progress";

const route = "/api/submit_issue";
const feedback = "[data-action=feedback]";
test.beforeEach(async ({ baseURL }) => {
  // These tests write solely to the local disposable API from playwright.config.
  expect(new URL(baseURL!).hostname).toBe("127.0.0.1");
});
async function openWalk(page: Page, url = "/?prefetch=0") {
  await page.goto(url);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 40000 });
}
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
// Chromium omits multipart bodies containing files from CDP. Record the
// outgoing fields before the native fetch, without replacing the local API.
async function uploads(page: Page) {
  return page.evaluateHandle((path) => {
    const posts: [string, string][][] = [];
    window.fetch = new Proxy(window.fetch, {
      apply(send, owner, args: Parameters<typeof fetch>) {
        const [input, options] = args;
        if (input === path && options?.body instanceof FormData) {
          posts.push(
            Array.from(options.body, ([key, value]) => [
              key,
              typeof value === "string" ? value : value.name + ":" + value.type,
            ]),
          );
        }
        return Reflect.apply(send, owner, args);
      },
    });
    return posts;
  }, route);
}
const modules = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/feedback-"))
      .map((r) => (r as PerformanceResourceTiming).transferSize),
  );

test("only submit sends a report, opt out of location, preview a live capture and re-encode a photo", async ({
  page,
}) => {
  await openWalk(page, "/?place=statue&prefetch=0");
  const posts = await uploads(page);
  expect(await modules(page)).toEqual([]);
  await page.keyboard.press("v");
  await expect(page.locator("#world")).toHaveAttribute("data-camera", "third");
  await page.locator(feedback).click();
  const note = page.locator("#feedback-note"),
    submit = page.locator("#submit-feedback");
  await expect(submit).toBeDisabled();
  expect((await modules(page))[0]).toBeGreaterThan(0);
  await expect(page.locator("#feedback-context")).toContainText("陈嘉庚像 · 步行 · 第三人称");
  await page.getByRole("radio", { name: "操作体验" }).check();
  await note.fill("!");
  await submit.click();
  await expect(note).toHaveAttribute("aria-invalid", "true");
  await note.fill("WASD V 在第三人称切换");
  await page.locator("#feedback-name").fill("小舟");
  await page.locator("#feedback-name").press("Enter");
  await page.locator("#attach-location").uncheck();
  await expect(page.locator("#feedback-context")).toBeHidden();
  await page.locator("#capture-feedback").click();
  const pictures = page.locator("#feedback-images img");
  await expect(pictures).toHaveCount(1);
  const stats = await sharp(await pictures.first().screenshot()).stats();
  expect(stats.channels[0]!.stdev).toBeGreaterThan(10);
  const file = await sharp({
    create: { width: 1500, height: 1100, channels: 3, background: "#639d72" },
  })
    .png()
    .toBuffer();
  await page
    .locator("#feedback-files")
    .setInputFiles({ name: "personal.png", mimeType: "image/png", buffer: file });
  await expect(pictures).toHaveCount(2);
  await page.locator("#capture-feedback").click();
  await expect(pictures).toHaveCount(3);
  await expect(page.locator("#add-feedback")).toBeDisabled();
  await page.getByRole("button", { name: "移除图片 3" }).click();
  await expect(pictures).toHaveCount(2);
  expect(await posts.jsonValue()).toHaveLength(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  await page.locator(feedback).click();
  await expect(note).toHaveValue("WASD V 在第三人称切换");
  await expect(pictures).toHaveCount(2);
  await expect(page.locator("#attach-location")).not.toBeChecked();
  const response = page.waitForResponse((r) => r.url().endsWith(route));
  await submit.click();
  const received = await response;
  expect(received.status(), await received.text()).toBe(201);
  await expect(page.getByText(/反馈已提交 #\d+/)).toBeVisible();
  const submitted = await posts.jsonValue();
  expect(submitted).toHaveLength(1);
  expect(submitted[0]).toEqual([
    ["category", "controls"],
    ["name", "小舟"],
    ["message", "WASD V 在第三人称切换"],
    ["scene", ""],
    ["receipt", expect.any(String)],
    ["images", "scene.jpg:image/jpeg"],
    ["images", "scene.jpg:image/jpeg"],
  ]);
  await page.getByRole("button", { name: "继续漫游" }).click();
  await expect(page.locator("#world")).toHaveAttribute("data-camera", "third");
  expect(
    await page.evaluate(
      (keys) => keys.map((k) => localStorage.getItem(k)),
      [saveKey, photoKey("statue")],
    ),
  ).toEqual([null, null]);
  await page.reload();
  await page.locator(feedback).click();
  await expect(note).toHaveValue("");
  expect(await modules(page)).toEqual([0]);
});

test("loss of the acknowledgement preserves the report and retries return the original number", async ({
  page,
}) => {
  // The entrance has room to reach cruising speed before the statue.
  await openWalk(page);
  const attempts: { status: number; id: number }[] = [];
  await page.route(route, async (r) => {
    const response = await r.fetch();
    const reply = await response.json();
    attempts.push({ status: response.status(), id: reply.issue.id });
    if (attempts.length === 1) await r.abort("failed");
    else await r.fulfill({ response });
  });
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await expect(page.locator("#speed")).toHaveText("37");
  await page.locator(feedback).click();
  await page.keyboard.up("w");
  const note = page.locator("#feedback-note"),
    submit = page.locator("#submit-feedback");
  await expect(page.locator("#feedback-context")).toContainText("37 km/h");
  await note.fill("桥面骑行时有轻微抖动");
  await submit.click();
  await expect(page.locator("#feedback-message")).toContainText("内容已保留");
  await page.keyboard.press("Escape");
  await page.locator(feedback).click();
  await expect(note).toHaveValue("桥面骑行时有轻微抖动");
  // Undoing an edit should still recover the original receipt.
  await note.press("End");
  await note.press("X");
  await note.press("Backspace");
  await submit.click();
  await expect(page.locator("#feedback-sent")).toBeVisible();
  expect(attempts.map((a) => a.status)).toEqual([201, 200]);
  expect(attempts[0]!.id).toBe(attempts[1]!.id);
});

test("dismiss an editor still loading, reopen and keep game shortcuts out of the draft", async ({
  page,
}) => {
  await openWalk(page);
  let finish!: () => void;
  const barrier = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route(/\/feedback-.*\.js$/, async (r) => {
    await barrier;
    await r.continue();
  });
  const request = page.waitForRequest(/\/feedback-.*\.js$/);
  await page.locator(feedback).click();
  await request;
  await page.keyboard.press("Escape");
  await page.locator("[data-action=pause]").click();
  finish();
  await expect(page.getByRole("button", { name: "继续漫游" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(feedback).click();
  await page.locator("#feedback-note").pressSequentially("wefmv / 反馈");
  await page.locator("#feedback-note").press("Tab");
  await page.keyboard.press("m");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "feedback");
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "walk");
  await expect(page.locator("#world")).toHaveAttribute("data-camera", "first");
});

test.describe("touch feedback", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });
  test("short typing area keeps the text, author and Done key accessible", async ({ page }) => {
    await openWalk(page);
    await page.locator(feedback).tap();
    const done = page.locator("#feedback-fold");
    const note = page.locator("#feedback-note");
    const name = page.locator("#feedback-name");
    for (const field of [note, name]) {
      await field.tap();
      await page.setViewportSize({ width: 844, height: 96 });
      await field.pressSequentially("XMUM");
      await expect(field).toBeInViewport({ ratio: 0.99 });
      await expect(done).toBeInViewport({ ratio: 0.99 });
      await expect(page.locator("#submit-feedback")).toBeHidden();
      await done.tap();
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(done).toBeHidden();
      await expect(field).toHaveValue("XMUM");
    }
    await page.setViewportSize({ width: 320, height: 468 });
    await expect(page.locator("#collection")).toBeInViewport({ ratio: 0.99 });
    expect(
      await page.locator("#collection").evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
    await page.locator("#submit-feedback").tap();
    await expect(page.locator("#feedback-sent")).toBeVisible();
    await page.getByRole("button", { name: "继续漫游" }).tap();
    await expect(page.locator("body")).toHaveAttribute("data-panel", "walk");
  });
});
