import { expect, test } from "@playwright/test";
import { saveKey } from "../src/progress";
import { foyer } from "../src/survey";

for (const legacy of [false, true]) {
  test(
    "A3 recovers a " + (legacy ? "save" : "link") + " behind reception and leaves through the door",
    async ({ context, page, baseURL }) => {
      const original = JSON.stringify({
        campus: 377510,
        version: 1,
        evening: true,
        position: { x: 0, z: -9, yaw: 0.23, pitch: -0.15, feet: 0, ride: "walk" },
      });
      if (legacy)
        await context.setStorageState({
          cookies: [],
          origins: [{ origin: baseURL!, localStorage: [{ name: saveKey, value: original }] }],
        });
      await page.goto(legacy ? "/?prefetch=0" : "/?x=0&z=-9&yaw=.23&pitch=-.15&prefetch=0");
      const body = page.locator("body");
      await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
      const value = async (name: string) => Number(await body.getAttribute("data-" + name));
      const saved = () => page.evaluate((key) => localStorage.getItem(key), saveKey);
      await expect(page.locator("#location")).toHaveText("百姓大楼门厅");
      expect(await value("door")).toBe(1);
      expect(await value("yaw")).toBeCloseTo(0.23, 2);
      expect(await value("pitch")).toBeCloseTo(-0.15, 2);
      expect(await saved()).toBe(legacy ? original : null);
      expect(await value("z")).toBeGreaterThan(foyer.lobby + 0.4);
      await page.getByRole("button", { name: "视角回正" }).click();
      await page.keyboard.down("w");
      try {
        await expect.poll(() => value("z")).toBeGreaterThan(4.1);
      } finally {
        await page.keyboard.up("w");
      }
      await expect.poll(() => value("door")).toBe(0);
      await page.keyboard.press("m");
      await expect(body).toHaveAttribute("data-panel", "map");
      const updated = JSON.parse((await saved())!);
      expect(updated.position.z).toBeGreaterThan(4.1);
      expect(updated.evening).toBe(legacy);
    },
  );
}

test("tap the A3 compass route, keep an explicit destination and switch back to the exit", async ({
  page,
}) => {
  const body = page.locator("body");
  const mission = page.locator("#mission");
  const exit = page.getByRole("button", { name: "转向正门出口" });
  const pose = () => body.evaluate((b) => [b.dataset.x, b.dataset.z].map(Number));
  const fetched: string[] = [];
  page.on("request", (r) => fetched.push(new URL(r.url()).pathname));
  await page.goto("/?x=-19.4&z=-7.84&yaw=0&pitch=-.1&prefetch=0");
  await expect(body).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
  await expect(exit).toBeVisible();
  const initial = await pose();
  expect(initial).toEqual([-19.4, -7.84]);
  await expect(page.locator("#objective")).toContainText(/正门出口\s+23 m/);
  // The compass draws the aisle and short turn without running the outdoor pathfinder.
  const colours = async () =>
    page.locator("#radar").evaluate((node: HTMLCanvasElement) => {
      const pixels = node.getContext("2d")!.getImageData(0, 0, 256, 256).data;
      let corridor = 0,
        route = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === 71 && pixels[i + 1] === 131 && pixels[i + 2] === 133) corridor++;
        if (pixels[i]! > 236 && pixels[i + 1]! > 185 && pixels[i + 2]! < 128) route++;
      }
      return { corridor, route };
    });
  const indoor = await colours();
  expect(indoor.corridor).toBeGreaterThan(1300);
  expect(indoor.route).toBeGreaterThan(100);
  await exit.click();
  await expect(body).toHaveAttribute("data-yaw", "-1.634");
  await expect(body).toHaveAttribute("data-pitch", "0.000");
  expect(await pose()).toEqual(initial);
  expect(fetched.some((p) => p.includes("/footpath-"))).toBe(false);
  await page.getByRole("button", { name: "校园地图", exact: true }).first().click();
  await page.getByRole("searchbox").fill("双湖步桥");
  await page.getByRole("button", { name: "步行至双湖步桥" }).click();
  await page.locator("#route-start").click();
  await expect(body).toHaveAttribute("data-guiding", "bridge");
  await expect(mission).toHaveAccessibleName("查看前往双湖步桥的路线");
  await expect(exit).toHaveCount(0);
  expect((await colours()).corridor).toBeGreaterThan(1300);
  expect(fetched.some((p) => p.includes("/footpath-"))).toBe(true);
  await page.keyboard.press("m");
  await page.getByRole("button", { name: "结束路线" }).click();
  await page.keyboard.press("m");
  await expect(exit).toBeVisible();
  expect(await pose()).toEqual(initial);
  await exit.click();
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => (await pose())[0]!, { intervals: [48] }).toBeGreaterThan(-0.81);
  } finally {
    await page.keyboard.up("w");
  }
  await expect(page.locator("#objective")).toContainText(/正门出口\s+[34] m/);
  await exit.click();
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => (await pose())[1]!).toBeGreaterThan(0);
  } finally {
    await page.keyboard.up("w");
  }
  await expect(exit).toHaveCount(0);
  await expect(mission).toHaveAccessibleName("查看陈嘉庚像取景点");
  expect((await colours()).corridor).toBeLessThan(200);
});

test.describe("A3 touch compass", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("indoor controls leave room for both hands across rotations", async ({ page }) => {
    await page.goto("/?x=17.2&z=-6.62&yaw=0&pitch=0&prefetch=0");
    const exit = page.getByRole("button", { name: "转向正门出口" });
    await expect(exit).toBeVisible({ timeout: 32000 });
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [320, 450],
      [480, 320],
      [568, 270],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(exit).toBeInViewport();
      expect(
        await exit.evaluate((node) => {
          const e = node.getBoundingClientRect();
          return (
            node.scrollWidth <= node.clientWidth &&
            ["#joy", ".travel-actions"].every((selector) => {
              const q = document.querySelector(selector)!.getBoundingClientRect();
              return (
                q.right <= e.left || q.left >= e.right || q.bottom <= e.top || q.top >= e.bottom
              );
            })
          );
        }),
      ).toBe(true);
      await exit.tap();
      await expect(page.locator("body")).toHaveAttribute("data-yaw", "1.571");
      await expect(page.locator("body")).toHaveAttribute("data-x", "17.20");
    }
  });
});
