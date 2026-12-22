import { test, expect } from "@playwright/test";

const url = "https://github.com/leikunx/world/issues/new";
for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "desktop", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    });
    test("feedback opens a fresh issue from the same row as the three game tools", async ({
      page,
      context,
    }) => {
      // Intercept only the destination. No account, network post or real issue.
      await context.route(url, (route) =>
        route.fulfill({ contentType: "text/html", body: "<title>New issue</title>" }),
      );
      await page.goto("/");
      const link = page.getByRole("link", { name: "反馈问题" });
      await expect(link).toHaveAttribute("href", url);
      await expect(link).toBeVisible();
      expect(await link.evaluate((a) => getComputedStyle(a).backgroundColor)).toEqual(
        await page.locator("#audio").evaluate((b) => getComputedStyle(b).backgroundColor),
      );
      await expect(page.locator("#save")).toBeEnabled();
      const sizes = touch
        ? [
            [844, 390],
            [440, 790],
            [390, 844],
            [375, 667],
            [360, 800],
            [320, 568],
          ]
        : [[1280, 800]];
      for (const [width, height] of sizes as [number, number][]) {
        await page.setViewportSize({ width, height });
        const boxes = await page.evaluate(() =>
          ["reportIssue", "audio", "center", "pause"].map((id) => {
            const node = document.getElementById(id)!;
            const b = node.getBoundingClientRect();
            const x = b.left + b.width / 2,
              y = b.top + b.height / 2;
            return {
              x,
              y,
              left: b.left,
              right: b.right,
              hit: node.contains(document.elementFromPoint(x, y)),
              width: b.width,
            };
          }),
        );
        let right = await page.locator("#place").evaluate((p) => p.getBoundingClientRect().right);
        for (const box of boxes) {
          expect(box.hit).toBe(true);
          expect(box.width).toBeGreaterThanOrEqual(36);
          expect(box.left).toBeGreaterThan(right);
          expect(box.y).toBeCloseTo(boxes[0]!.y);
          right = box.right;
        }
        expect(boxes[0]!.y).toBeLessThan(80);
        expect(right).toBeGreaterThan(width - 48);
        expect(right).toBeLessThanOrEqual(width);
      }
      const before = await page.evaluate(() => window.game.snapshot());
      const opening = context.waitForEvent("page");
      await (touch ? link.tap() : link.click());
      const issue = await opening;
      await expect(issue).toHaveURL(url);
      expect(await issue.evaluate(() => window.opener === null && document.referrer === "")).toBe(
        true,
      );
      await issue.close();
      await page.bringToFront();
      await expect(page.locator("#hud")).toBeVisible();
      expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
      await page.locator("#pause").click();
      await expect(page.locator("#menu")).toBeVisible();
      await page.locator("#resume").click();
      await expect(page.locator("#menu")).toBeHidden();
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}
