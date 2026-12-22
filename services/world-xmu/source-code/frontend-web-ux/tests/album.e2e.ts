import { expect, test, type Page } from "@playwright/test";
import { stored } from "./local-progress";

function watch(page: Page) {
  const errors: string[] = [];
  const paths: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /WebGL|shader/i.test(m.text())) errors.push(m.text());
  });
  page.on("request", (r) => {
    paths.push(new URL(r.url()).pathname);
    if (/\/api\/(save|submit_issue)/.test(r.url())) errors.push(r.url());
  });
  return { errors, paths };
}
const key = "xmu.graduation.v1";
const raw = (page: Page) => page.evaluate((k) => localStorage.getItem(k), key);

test("毕业留影按需打开，拍摄与取消重拍不改变漫游和原照", async ({ page }) => {
  test.setTimeout(60000);
  const { errors, paths } = watch(page);
  await page.goto("/");
  await page.locator("#pause").waitFor();
  await page.keyboard.press("n");
  await page.locator("#pause").click();
  await page.locator("#save").click();
  const before = await stored(page);
  expect(before).not.toBeNull();
  const start = await page.evaluate(() => window.game.snapshot());
  expect(paths.some((p) => p.includes("/album"))).toBe(false);
  await page.locator("#albumOpen").click();
  const album = page.locator("#album");
  await album.locator("[data-place=gate]").click();
  const meter = album.locator(".rollMeter");
  await expect(meter).toContainText("正好看向你", { timeout: 15000 });
  expect(paths.some((p) => p.includes("/album-kite"))).toBe(false);
  await page.keyboard.press("e");
  await expect(meter).toContainText("再见啦");
  await page.keyboard.press("Space");
  await expect(album.locator("h2")).toHaveText("再见啦");
  expect(await raw(page)).toBeNull();
  await album.locator("[data-keep]").click();
  const first = await raw(page);
  expect(first).toContain("data:image/jpeg;base64,");
  await album.locator("[data-place=gate]").click();
  await album.locator("[data-retry]").click();
  await expect(meter).toContainText("正好看向你");
  const frame = await album.locator(".rollFilm").boundingBox();
  const x = frame!.x + frame!.width * 0.25,
    y = frame!.y + frame!.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + frame!.width * 0.74, y, { steps: 6 });
  await page.mouse.up();
  await expect(meter).toContainText("拖动");
  await page.keyboard.press("Space");
  await expect(meter).toContainText("帽子");
  await page.keyboard.press("r");
  await expect(meter).toContainText("正好看向你");
  await page.keyboard.press("Space");
  await expect(album.locator("h2")).toHaveText("正好看向你");
  await page.keyboard.press("Escape");
  await expect(album.locator("[data-place=gate]")).toContainText("再见啦");
  expect(await raw(page)).toBe(first);
  await page.keyboard.press("Escape");
  await expect(album).toBeHidden();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(start);
  expect(await stored(page)).toEqual(before);
  await page.reload();
  await page.locator("#pause").waitFor();
  await page.keyboard.press("p");
  await expect(album.locator("[data-place=gate]")).toContainText("再见啦");
  await expect(album.locator("img")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test.describe("触屏毕业留影", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 766 } });
  test("拍三处、读回信和改结尾，下载照片不发往服务器", async ({ page }) => {
    test.setTimeout(85000);
    const { errors } = watch(page);
    await page.goto("/?story=graduation");
    const album = page.locator("#album");
    const tap = (sel: string) => album.locator(sel).tap();
    const meter = album.locator(".rollMeter");
    const snap = async () => {
      await tap("[data-snap]");
      await expect(album.locator("img")).toBeVisible();
      await expect
        .poll(() =>
          album.locator("img").evaluate((e) => {
            const img = e as HTMLImageElement;
            return img.naturalWidth / img.naturalHeight;
          }),
        )
        .toBe(1.5);
      await expect(album.locator("[data-keep]")).toBeInViewport({ ratio: 0.99 });
      await tap("[data-keep]");
    };
    await tap("[data-place=beach]");
    await expect(meter).toContainText("贴着浪走", { timeout: 20000 });
    await tap("[data-light]");
    await expect(album.locator("[data-light]")).toHaveText("晴天");
    await snap();
    await tap("[data-place=lake]");
    // Leave room for the address bar of a phone browser in landscape.
    await page.setViewportSize({ width: 874, height: 298 });
    await expect(meter).toContainText("已入镜", { timeout: 12000 });
    await snap();
    await tap("[data-place=gate]");
    await tap("[data-slow]");
    await tap("[data-act]");
    await expect(meter).toContainText("再见啦", { timeout: 8000 });
    await snap();
    await expect(album.locator(".rollEnd")).toContainText("明早");
    await expect(album.locator(".rollLetter img")).toHaveCount(3);
    await expect(album.locator("[data-save-letter]")).toBeInViewport({ ratio: 0.99 });
    const saving = page.waitForEvent("download");
    await tap("[data-save-letter]");
    const photo = await saving;
    expect(photo.suggestedFilename()).toBe("厦大漫游 · 最后三张.jpg");
    expect(await photo.failure()).toBeNull();
    await page.setViewportSize({ width: 390, height: 766 });
    await tap("[data-back]");
    await tap("[data-place=beach]");
    await tap("[data-retry]");
    await tap("[data-act]");
    await expect(meter).toContainText("借一阵风", { timeout: 12500 });
    await page.setViewportSize({ width: 320, height: 514 });
    await snap();
    await page.setViewportSize({ width: 390, height: 766 });
    await expect(album.locator(".rollEnd")).toContainText("海是什么颜色");
    await expect(album.locator(".rollLetter img").last()).toHaveAttribute("alt", /白城沙滩/);
    await tap("[data-leave]");
    await expect(page.locator("#stick")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("照片存储空间不足时仍可查看、下载，漫游存档独立", async ({ page }) => {
    const { errors } = watch(page);
    await page.addInitScript((k) => {
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (name === k) throw new DOMException("full", "QuotaExceededError");
        put.call(this, name, value);
      };
    }, key);
    await page.goto("/?story=graduation");
    const album = page.locator("#album");
    await album.locator("[data-place=gate]").tap();
    await expect(album.locator(".rollMeter")).toContainText("正好看向你", { timeout: 15000 });
    await album.locator("[data-snap]").tap();
    await album.locator("[data-keep]").tap();
    await expect(album.getByRole("status")).toContainText("下载照片");
    expect(await raw(page)).toBeNull();
    await album.locator("[data-place=gate]").tap();
    const saving = page.waitForEvent("download");
    await album.locator("[data-download]").tap();
    expect((await saving).suggestedFilename()).toContain("大南校门");
    await album.locator("[data-leave]").tap();
    await page.locator("#pause").tap();
    await page.locator("#save").tap();
    expect(await stored(page)).not.toBeNull();
    expect(errors).toEqual([]);
  });
});

test("切到另一页保留别的地点不会丢片，同一地点须先确认", async ({ page, context }) => {
  test.setTimeout(85000);
  const second = await context.newPage();
  const firstEvents = watch(page),
    secondEvents = watch(second);
  async function frame(tab: Page, place: string) {
    await tab.bringToFront();
    await tab.goto("/?story=graduation");
    const album = tab.locator("#album");
    await album.locator("[data-place=" + place + "]").click();
    await expect(album.locator(".rollMeter")).toContainText("已入镜", { timeout: 20000 });
    await album.locator("[data-snap]").click();
    await album.locator("[data-keep]").waitFor();
    return album;
  }
  const gate = await frame(page, "gate");
  const coast = await frame(second, "beach");
  await coast.locator("[data-keep]").click();
  await page.bringToFront();
  await gate.locator("[data-keep]").click();
  await expect(gate.locator(".rollPicture img")).toHaveCount(2);
  const before = JSON.parse((await raw(page))!);
  expect(before.map((p: { place: string }) => p.place)).toEqual(["beach", "gate"]);
  // This second tab still has an empty frame for the gate.
  await second.bringToFront();
  await coast.locator("[data-place=gate]").click();
  await expect(coast.locator(".rollMeter")).toContainText("已入镜");
  await coast.locator("[data-light]").click();
  await coast.locator("[data-snap]").click();
  await coast.locator("[data-keep]").click();
  await expect(coast.getByRole("alert")).toContainText("另一页");
  expect(JSON.parse((await raw(second))!)).toEqual(before);
  await coast.locator("[data-keep]").click();
  const after = JSON.parse((await raw(second))!);
  expect(after).toHaveLength(2);
  expect(after[0]).toEqual(before[0]);
  expect(after[1].amber).toBe(true);
  expect(after[1].picture).not.toBe(before[1].picture);
  await second.close();
  expect([...firstEvents.errors, ...secondEvents.errors]).toEqual([]);
});
