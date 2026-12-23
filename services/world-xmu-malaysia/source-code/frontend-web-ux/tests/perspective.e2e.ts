import { expect, test, type Page } from "@playwright/test";
import { saveKey, viewKey } from "../src/progress";

const ready = async (page: Page, url = "/?prefetch=0") => {
  await page.goto(url);
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 40000 });
};
const assets = (page: Page, prefix: string) =>
  page.evaluate(
    (prefix) =>
      performance
        .getEntriesByType("resource")
        .filter((r) =>
          r.name
            .split("/")
            .at(-1)
            ?.startsWith(prefix + "-"),
        )
        .map((r) => (r as PerformanceResourceTiming).transferSize),
    prefix,
  );
const pose = (page: Page) =>
  page.evaluate(() => {
    const { x, z, y, yaw, pitch, ride } = document.body.dataset;
    return { x, z, y, yaw, pitch, ride };
  });
const view = (page: Page, name: "first" | "third" | "map") =>
  expect(page.locator("#world")).toHaveAttribute("data-camera", name);
const read = (page: Page, key: string) => page.evaluate((key) => localStorage.getItem(key), key);

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test("V reveals the traveller on demand, keeps footing and switches the map independently", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await ready(page, "/?place=statue&prefetch=0");
  await view(page, "first");
  await expect(page.locator("#vehicle")).toBeHidden();
  for (const name of ["traveller", "moving-parts", "bicycle", "feedback"])
    expect(await assets(page, name)).toEqual([]);
  const first = await pose(page);
  await page.keyboard.down("v");
  await view(page, "third");
  await page.keyboard.down("v");
  await page.keyboard.up("v");
  await view(page, "third");
  expect(await pose(page)).toEqual(first);
  expect(await read(page, saveKey)).toBeNull();
  expect(await read(page, viewKey)).toBe("third");
  await expect(page).toHaveURL(/place=statue/);
  expect(await assets(page, "traveller")).toHaveLength(1);
  expect(await assets(page, "bicycle")).toHaveLength(0);
  await page.keyboard.press("c");
  await expect(page.locator("body")).toHaveAttribute("data-photos", "1");
  await view(page, "third");
  await page.keyboard.press("m");
  await view(page, "map");
  const before = await page.locator("body").getAttribute("data-elevation");
  await page.keyboard.press("v");
  await expect.poll(() => page.locator("body").getAttribute("data-elevation")).not.toBe(before);
  await page.keyboard.press("m");
  await view(page, "third");
  expect(await pose(page)).toEqual(first);
  await page.reload();
  await view(page, "third");
  expect(await assets(page, "traveller")).toEqual([0]);
  await page.getByRole("button", { name: "切换到第一人称" }).click();
  await view(page, "first");
  expect(await read(page, viewKey)).toBe("first");
  await page.reload();
  await view(page, "first");
  expect(await assets(page, "traveller")).toEqual([]);
});

test("ride, reverse and fly through live camera changes with ground speed, then restore a flight", async ({
  page,
}) => {
  await ready(page);
  const k = page.keyboard;
  await k.press("e");
  const speed = page.locator("#speed");
  await expect(speed).toBeVisible();
  await expect(speed).toHaveText("0");
  await k.down("w");
  await expect(speed).toHaveText("37");
  const z = Number((await pose(page)).z);
  await k.press("v");
  await view(page, "third");
  await expect(speed).toHaveText("37");
  await expect.poll(async () => Number((await pose(page)).z)).toBeLessThan(z - 1);
  await k.down("Shift");
  await expect(speed).toHaveText("61");
  await k.up("Shift");
  await k.up("w");
  await expect(speed).toHaveText("0");
  await k.down("s");
  await expect(page.locator("#reverse")).toBeVisible();
  await k.up("s");
  await expect(page.locator("#reverse")).toBeHidden();
  await k.press("f");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
  await expect(page.locator("#height")).toContainText("22 m");
  await expect(speed).toHaveText("0");
  await k.down("w");
  await expect(speed).toHaveText("79");
  await k.press("v");
  await view(page, "first");
  await k.up("w");
  await expect(speed).toHaveText("0");
  await k.press("v");
  await view(page, "third");
  await page.locator("[data-action=pause]").click();
  const paused = await pose(page);
  await page.reload();
  await view(page, "third");
  await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
  expect(await pose(page)).toEqual(paused);
  await expect(speed).toHaveText("0");
});

test("a saved chase does not download on the whitebox, and walking still works when its chunk is offline", async ({
  page,
}) => {
  await ready(page);
  await page.keyboard.press("v");
  await view(page, "third");
  await ready(page, "/sky-view?prefetch=0");
  await view(page, "map");
  expect(await assets(page, "traveller")).toEqual([]);
  await page.route(/\/traveller-.*\.js$/, (r) => r.abort());
  await page.getByRole("button", { name: "返回漫游" }).click();
  await view(page, "first");
  await expect(page.getByRole("button", { name: "切换到第三人称" })).toBeVisible();
  await page.keyboard.down("w");
  await expect.poll(async () => Number((await pose(page)).z)).toBeLessThan(114);
  await page.keyboard.up("w");
});

test.describe("mobile perspective", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("toggle with the second thumb while moving, then slide from climb to descent", async ({
    page,
    context,
  }) => {
    await ready(page);
    await page.locator("#touch [data-action=bike]").tap();
    const client = await context.newCDPSession(page);
    async function point(selector: string, id: number, percent = 0.5) {
      const b = (await page.locator(selector).boundingBox())!;
      return { id, x: b.x + b.width / 2, y: b.y + b.height * percent };
    }
    const stick = await point("#joy", 1, 0.16);
    const toggle = await point("#perspective", 2);
    const send = (
      type: "touchStart" | "touchEnd" | "touchMove",
      ...touchPoints: (typeof stick)[]
    ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", stick);
    await expect.poll(async () => Number((await pose(page)).z)).toBeLessThan(114);
    await send("touchStart", stick, toggle);
    await send("touchEnd", toggle);
    await view(page, "third");
    const z = Number((await pose(page)).z);
    await expect.poll(async () => Number((await pose(page)).z)).toBeLessThan(z - 1);
    await send("touchEnd");
    await expect(page.locator("#speed")).toHaveText("0");
    await page.locator("#touch [data-action=fly]").tap();
    await expect(page.locator("body")).toHaveAttribute("data-ride", "fly");
    await expect(page.locator("#height")).toHaveText("22 m");
    const up = await point('[data-lift="1"]', 3),
      down = await point('[data-lift="-1"]', 3);
    const y = Number((await pose(page)).y);
    await send("touchStart", up);
    await expect.poll(async () => Number((await pose(page)).y)).toBeGreaterThan(y + 2);
    await send("touchMove", down);
    await expect.poll(async () => Number((await pose(page)).y)).toBeLessThan(y);
    await send("touchEnd");
    for (const [width, height] of [
      [320, 450],
      [375, 667],
      [568, 320],
      [844, 390],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      const strip = page.locator(".ride-strip");
      await expect(strip).toBeInViewport({ ratio: 0.99 });
      const touches = await strip.evaluate((el) => {
        const a = el.getBoundingClientRect();
        return [".session-tools", ".progress", "#altitude", "#joy", ".travel-actions"].filter(
          (k) => {
            const b = document.querySelector(k)!.getBoundingClientRect();
            return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
          },
        );
      });
      expect(touches, width + "px").toEqual([]);
    }
    await page.locator("#perspective").tap();
    await view(page, "first");
  });
});
