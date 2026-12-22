import { expect, test, type Page } from "@playwright/test";
import registry from "../src/pages/home/reference-views.json" with { type: "json" };

test("雕像直达、两处实拍机位、近景与返回游览", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 360));
  });
  const models: string[] = [];
  page.on("request", (request) => {
    const name = /\/(chen-jiageng|luxun)\.glb$/.exec(request.url())?.[1];
    if (name) models.push(name);
  });
  await page.goto("/?quality=high&place=" + encodeURIComponent("鲁迅广场") + "&angle=4");
  await expect(page.locator("#world")).toHaveAttribute("data-monuments", "ready", {
    timeout: 20000,
  });
  expect(models).toEqual(["luxun"]);
  await expect(page.locator("#hud")).toBeHidden();
  await expect(page.locator("#caption")).toContainText("4 / " + registry["鲁迅广场"].length);
  for (const [title, name] of [
    ["鲁迅石雕 · 面部", "luxun"],
    ["陈嘉庚铜像 · 面部", "chen-jiageng"],
  ] as const) {
    await page.locator("#placeStudy").selectOption(title);
    await expect(page.locator("#caption")).toContainText(title);
    await expect(page.locator("#world")).toHaveAttribute("data-" + name, "ready");
    await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 95 });
  }
  await page.locator("#placeStudy").selectOption("陈嘉庚铜像");
  await page.locator("#backView").click();
  const n = registry["陈嘉庚铜像"].length;
  await expect(page.locator("#caption")).toContainText(n + " / " + n);
  await page.locator("#placeStudy").selectOption("鲁迅广场");
  await expect(page.locator("#caption")).toContainText("鲁迅广场");
  expect(models).toEqual(["luxun", "chen-jiageng"]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#hud")).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.locator("#world")).toHaveAttribute("data-pose", "Hover");
  expect(errors).toEqual([]);
});

test.describe("陈嘉庚雕像的地图入口", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 777 } });
  test("从鸟瞰到正面、读铭文并步行到广场，不改动原车位", async ({ page }) => {
    test.setTimeout(50000);
    await page.goto("/?place=思明鸟瞰&site=陈嘉庚雕像");
    await expect(page.locator("#birdName")).toHaveText("陈嘉庚雕像", { timeout: 20000 });
    const car = await page.evaluate(() => window.game.snapshot().car);
    await page.locator("#birdScene").tap();
    await expect(page.locator("#caption")).toContainText("6 / 16");
    await expect(page.locator("#world")).toHaveAttribute("data-chen-jiageng", "ready");
    await page.locator("#lightStudy").selectOption("夜景");
    await page.getByRole("button", { name: "读铭文" }).tap();
    await expect(page.locator("#caption")).toHaveText("2 / 2 陈嘉庚铜像 · 铭文");
    await expect(page.locator("#lightStudy")).toHaveValue("夜景");
    await page.getByRole("button", { name: "看全像" }).tap();
    await expect(page.locator("#caption")).toHaveText("6 / 16 陈嘉庚铜像");
    await expect(page.locator("#lightStudy")).toHaveValue("夜景");
    await page.locator("#visitSite").tap();
    await expect(page.locator("#hud")).toBeVisible();
    const fromLens = await page.evaluate(() => window.game.snapshot());
    expect(fromLens.car).toEqual(car);
    expect(fromLens.player.x).toBeCloseTo(-989.46, 2);
    expect(fromLens.player.z).toBeCloseTo(-226.63, 2);
    await expect(page.locator("#location")).toHaveText("陈嘉庚雕像");
    expect(fromLens.player.yaw).toBeCloseTo(0.527, 2);
    expect(fromLens.pitch).toBeCloseTo(-0.197, 3);
    await page.locator("#pause").tap();
    await page.locator("#birdOpen").tap();
    await page.locator("#birdSearch").fill("陈嘉庚铜像");
    await page.locator("#birdList button").first().tap();
    await page.locator("#birdWalk").tap();
    await expect(page.locator("#hud")).toBeVisible();
    const fromMap = await page.evaluate(() => window.game.snapshot());
    expect(fromMap.player.x).toBeCloseTo(fromLens.player.x, 2);
    expect(fromMap.player.z).toBeCloseTo(fromLens.player.z, 2);
    expect(fromMap.player.yaw).toBeCloseTo(fromLens.player.yaw, 2);
    expect(fromMap.pitch).toBeCloseTo(fromLens.pitch, 2);
    expect(fromMap.car).toEqual(car);
  });
  test("校图名称支持原机位和直接读铭文", async ({ page }) => {
    test.setTimeout(45000);
    await page.goto("/?place=陈嘉庚雕像&angle=9");
    await expect(page.locator("#caption")).toHaveText("9 / 16 陈嘉庚铜像", { timeout: 15000 });
    await page.getByRole("button", { name: "读铭文" }).tap();
    await page.getByRole("button", { name: "看全像" }).tap();
    await expect(page.locator("#caption")).toContainText("9 / 16");
    await page.goto("/?place=陈嘉庚雕像%20·%20铭文&angle=2");
    await expect(page.locator("#caption")).toHaveText("2 / 2 陈嘉庚铜像 · 铭文");
    await page.setViewportSize({ width: 320, height: 480 });
    const caption = page.locator("#caption");
    await expect(caption).toHaveText("2 / 2", { useInnerText: true });
    await expect(page.locator("#placeStudy")).toHaveValue("陈嘉庚铜像 · 铭文");
    await page.locator("#visitSite").tap();
    await expect(page.locator("#hud")).toBeVisible();
    expect(await page.evaluate(() => window.game.player.z)).toBeCloseTo(-226.63, 2);
    const location = page.locator("#location");
    await expect(location).toHaveText("陈嘉庚雕像");
    // The narrow header may wrap before the landmark type, never inside his name.
    expect(
      await location.evaluate((el) => {
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!;
        const range = document.createRange();
        range.setStart(text, 0);
        range.setEnd(text, 3);
        return range.getClientRects().length;
      }),
    ).toBe(1);
    const target = page.locator("#target");
    await expect(target).toBeVisible();
    const top = (await target.boundingBox())!.y;
    for (const control of ["#boost", "#stick"]) {
      const box = (await page.locator(control).boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(top);
    }
    await page.locator("#pause").tap();
    await page.locator("#photos").tap();
    await page.locator("#placeStudy").selectOption("鲁迅广场");
    await expect(page.locator("#plinth")).toBeHidden();
    await expect(page.locator("#visitSite")).toBeHidden();
  });
});

test("陈嘉庚铜像的座铭与姓名近景可以直达并返回游戏", async ({ page }) => {
  await page.goto("/?place=" + encodeURIComponent("陈嘉庚铜像 · 铭文"));
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-chen-jiageng", "ready", { timeout: 24000 });
  await expect(page.locator("#caption")).toContainText("1 / 2");
  await expect(page.locator("#caption")).toContainText("陈嘉庚铜像 · 铭文");
  await page.locator("#nextView").click();
  await expect(page.locator("#caption")).toContainText("2 / 2");
  await page.locator("#lightStudy").selectOption({ label: "夜景" });
  // Sample the raised gold on the first glyph, away from the photo tools.
  // A successful model request alone cannot tell if the relief disappears in shadow.
  await page.setViewportSize({ width: 1024, height: 720 });
  await expect
    .poll(async () => {
      const patch = await page.screenshot({ clip: { x: 182, y: 181, width: 211, height: 169 } });
      const { gold, dark } = await lettering(page, patch, true);
      // Wait for the night frame. The preceding daylight frame has gold too.
      return dark > 0.45 ? gold : 0;
    })
    .toBeGreaterThan(0.025);
  await page.locator("#backView").click();
  await expect(page.locator("#caption")).toContainText("1 / 2");
  await expect(page.locator("#lightStudy")).toHaveValue("夜景");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#caption")).toContainText("2 / 2");
  await expect(page.locator("#lightStudy")).toHaveValue("夜景");
  await page.locator("#placeStudy").selectOption("陈嘉庚铜像 · 面部");
  await expect(page.locator("#lightStudy")).toHaveValue("晴天");
  await page.locator("#endView").click();
  await expect(page.locator("#hud")).toBeVisible();
});

test("沙盘就地查看铜像铭文，保留实景机位", async ({ page }, info) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 300));
  });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/assets/")) requests.push(new URL(request.url()).pathname);
  });
  await page.goto("/campus.html?mode=sandbox");
  await page.locator("#browse").click();
  const search = page.getByRole("searchbox");
  await search.fill("陈嘉庚雕像");
  await expect(page.locator("#results")).toHaveText("共 1 处实景");
  await page.getByRole("button", { name: "陈嘉庚铜像", exact: true }).click();
  await page.locator("#next").click();
  const photo = page.locator("#photo");
  const original = await photo.getAttribute("href");
  const inspect = page.getByRole("button", { name: "查看铭文" });
  await expect(inspect).toBeVisible({ timeout: 30000 });
  const assets = requests.length;
  await inspect.click();
  const link = new URL((await photo.getAttribute("href"))!, page.url());
  expect(link.searchParams.get("place")).toBe("陈嘉庚铜像 · 铭文");
  for (const [width, height] of [
    [1280, 800],
    [390, 744],
    [812, 340],
    [667, 300],
  ] as const) {
    await page.setViewportSize({ width, height });
    const back = page.getByRole("button", { name: "返回原机位" });
    await expect(back).toBeInViewport({ ratio: 1 });
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(36);
    const image = await page.screenshot({ path: info.outputPath("relief-" + width + ".png") });
    // A correct selection and scale can still put a tree in front of the
    // pedestal. Look for four separate rows of gold in the painted frame.
    const { rows } = await lettering(page, image);
    expect(rows, "gold rows at " + width).toBe(4);
  }
  await page.getByRole("button", { name: "返回原机位" }).click();
  await expect(photo).toHaveAttribute("href", original!);
  await expect(page.locator("#angle")).toHaveText("机位 2 / 16");
  expect(requests.slice(assets)).toEqual([]);
  await inspect.click();
  await page.locator("#white").click();
  await expect(page.locator("#focus")).toHaveText("聚焦场景");
  await expect(photo).toHaveAttribute("href", original!);
  expect(errors).toEqual([]);
});

async function lettering(page: Page, capture: Buffer, night = false) {
  return page.evaluate(
    async ({ png, night }) => {
      const image = new Image();
      image.src = "data:image/png;base64," + png;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height);
      let last = -5,
        rows = 0,
        gold = 0,
        dark = 0;
      for (let y = 0; y < height; y++) {
        let ink = 0;
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const r = data[i]!,
            g = data[i + 1]!,
            b = data[i + 2]!;
          if (r < 65 && g < 65 && b < 75) dark++;
          if (night ? r > 104 && g > 80 && r - b > 35 : r > 195 && r - g > 25 && g - b > 42) ink++;
        }
        gold += ink;
        if (ink < 3) continue;
        if (y - last > 3) rows++;
        last = y;
      }
      const total = width * height;
      return { rows, gold: gold / total, dark: dark / total };
    },
    { png: capture.toString("base64"), night },
  );
}
