import { expect, test } from "@playwright/test";
import { photoKey, saveKey } from "../src/progress";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test("a pending sandbox choice survives the first walk, photo and map return", async ({ page }) => {
  const parts = /\/assets\/parcels-.*\.bin$/;
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(parts, async (route) => {
    await wait;
    await route.continue();
  });
  const body = page.locator("body"),
    world = page.locator("#world");
  const progress = () =>
    page.evaluate(
      ([save, photo]) => [localStorage.getItem(save!), localStorage.getItem(photo!)],
      [saveKey, photoKey("A3")],
    );
  try {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            document.documentElement.dataset.copied = text;
          },
        },
      }),
    );
    await page.goto("/sky-view?mode=whitebox&site=A3&prefetch=0");
    await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
    await Promise.all([page.waitForRequest(parts), page.locator("#color-model").tap()]);
    await expect(body).toHaveAttribute("data-map-ready", "loading");
    await expect(page.locator("#color-model")).toHaveAttribute("aria-busy", "true");
    await page.locator("#share-view").tap();
    await expect(page.locator("#notice")).toContainText("请等地图载入");
    expect(await page.locator("html").getAttribute("data-copied")).toBeNull();
    await page.locator("#visit-site").tap();
    await expect(body).toHaveAttribute("data-panel", "walk", { timeout: 32000 });
    const delivered = page.waitForResponse(parts);
    release();
    expect((await delivered).ok()).toBe(true);
    await page.locator("#touch .shutter").tap();
    await expect(body).toHaveAttribute("data-photos", "1");
    await expect(world).toHaveAttribute("data-model", "walk");
    expect(new URL(page.url()).pathname).toBe("/");
    const saved = await progress();
    expect(saved.every(Boolean)).toBe(true);
    await page.locator("#mapButton").tap();
    await expect(body).toHaveAttribute("data-map-ready", "yes");
    await expect(world).toHaveAttribute("data-model", "sandbox");
    await expect(page.locator(".map-display [aria-busy=true]")).toHaveCount(0);
    await page.locator("#share-view").tap();
    await expect(page.locator("html")).toHaveAttribute("data-copied", /mode=sandbox/);
    expect(new URL(page.url()).searchParams.get("mode")).toBe("sandbox");
    expect(await progress()).toEqual(saved);
  } finally {
    release();
  }
});
