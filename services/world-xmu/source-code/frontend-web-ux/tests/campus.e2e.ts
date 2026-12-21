import { expect, test } from "@playwright/test";

test("campus inspection preserves the view and identifies real OSM buildings", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/campus.html");
  const canvas = page.locator("#viewer");
  const places = page.getByRole("combobox", { name: "重点建筑" });
  await expect(places).toBeEnabled();
  await expect(page.locator("#count")).toContainText("224");
  await expect(page.locator("#white")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: info.outputPath("overview.png") });

  await page.getByRole("button", { name: "垂直俯视" }).click();
  const north = page.locator("#north svg");
  const before = await north.getAttribute("style");
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y + 70, { steps: 5 });
  await page.mouse.up();
  expect(await north.getAttribute("style")).not.toEqual(before);
  await expect(page.locator("#detail")).toBeHidden();

  await places.selectOption("songen");
  await expect(page.locator("#osm")).toHaveText("156122776");
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail")).toBeHidden();
  await page.mouse.click(x, y);
  await expect(page.locator("#name")).toHaveText("颂恩楼");
  await expect(page.locator("#height")).toContainText("13 m");
  await expect(page.locator("#source")).toHaveText("OpenStreetMap");
  await page.locator("#sheet").click();
  await expect(page.getByRole("dialog")).toContainText("Blender 正交三视图");
  await expect
    .poll(() => page.locator("#picture").evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail")).toBeVisible();

  const scale = await page.locator("#scale").textContent();
  await page.locator("#color").click();
  await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true");
  expect(await page.locator("#scale").textContent()).toBe(scale);
  await expect(page.locator("#osm")).toHaveText("156122776");
  await page.screenshot({ path: info.outputPath("songen-color.png") });
  await page.locator("#white").click();
  await page.locator("#overview").click();
  await expect(page.locator("#detail")).toBeHidden();
  await expect(page.getByRole("link", { name: /返回游戏/ })).toHaveAttribute("href", "/");
  expect(errors).toEqual([]);
});
