import { expect, test, type Locator } from "@playwright/test";

async function checkMobileBuffer(canvas: Locator) {
  const size = await canvas.evaluate((c: HTMLCanvasElement) => ({
    pixels: c.width * c.height,
    ratio: c.width / c.clientWidth,
    antialias: c.getContext("webgl2")?.getContextAttributes()?.antialias,
  }));
  expect(size.antialias).toBe(false);
  expect(size.pixels).toBeGreaterThan(0);
  expect(size.pixels).toBeLessThan(822000);
  expect(size.ratio).toBeLessThan(1.35);
}

test.describe("narrow desktop with no device override", () => {
  test.use({
    viewport: { width: 580, height: 820 },
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15",
  });

  test("game and viewer both select high quality", async ({ page }) => {
    await page.goto("/");
    const game = page.locator("#world");
    await expect(game).toHaveAttribute("data-quality", "high");
    await expect(game).toHaveAttribute("data-materials", "ready", { timeout: 15000 });
    await expect(game).toHaveAttribute("data-cascades", "3");
    await expect(game).toHaveAttribute("data-ao", "on");
    await expect(game).toHaveAttribute("data-ssr", "on");

    await page.goto("/campus.html");
    await expect(page.locator("#places")).toBeEnabled();
    const viewer = page.locator("#viewer");
    await expect(viewer).toHaveAttribute("data-quality", "high");
    const expected = await viewer.evaluate((canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext("webgl2")!;
      return Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    });
    await expect(viewer).toHaveAttribute("data-shadow-size", String(expected));
  });
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1",
  });

  test("game skips desktop assets and the full sandbox stays lightweight in landscape", async ({
    page,
  }) => {
    const resources: string[] = [];
    page.on("request", (request) => resources.push(new URL(request.url()).pathname));
    await page.goto("/");
    const game = page.locator("#world");
    await expect(game).toHaveAttribute("data-quality", "mobile");
    await expect(game).toHaveAttribute("data-ao", "off");
    await expect(game).toHaveAttribute("data-ssr", "off");
    await checkMobileBuffer(game);
    await expect(page.locator("#target")).toBeVisible();
    const target = await page.locator("#target").boundingBox();
    const actions = await page.locator("#actions").boundingBox();
    expect(actions!.y + actions!.height).toBeLessThanOrEqual(target!.y);
    await page.locator("#enter").tap();
    await expect(page.locator("#gas")).toBeVisible();
    expect(resources.filter((path) => /\/materials\/|\/desktop[.-]/.test(path))).toEqual([]);

    await page.goto("/campus.html?mode=sandbox&quality=high");
    await expect(page.locator("#color")).toHaveAttribute("aria-pressed", "true", {
      timeout: 15000,
    });
    const viewer = page.locator("#viewer");
    await expect(viewer).toHaveAttribute("data-quality", "mobile");
    await expect(viewer).toHaveAttribute("data-shadow-size", "1024");
    await checkMobileBuffer(viewer);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect
      .poll(() => viewer.evaluate((c: HTMLCanvasElement) => c.width > c.height))
      .toBe(true);
    await checkMobileBuffer(viewer);
    await page.locator("#white").tap();
    await expect(page.locator("#white")).toHaveAttribute("aria-pressed", "true");
  });
});
