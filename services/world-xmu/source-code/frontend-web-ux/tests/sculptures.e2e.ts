import { expect, test } from "@playwright/test";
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
