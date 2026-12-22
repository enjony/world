import { expect, test, type Page } from "@playwright/test";
import type { Pose } from "../src/geography";

async function pose(page: Page): Promise<Pose> {
  return JSON.parse((await page.locator("#city").getAttribute("data-pose"))!);
}

test("aerial details are on demand, orbit and zoom leave the walker at the same point", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "script") scripts.push(new URL(r.url()).pathname);
  });
  await page.goto("/?place=canal&prefetch=0");
  const city = page.locator("#city");
  await expect(city).toHaveAttribute("data-pose", /.+/);
  const original = await pose(page);
  await expect(city).toHaveAttribute("data-craft", "ready");
  expect(scripts.filter((s) => /\/(?:skyline|dongbei|garden|map|white)-/.test(s))).toEqual([]);
  await page.keyboard.press("v");
  await expect(city).toHaveAttribute("data-courts", "ready");
  await expect(page.getByRole("button", { name: "回到地面" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const heading = page.locator("#compass svg");
  const direction = await heading.getAttribute("style");
  await page.mouse.move(420, 410);
  await page.mouse.down();
  await page.mouse.move(699, 330, { steps: 5 });
  await page.mouse.up();
  await page.mouse.wheel(0, -173);
  await expect(heading).not.toHaveAttribute("style", direction!);
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-aerial", "false");
  expect(await pose(page)).toEqual(original);
  await page.keyboard.press("v");
  await page.keyboard.press("v");
  expect(scripts.filter((s) => s.includes("/skyline-"))).toHaveLength(1);
  expect(scripts.filter((s) => /\/(?:garden|map|white|dongbei)-/.test(s))).toEqual([]);
});

test("walk into the garden through the gate, then return to the street on foot", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const assets: string[] = [];
  page.on("request", (request) => assets.push(new URL(request.url()).pathname));
  await page.addInitScript(() =>
    localStorage.setItem(
      "world-suzhou:walk:v1",
      JSON.stringify({ x: -357, z: -1153, yaw: -0.066, pitch: -0.018 }),
    ),
  );
  await page.goto("/?prefetch=0");
  const city = page.locator("#city");
  await expect(city).toHaveAttribute("data-craft", "ready", { timeout: 15000 });
  await expect(page.locator("#location")).toHaveText("东北街");
  const start = await pose(page);
  const walk = async (key: string, toNorth: boolean) => {
    await page.keyboard.down("Shift");
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(
        (toNorth) => {
          const { z } = JSON.parse(document.querySelector<HTMLElement>("#city")!.dataset.pose!);
          return toNorth ? z < -1179 : z > -1153.6;
        },
        toNorth,
        { timeout: 14000 },
      );
    } finally {
      await page.keyboard.up(key);
      await page.keyboard.up("Shift");
    }
  };
  await walk("w", true);
  await expect(page.locator("#location")).toHaveText("入园小径");
  expect((await pose(page)).z).toBeLessThan(-1179);
  await walk("s", false);
  await expect(page.locator("#location")).toHaveText("东北街");
  expect(Math.abs((await pose(page)).x - start.x)).toBeLessThan(0.2);
  expect(assets.filter((s) => /\/dongbei-[\w-]{8}\.js$/.test(s))).toHaveLength(1);
  expect(assets.filter((s) => /\/dongbei-plan-[\w-]{8}\.js$/.test(s))).toHaveLength(1);
  expect(assets.filter((s) => /\/(?:street|skyline|map|white|teaware|chinese_)/.test(s))).toEqual(
    [],
  );
});
