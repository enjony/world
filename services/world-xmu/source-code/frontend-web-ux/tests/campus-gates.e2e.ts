import { expect, test } from "@playwright/test";
import { gates } from "../src/pages/home/gates";

test("校门索引按名称、别名和片区检索，逐门定位并连接对应漫游入口", async ({ page }, info) => {
  test.setTimeout(90_000);
  expect(new Set(gates.map((g) => g.id)).size).toBe(gates.length);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/campus.html");
  const browse = page.getByRole("button", { name: "校门索引", exact: true });
  await browse.click();
  const rows = page.locator("#gateList").getByRole("button");
  const search = page.getByRole("searchbox", { name: "搜索校门、别名或片区" });
  await expect(search).toBeFocused();
  await expect(rows).toHaveCount(gates.length);
  await page.screenshot({ path: info.outputPath("gate-directory.png") });
  await search.fill("无匹配入口");
  await expect(rows).toHaveCount(0);
  await expect(page.locator("#gateResults")).toContainText("未找到校门");
  await search.fill("南门");
  await expect(rows.first()).toHaveAccessibleName("厦大南门");
  await search.fill("大南门");
  await expect(rows.first()).toHaveAccessibleName("大南校门");
  const first = gates[0]!;
  await search.fill(first.area);
  for (const gate of gates.filter((gate) => gate.area === first.area))
    await expect(
      rows.and(page.getByRole("button", { name: gate.name, exact: true })),
    ).toBeVisible();
  await search.fill(first.name);
  await search.press("Enter");
  await expect(page.locator("#gateDirectory")).toBeHidden();
  await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
  const link = page.getByRole("link", { name: /从此门漫游/ });
  const next = page.getByRole("button", { name: "下一处校门" });
  for (const [i, gate] of gates.entries()) {
    await expect(page.locator("#name")).toHaveText(gate.name);
    await expect(page.locator("#gateMeta")).toContainText(gate.area);
    await expect(page.locator("#gateNote")).toHaveText(gate.note);
    await expect(page.locator("#angle")).toHaveText("校门 " + (i + 1) + " / " + gates.length);
    await expect(page.locator("#topics")).toHaveValue("");
    await expect(page.locator("#places")).toHaveValue("");
    await expect(page.locator("#topicInfo")).toBeHidden();
    const url = new URL(page.url());
    expect(url.searchParams.get("gate")).toBe(gate.id);
    expect(url.searchParams.has("topic")).toBe(false);
    const target = new URL((await link.getAttribute("href"))!, url);
    expect(target.pathname).toBe("/");
    expect(target.searchParams.get("gate")).toBe(gate.id);
    expect(target.searchParams.get("quality")).toBe("high");
    const bearing = await page
      .locator("#north svg")
      .evaluate((el) => parseFloat((el as SVGElement).style.transform.slice(7)));
    expect(Math.cos(bearing - gate.yaw)).toBeCloseTo(1, 6);
    await page.screenshot({ path: info.outputPath("gate-" + gate.id + ".png") });
    await next.click();
  }
  await expect(page.locator("#name")).toHaveText(first.name);
  const popup = page.waitForEvent("popup");
  await link.click();
  const visit = await popup;
  await expect(visit.locator("#caption")).toContainText("1 / 3   " + first.name, {
    timeout: 20_000,
  });
  await expect(visit.locator("#visitGate")).toHaveAttribute("data-gate", first.id);
  await visit.close();
  await page.getByRole("button", { name: "上一处校门" }).click();
  await expect(page.locator("#name")).toHaveText(gates.at(-1)!.name);
  await browse.click();
  await expect(rows).toHaveCount(gates.length);
  await page.keyboard.press("Escape");
  await expect(page.locator("#gateDirectory")).toBeHidden();
  await expect(page.locator("#name")).toHaveText(gates.at(-1)!.name);
  await page.locator("#topics").selectOption("haiyun-gate");
  await expect(page.locator("#topicInfo")).toBeVisible();
  await expect(page.locator("#gateInfo")).toBeHidden();
  await expect(page).not.toHaveURL(/[?&]gate=/);
  await expect(page.locator("#angles")).toBeHidden();
  await expect(page.locator("#photo")).toBeHidden();
  expect(errors).toEqual([]);
});

test("校门直达可复位、切回建筑白模和恢复专题", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1024, height: 640 });
  const gate = gates.at(-1)!;
  await page.goto("/campus.html?gate=" + encodeURIComponent(gate.id) + "&topic=law-ne");
  await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
  await expect(page.locator("#name")).toHaveText(gate.name);
  await expect(page).not.toHaveURL(/topic=/);
  const button = (await page.locator("#gateBrowse").boundingBox())!;
  expect(button.x + button.width).toBeLessThan((await page.locator("#trees").boundingBox())!.x);
  await page.locator("#cutaway").click();
  await page.locator("#north").click();
  await page.getByRole("button", { name: "复位机位" }).click();
  await expect(page.locator("#cutaway")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#white").click();
  await expect(page.locator("#summary")).toBeVisible();
  await expect(page).toHaveURL(/campus\.html$/);
  await page.goto("/campus.html?gate=unknown&topic=law-ne");
  await expect(page.locator("#topics")).toHaveValue("law-ne");
  await expect(page).not.toHaveURL(/[?&]gate=/);
  await expect(page.locator("#gateInfo")).toBeHidden();
});
