import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

for (const mode of ["whitebox", "sandbox"])
  test("collapse an empty search without leaving the " + mode + " campus", async ({ page }) => {
    await page.goto("/sky-view?mode=" + mode + "&prefetch=0");
    const body = page.locator("body");
    await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
    const search = page.getByRole("searchbox");
    const close = page.getByRole("button", { name: "收起搜索结果" });
    const pose = () =>
      body.evaluate((el) => [
        location.href,
        el.dataset.zoom,
        el.dataset.turn,
        el.dataset.elevation,
        el.dataset.panel,
      ]);
    const original = await pose();
    await search.fill("A99");
    await expect(page.locator("#results")).toHaveText("没有匹配地点");
    await expect(close).toBeInViewport({ ratio: 1 });
    await close.tap();
    await expect(page.locator("#results")).toBeHidden();
    await expect(page.locator(".map-display [aria-pressed=true]")).toBeFocused();
    await expect(page.locator(".resume")).toBeVisible();
    await expect(page.locator("#share-view")).toBeVisible();
    expect(await pose()).toEqual(original);
    await search.tap();
    await expect(search).toHaveValue("A99");
    await search.fill("A3");
    await close.tap();
    await search.tap();
    await expect(page.locator("#results [data-place=A3]")).toBeInViewport({ ratio: 1 });
    expect(await pose()).toEqual(original);
  });

test("Tab leaves mobile search and exposes the model, share and return controls", async ({
  page,
}) => {
  await page.goto("/sky-view?prefetch=0");
  const search = page.getByRole("searchbox");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await search.fill("A3");
  await expect(page.locator(".resume")).toBeHidden();
  for (const name of ["preview", "place", "guide"]) {
    await page.keyboard.press("Tab");
    await expect(page.locator("#results [data-" + name + "=A3]")).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-action=locate]")).toBeFocused();
  for (const selector of ["#white-model", "#color-model", "#share-view", ".resume"]) {
    await expect(page.locator(selector)).toBeVisible();
  }
  await expect(page.locator("#results")).toBeHidden();
  await search.focus();
  await expect(page.locator("#results [data-preview=A3]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#white-model")).toBeFocused();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
  await expect(search).toHaveValue("A3");
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).toHaveAttribute("data-panel", "walk", { timeout: 32000 });
});
