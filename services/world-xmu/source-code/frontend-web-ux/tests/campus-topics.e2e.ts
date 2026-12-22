import { expect, test } from "@playwright/test";
import registry from "../src/pages/home/reference-views.json" with { type: "json" };

const views = [
  ["haiyun-gate", "海韵园东侧主门", 120, Math.atan2(60, 8.43)],
  ["law-ne", "法学院东北翼", 125, (Math.PI * 3) / 4],
  ["east-neighbors", "法学院与艺术学院周边", 620, 0],
  ["arts-passage", "艺术学院临海侧与东区门", 150, Math.atan2(34, 72)],
  ["software-park", "厦门软件园一期", 320, Math.atan2(-112, 195)],
  ["danan-bus", "大南校门公交场站", 102, Math.atan2(-43, 20)],
  ["shangxian-steps", "上弦场 · 看台阶梯", 115, Math.atan2(62, 46)],
  ["zeng-chengkui", "建筑与土木工程学院 · 曾呈奎楼", 145, Math.PI / 4],
  ["watersports", "思源谷 · 水上训练基地", 65, Math.atan2(-23.3, 29.7)],
] as const;
const gamePlaces: Record<string, string> = {
  "arts-passage": "艺术学院 · 穿楼通道",
  "software-park": "厦门软件园一期",
  "danan-bus": "大南校门公交场站",
  watersports: "情人谷水上训练基地",
};

test("专题定位独立于实景索引，复位可恢复视角和山体", async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/campus.html");
  const picker = page.getByRole("combobox", { name: "专题定位" });
  const cutaway = page.locator("#cutaway");
  await expect(picker.locator("option")).toHaveCount(views.length + 1);
  await expect(page.locator("#scenes button")).toHaveCount(Object.keys(registry).length);
  for (const [id, title, width, bearing] of views) {
    await picker.selectOption(id);
    await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", {
      timeout: 60_000,
    });
    await expect(page.locator("#name")).toHaveText(title);
    await expect(page.locator("#topicNote")).toContainText(/估算|推测/);
    await expect(page.locator("#topicSource")).toHaveAttribute(
      "href",
      id === "watersports"
        ? "https://www.bilibili.com/video/BV1GDHzzME9k/?t=219"
        : /^https:\/\/(?:\w+\.xmu\.edu\.cn\/|www\.openstreetmap\.org\/way\/(?:911425801|565178510)$)/,
    );
    const photo = page.locator("#photo");
    if (gamePlaces[id]) {
      await expect(photo).toBeVisible();
      const url = new URL((await photo.getAttribute("href"))!, page.url());
      expect(url.pathname).toBe("/");
      expect(url.searchParams.get("place")).toBe(gamePlaces[id]);
      expect(url.searchParams.get("angle")).toBe("1");
    } else await expect(photo).toBeHidden();
    await expect(page.locator("#angles")).toBeHidden();
    await expect(page.locator("#sheet")).toBeHidden();
    expect(new URL(page.url()).searchParams.get("topic")).toBe(id);
    await expect(cutaway).toHaveAttribute("aria-pressed", "false");
    const zoom = await page
      .locator("#scale")
      .evaluate((e) => parseFloat(e.style.width) / parseFloat(e.textContent!));
    expect(1440 / zoom).toBeCloseTo(width, 2);
    const rotation = await page
      .locator("#north svg")
      .evaluate((e) => parseFloat((e as SVGElement).style.transform.slice(7)));
    expect(rotation).toBeCloseTo(bearing, 4);
    await expect(page.locator("#status")).toBeHidden({ timeout: 60_000 });
    await expect(cutaway).toBeVisible();
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    await page.screenshot({ path: info.outputPath(id + ".png") });
    if (id === "software-park" || id === "danan-bus") {
      const open = page.waitForEvent("popup");
      await photo.click();
      const game = await open;
      game.on("pageerror", (e) => errors.push(e.message));
      await expect(game.locator("#caption")).toContainText(new RegExp("^1 / \\d+\\s+" + title));
      await expect(game.locator("#world")).toHaveAttribute("data-materials", "ready", {
        timeout: 30000,
      });
      await game.screenshot({ path: info.outputPath(id + "-game.png") });
      await game.close();
    }
    await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true");
    await cutaway.click();
  }
  await page.locator("#north").click();
  await page.getByRole("button", { name: "复位机位" }).click();
  await expect(cutaway).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#north svg")).not.toHaveAttribute("style", /rotate\(0rad\)/);
  await page.locator("#browse").click();
  await page.getByRole("button", { name: "芙蓉隧道内部", exact: true }).click();
  await expect(cutaway).toHaveAttribute("aria-pressed", "true");
  await expect(picker).toHaveValue("");
  await expect(page.locator("#topicInfo")).toBeHidden();
  await expect(page.locator("#photo")).toBeVisible();
  await expect(page).not.toHaveURL(/topic=/);
  await picker.selectOption("watersports");
  await expect(cutaway).toHaveAttribute("aria-pressed", "false");
  const popup = page.context().waitForEvent("page");
  await page.locator("#photo").click();
  const game = await popup;
  game.on("pageerror", (error) => errors.push(error.message));
  await expect(game.locator("#caption")).toContainText("1 / 4   情人谷水上训练基地");
  await expect(game.locator("#world")).toHaveAttribute("data-watersports", "ready", {
    timeout: 30_000,
  });
  await game.screenshot({ path: info.outputPath("watersports-game.png") });
  await game.close();
  await expect(picker).toHaveValue("watersports");
  const paired = "思源谷 · 水上训练基地";
  await page.locator("#browse").click();
  await page.locator("#scenes").getByRole("button", { name: paired, exact: true }).click();
  await expect(picker).toHaveValue("");
  await expect(page.locator("#topicInfo")).toBeHidden();
  await expect(page.locator("#angle")).toHaveText("机位 4 / " + registry[paired].length);
  const target = new URL((await page.locator("#photo").getAttribute("href"))!, page.url());
  expect(target.searchParams.get("place")).toBe(paired);
  expect(target.searchParams.get("angle")).toBe("4");
  const pairedPopup = page.context().waitForEvent("page");
  await page.locator("#photo").click();
  const pairedGame = await pairedPopup;
  pairedGame.on("pageerror", (error) => errors.push(error.message));
  await expect(pairedGame.locator("#caption")).toContainText(
    "4 / " + registry[paired].length + "   " + paired,
  );
  await expect(pairedGame.locator("#world")).toHaveAttribute("data-watersports", "ready", {
    timeout: 30_000,
  });
  await pairedGame.screenshot({ path: info.outputPath("watersports-paired.png") });
  await pairedGame.close();
  await page.locator("#places").selectOption("songen");
  await expect(picker).toHaveValue("");
  await expect(page.locator("#sheet")).toBeVisible();
  expect(errors).toEqual([]);
});

test("东区临海专题可独立切换围墙图层，并直达穿楼通道", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/campus.html?topic=arts-passage");
  const perimeter = page.locator("#perimeter");
  const viewer = page.locator("#viewer");
  await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", { timeout: 60000 });
  // Compare the same terrain on all three captures, even on a cold first visit.
  await expect(viewer).toHaveAttribute("data-stage", "ready", { timeout: 60000 });
  await expect(viewer).toHaveAttribute("data-perimeter-batches", /^[1-9]\d*$/);
  await expect(perimeter).toBeVisible();
  await expect(perimeter).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#topicNote")).toContainText("穿楼通道");
  const clip = { x: 355, y: 90, width: 960, height: 767 };
  const capture = (tag: string) =>
    page.screenshot({ clip, path: info.outputPath("perimeter-" + tag + ".png") });
  const initial = await capture("on");
  await perimeter.click();
  await expect(perimeter).toHaveAttribute("aria-pressed", "false");
  expect(initial.equals(await capture("off"))).toBe(false);
  await expect(page.locator("#trees")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#cutaway")).toHaveAttribute("aria-pressed", "false");
  await perimeter.click();
  expect(initial.equals(await capture("restored"))).toBe(true);
  const popup = page.waitForEvent("popup");
  await page.locator("#photo").click();
  const game = await popup;
  await expect(game.locator("#caption")).toContainText(/1 \/ \d+\s+艺术学院 · 穿楼通道/);
  await expect(game.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 30000,
  });
  await game.screenshot({ path: info.outputPath("art-game.png") });
  await game.close();
  await perimeter.click();
  await page.locator("#white").click();
  await expect(perimeter).toBeHidden();
  await page.locator("#color").click();
  await expect(perimeter).toBeVisible();
  await expect(perimeter).toHaveAttribute("aria-pressed", "false");
});

test("桌面直达专题后可以切换白模或返回全校鸟瞰", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/campus.html?topic=haiyun-gate");
  await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
  await expect(page.locator("#topics")).toHaveValue("haiyun-gate");
  await expect(page.locator("#topicSource")).toBeVisible();
  await page.screenshot({ path: info.outputPath("direct-gate.png") });
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const picker = (await page.locator("#topics").boundingBox())!;
    const trees = (await page.locator("#trees").boundingBox())!;
    expect(picker.x + picker.width).toBeLessThan(trees.x);
  }
  await page.locator("#white").click();
  await expect(page).toHaveURL(/campus\.html$/);
  await expect(page.locator("#topicInfo")).toBeHidden();
  await page.locator("#topics").selectOption("law-ne");
  await page.locator("#overview").click();
  await expect(page.locator("#summary")).toBeVisible();
  await expect(page.locator("#topics")).toHaveValue("");
  await expect(page).toHaveURL(/campus\.html\?mode=sandbox$/);
});
