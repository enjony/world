import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test("keyboard layers enter the switches and return focus to the opener", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("/sky-view?prefetch=0");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  const layers = page.locator("#map-layers"),
    share = page.locator("#share-view");
  await layers.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#names-layer")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#trees-layer")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(layers).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator("#view-link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#link-text")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(layers).toBeFocused();
  await share.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#link-text")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(share).toBeFocused();
  await expect(page.locator("body")).toHaveAttribute("data-panel", "map");
});
