import { expect, test } from "@playwright/test";
import registry from "../src/pages/home/reference-views.json" with { type: "json" };

test("雕像直达、两处实拍机位、近景与返回游览", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 360));
  });
  const models = new Set<string>();
  page.on("response", (response) => {
    if (response.ok() && /\/(chen-jiageng|luxun)\.glb$/.test(response.url()))
      models.add(response.url());
  });
  await page.goto("/?quality=high&place=" + encodeURIComponent("鲁迅广场") + "&angle=4");
  await expect(page.locator("#world")).toHaveAttribute("data-monuments", "ready", {
    timeout: 20000,
  });
  expect(models.size).toBe(2);
  await expect(page.locator("#hud")).toBeHidden();
  await expect(page.locator("#caption")).toContainText("4 / " + registry["鲁迅广场"].length);
  for (const [title, name] of [
    ["鲁迅石雕 · 面部", "luxun"],
    ["陈嘉庚铜像 · 面部", "chen-jiageng"],
  ] as const) {
    await page.locator("#placeStudy").selectOption(title);
    await expect(page.locator("#caption")).toContainText(title);
    await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 95 });
  }
  await page.locator("#placeStudy").selectOption("陈嘉庚铜像");
  await page.locator("#backView").click();
  const n = registry["陈嘉庚铜像"].length;
  await expect(page.locator("#caption")).toContainText(n + " / " + n);
  await page.keyboard.press("Escape");
  await expect(page.locator("#hud")).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.locator("#world")).toHaveAttribute("data-pose", "Hover");
  expect(errors).toEqual([]);
});
