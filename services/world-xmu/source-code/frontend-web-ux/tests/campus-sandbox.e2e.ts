import { expect, test } from "@playwright/test";
import layout from "../../../data/osm/white-layout.json" with { type: "json" };
import {
  academics,
  masterResidences as residencePlan,
  masterStaff as staffPlan,
  type Block,
} from "../src/pages/home/east-plan";
import registry from "../src/pages/home/reference-views.json" with { type: "json" };

test("Haiyun picks identify each estimated block without altering white-model IDs", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/campus.html?mode=sandbox");
  await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
  await page.locator("#labels").click();
  await page.locator("#plan").click();
  const canvas = (await page.locator("#viewer").boundingBox())!;
  const scale = await page
    .locator("#scale")
    .evaluate((node) => parseFloat(node.style.width) / parseFloat(node.textContent!));
  const vertices = layout.buildings.flatMap((building) => building[2] as number[][]);
  function center(axis: number) {
    const coordinates = vertices.map((point) => point[axis]!);
    return (Math.min(...coordinates) + Math.max(...coordinates)) / 2;
  }
  const cx = center(0),
    cz = center(1);
  async function pick([x, z, heading, width]: Block, offset = 0) {
    await page.mouse.click(
      canvas.x + canvas.width / 2 + (x + offset * width * Math.cos(heading) - cx) * scale,
      canvas.y + canvas.height / 2 + (z - offset * width * Math.sin(heading) - cz) * scale,
    );
  }
  for (const [plan, title, place] of [
    [residencePlan, "海韵学生公寓", "海韵学生住宿楼群"],
    [staffPlan, "海韵北区教工住宅", "海韵北区教工住宅"],
    [academics, "海韵园教学实验楼", "海韵园一期教学与实验楼群"],
  ] as const) {
    for (const [i, block] of plan.entries()) {
      await pick(block);
      await expect(page.locator("#name")).toHaveText(title);
      await expect(page.locator("#serial")).toHaveText(
        "第 " + (i + 1) + " 栋 / 共 " + plan.length + " 栋",
      );
      await expect(page.locator("#dimensions")).toHaveText(block[3] + " × " + block[4] + " 米");
    }
    const url = new URL((await page.locator("#photo").getAttribute("href"))!, page.url());
    expect(url.searchParams.get("place")).toBe(place);
    await expect(page.locator("#attributes")).toBeHidden();
    await expect(page.locator("#estimate")).toContainText("校园示意图");
  }
  // The end of this rotated wing is outside its unrotated rectangle.
  await pick(residencePlan[0]!, 0.4);
  await expect(page.locator("#serial")).toHaveText("第 1 栋 / 共 17 栋");
  await page.locator("#focus").click();
  await page.screenshot({ path: info.outputPath("haiyun-selection.png") });
  await page.locator("#white").click();
  await expect(page.locator("#detail")).toBeHidden();
  await page.locator("#plan").click();
  await pick(residencePlan[0]!);
  await expect(page.locator("#detail")).toBeHidden();
  await pick(academics[0]!);
  await expect(page.locator("#osm")).toHaveText("451482426");
  await expect(page.locator("#estimate")).toBeHidden();
});

test("the sandbox directory links every registered scene to its game bearing", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/campus.html?mode=sandbox");
  const color = page.locator("#color");
  await expect(color).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
  const trees = page.locator("#trees");
  await expect(trees).toBeVisible();
  await page.screenshot({ path: info.outputPath("sandbox.png") });
  await trees.click();
  await expect(trees).toHaveAttribute("aria-pressed", "false");
  await page.locator("#white").click();
  await expect(trees).toBeHidden();
  await expect(page).toHaveURL(/campus\.html$/);
  await color.click();
  await expect(trees).toHaveAttribute("aria-pressed", "false");
  await trees.click();
  await expect(trees).toHaveAttribute("aria-pressed", "true");

  const names = Object.keys(registry) as (keyof typeof registry)[];
  const open = page.getByRole("button", { name: names.length + " 处实景" });
  await open.click();
  const list = page.locator("#scenes");
  const rows = list.getByRole("button");
  await expect(rows).toHaveCount(names.length);
  expect((await rows.allTextContents()).sort()).toEqual([...names].sort());
  await page.screenshot({ path: info.outputPath("directory.png") });
  const category = page.getByLabel("场景类别");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await category.selectOption("体育场馆");
  await expect(rows).toHaveText([
    "演武场",
    "明培体育馆",
    "王清明游泳馆",
    "上弦场",
    "思源谷 · 水上训练基地",
  ]);
  await search.fill("海韵");
  await expect(page.locator("#results")).toContainText("未找到实景");
  await category.selectOption("教学与文化");
  await expect(rows).toHaveCount(2);
  await category.selectOption("");
  await search.clear();

  async function checkShot(name: keyof typeof registry, expected?: number) {
    const link = page.getByRole("link", { name: /游戏取景/ });
    await expect(page.locator("#name")).toHaveText(name);
    const url = new URL((await link.getAttribute("href"))!, page.url());
    expect(url.searchParams.get("place")).toBe(name);
    const angle = Number(url.searchParams.get("angle"));
    if (expected) expect(angle).toBe(expected);
    const shot = registry[name][angle - 1]!;
    await expect(page.locator("#angle")).toHaveText(
      "机位 " + angle + " / " + registry[name].length,
    );
    const bearing = Math.atan2(shot[0]! - shot[3]!, shot[2]! - shot[5]!);
    const actual = await page
      .locator("#north svg")
      .evaluate((svg) => parseFloat((svg as SVGElement).style.transform.slice(7)));
    expect(actual, name).toBeCloseTo(bearing, 4);
  }

  for (const name of names) {
    await list.getByRole("button", { name, exact: true }).click();
    await checkShot(
      name,
      name === "思源谷 · 水上训练基地" ? 4 : name === "艺术学院" ? 1 : undefined,
    );
    await open.click();
  }
  await search.fill("海韵园一期");
  await search.press("Enter");
  await expect(page.locator("#directory")).toBeHidden();
  await checkShot("海韵园一期教学与实验楼群", 2);
  await page.locator("#next").click();
  await checkShot("海韵园一期教学与实验楼群", 3);
  await page.locator("#previous").click();
  await checkShot("海韵园一期教学与实验楼群", 2);
  expect(errors).toEqual([]);
});

test.describe("touch scene directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 760 } });
  test("browse without a keyboard, select the statue with a single tap and search on demand", async ({
    page,
  }) => {
    await page.goto("/campus.html?mode=sandbox");
    const open = page.locator("#browse");
    const search = page.getByRole("searchbox");
    await open.tap();
    await expect(search).toBeVisible();
    await expect(search).not.toBeFocused();
    await page.getByRole("button", { name: "陈嘉庚铜像", exact: true }).tap();
    await expect(page.locator("#directory")).toBeHidden();
    await expect(page.locator("#name")).toHaveText("陈嘉庚铜像");
    await open.tap();
    await search.tap();
    await expect(search).toBeFocused();
    await search.fill("鲁迅广场");
    await search.press("Enter");
    await expect(page.locator("#name")).toHaveText("鲁迅广场");
  });
});

test("landmark projections and labelled AI references switch on desktop", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/campus.html");
  await page.locator("#places").selectOption("songen");
  await page.locator("#sheet").click();
  const image = page.locator("#picture");
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", "/assets/projection-songen.webp");
  await page.locator("#seedream").click();
  await expect(image).toHaveAttribute("src", "/assets/seedream-songen.webp");
  await expect.poll(() => image.evaluate((img) => (img as HTMLImageElement).complete)).toBe(true);
  const loaded = await image.evaluate((img) => (img as HTMLImageElement).naturalWidth > 0);
  if (loaded) {
    await expect(image).toBeVisible();
    await expect(page.locator("#caption")).toContainText("即梦 AI 生成，仅供造型辅助参考");
  } else {
    await expect(image).toBeHidden();
    await expect(page.locator("#caption")).toContainText("暂未提供");
  }
  await page.screenshot({ path: info.outputPath("reference-desktop.png") });
  await page.locator("#blender").click();
  await expect(image).toHaveAttribute("src", "/assets/projection-songen.webp");
  await expect(image).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#browse").click();
  await page.getByRole("searchbox").fill("海韵");
  const results = page.locator("#scenes").getByRole("button");
  await expect(results).toHaveCount(
    Object.keys(registry).filter((name) => name.includes("海韵")).length,
  );
  await expect(results.filter({ hasText: "海韵北区住宅门" })).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("directory-desktop.png") });
  await page.getByRole("button", { name: "关闭实景索引" }).click();
  await expect(page.locator("#directory")).toBeHidden();
  await expect(page.locator("#name")).toHaveText("颂恩楼");
});
