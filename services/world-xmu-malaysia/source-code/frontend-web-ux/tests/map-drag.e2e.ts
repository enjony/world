import { expect, test } from "@playwright/test";
import { saveKey } from "../src/progress";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

for (const mode of ["pan", "orbit"])
  test(
    mode + " drag returning to its origin cannot inspect or trigger double-tap travel",
    async ({ page, context }) => {
      await page.goto("/sky-view?site=A3&labels=0&prefetch=0");
      const body = page.locator("body"),
        card = page.locator("#inspection");
      await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      await page.locator("#unselect").tap();
      await page.locator("#" + mode + "-drag").tap();
      const input = await context.newCDPSession(page);
      const drag = async (y: number) => {
        for (const [i, x] of [195, 228, 262, 228, 195].entries()) {
          await input.send("Input.dispatchTouchEvent", {
            type: i ? "touchMove" : "touchStart",
            touchPoints: [{ id: 1, x, y }],
          });
        }
        await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      const save = () => page.evaluate((k) => localStorage.getItem(k), saveKey);
      const initial = await save();
      // The roof opens details on a genuine tap. Returning over it while
      // dragging must leave the map controls available.
      await drag(378);
      await expect(card).toBeHidden();
      await page.touchscreen.tap(195, 378);
      await expect(card).toBeVisible();
      await page.locator("#unselect").tap();
      // One tap on the plaza after a drag must leave the saved walk alone.
      await drag(612);
      await page.touchscreen.tap(195, 612);
      await expect(page.locator("#loading")).toBeHidden();
      await expect(body).toHaveAttribute("data-panel", "map");
      expect(await save()).toBe(initial);
      // Two deliberate taps still travel to a nearby point on the plaza.
      await page.touchscreen.tap(165, 612);
      await page.touchscreen.tap(165, 612);
      await expect(body).toHaveAttribute("data-panel", "walk", { timeout: 32000 });
      await expect.poll(save).not.toBe(initial);
    },
  );
