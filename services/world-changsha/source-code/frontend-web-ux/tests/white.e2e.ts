import { expect, test } from "@playwright/test";

test("the white model keeps the bridge camera, keyboard zoom and the chosen walk", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/white.html?place=bridge");
  const canvas = page.locator("canvas");
  const width = async () => Number(await canvas.getAttribute("data-view-width"));
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  await expect(page.getByRole("button", { name: "橘子洲大桥", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const initial = await width();
  // The model viewport now excludes the mode selector and attribution bar.
  const viewport = await canvas.evaluate((el) => el.clientWidth / el.clientHeight);
  expect(initial).toBeCloseTo(1510 * 0.84 * viewport);
  await canvas.press("=");
  await expect.poll(width).toBeLessThan(initial);
  await canvas.press("-");
  await expect.poll(width).toBeCloseTo(initial);
  await page.getByRole("button", { name: "太平老街", exact: true }).press("Enter");
  await expect(page).toHaveURL(/white\.html\?place=taiping$/);
  await page.getByRole("link", { name: "进入漫游" }).click();
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  await expect(page.locator("#location")).toHaveText("太平老街");
  await page.locator("#help").click();
  await expect(page.locator("#guide a#white")).toHaveAttribute("href", "/sky-view?place=taiping");
});

test("a failed white model survey retries only its missing band and keeps the selected view", async ({
  page,
}) => {
  const urls: string[] = [];
  let attempts = 0;
  await page.route(/\/assets\/blocks_[0-6]-[a-f0-9]{8}\.bin$/, async (route) => {
    const band = route.request().url().split("/").at(-1)!;
    urls.push(band);
    if (band.startsWith("blocks_3-") && ++attempts === 1)
      await route.fulfill({ status: 503, body: "offline" });
    else await route.continue();
  });
  await page.goto("/white.html?place=island");
  await expect(page.getByRole("status")).toContainText("加载失败");
  await page.getByRole("button", { name: "太平老街", exact: true }).click();
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.locator("canvas")).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  await expect(page.getByRole("status")).toBeHidden();
  await expect(page.getByRole("link", { name: "进入漫游" })).toHaveAttribute(
    "href",
    "/?place=taiping",
  );
  expect(new Set(urls).size).toBe(7);
  expect(attempts).toBe(2);
  expect(urls.length).toBe(8);
});

test("the walkway under the river crossing previews the bridge and preserves the lower save", async ({
  page,
}) => {
  const saved = JSON.stringify({ x: -14, z: -1164, pitch: 0.1, yaw: 0, under: true });
  await page.goto("/favicon.svg");
  await page.evaluate((value) => localStorage.setItem("world-changsha:walk:v1", value), saved);
  await page.goto("/?prefetch=0");
  await expect(page.locator("#location")).toHaveText("桥下步道", { timeout: 15_000 });
  await page.locator("#help").click();
  await page.locator("#guide a#white").click();
  await expect(page.getByRole("button", { name: "橘子洲大桥", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("link", { name: "进入漫游" })).toHaveAttribute(
    "href",
    "/?place=bridge&prefetch=0",
  );
  expect(await page.evaluate(() => localStorage.getItem("world-changsha:walk:v1"))).toBe(saved);
});
