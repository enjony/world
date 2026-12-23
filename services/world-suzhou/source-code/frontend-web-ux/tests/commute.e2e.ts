import { expect, test, type Page } from "@playwright/test";
import { ids, offices, relative, type OfficeId } from "../src/commute/offices";
import { delta } from "../src/commute/routes";
import type { Pose } from "../src/geography";

const city = (p: Page) => p.locator("#city");
async function stage(p: Page, at: string, timeout = 18000) {
  await expect(city(p)).toHaveAttribute("data-stage", at, { timeout });
}
const pose = async (p: Page) =>
  JSON.parse((await city(p).getAttribute("data-pose"))!) as Pose & { height: number };
async function choose(p: Page, id: OfficeId) {
  await p.locator("#commute").click();
  await p.locator('[data-to="' + id + '"]').click();
  await stage(p, "board");
}
test("the old town defers the commute, the car is controllable and the map brakes cruise", async ({
  page,
}) => {
  test.setTimeout(55000);
  const errors: string[] = [],
    requests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await page.goto("/?place=canal&prefetch=0");
  await expect(city(page)).toHaveAttribute("data-ready", "true", { timeout: 20000 });
  expect(
    requests.filter((r) =>
      /\/(guide|lobby|campus|tunnel|zhongmeng|residences|travel)-.*\.js/.test(r),
    ),
  ).toEqual([]);
  await choose(page, "ms-25");
  const start = await pose(page);
  expect(start.z).toBeCloseTo(7518, 1);
  expect(requests.filter((r) => /\/(campus|zhongmeng|travel)-.*\.js/.test(r))).toEqual([]);
  await page.keyboard.press("e");
  await stage(page, "drive");
  await page.keyboard.down("w");
  try {
    await expect.poll(async () => start.z - (await pose(page)).z).toBeGreaterThan(3);
  } finally {
    await page.keyboard.up("w");
  }
  await page.keyboard.press("t");
  await expect(page.locator("#trip-action")).toHaveText("暂停巡航");
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#atlas")).toBeHidden();
  await expect(page.locator("#trip-action")).toHaveText("巡航");
  const stopped = await pose(page);
  await page.waitForTimeout(400);
  expect(await pose(page)).toEqual(stopped);
  await page.locator("#trip-action").click();
  await page.keyboard.down("d");
  try {
    await expect(page.locator("#trip-action")).toHaveText("恢复导航");
  } finally {
    await page.keyboard.up("d");
  }
  await page.keyboard.press("r");
  await page.locator("#stop-trip").click();
  await expect(city(page)).not.toHaveAttribute("data-destination", "ms-25");
  expect(errors).toEqual([]);
});

test("a real drive into the covered approach restores underground, never at the water surface", async ({
  page,
}) => {
  test.setTimeout(68000);
  await page.goto("/?place=dushu-south&prefetch=0");
  await stage(page, "origin");
  await choose(page, "ms-26");
  await page.keyboard.press("e");
  await stage(page, "drive");
  await page.keyboard.press("t");
  await expect.poll(async () => (await pose(page)).under, { timeout: 25000 }).toBe(true);
  await page.locator("#trip-action").click();
  await expect(page.locator("#trip-action")).toHaveText("巡航");
  await page.keyboard.press("v");
  await expect(page.locator("#aerial")).not.toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(city(page)).toHaveAttribute("data-ready", "true", { timeout: 19000 });
  const saved = await pose(page);
  expect(saved.under).toBe(true);
  expect(saved.height).toBeLessThan(-6);
  await choose(page, "ms-26");
  expect((await pose(page)).under).toBe(true);
  await page.locator("#trip-action").click();
  await stage(page, "drive");
});
test.describe("touch office visits", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("commute and map actions fit beside the progress counter and touch controls", async ({
    page,
  }) => {
    await page.goto("/?place=yinshanhu&prefetch=0");
    await stage(page, "origin");
    await choose(page, "ms-25");
    await page.locator("#trip-action").tap();
    await stage(page, "drive");
    await page.locator("#trip-action").tap();
    await expect(page.locator("#trip-action")).toHaveText("暂停巡航");
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [432, 824],
      [568, 320],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      const occluded = await page.evaluate(() => {
        const boxes = Array.from(
          document.querySelectorAll(
            "#progress, #commute, #areas, #sky, #aerial, #stick, #rides, #directions",
          ),
        ).map((el) => ({ id: el.id, r: el.getBoundingClientRect() }));
        const errors: string[] = [];
        for (const [index, { id, r }] of boxes.entries()) {
          if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
            errors.push(id);
          for (const b of boxes.slice(index + 1)) {
            if (
              Math.min(r.right, b.r.right) - Math.max(r.left, b.r.left) > 1 &&
              Math.min(r.bottom, b.r.bottom) - Math.max(r.top, b.r.top) > 1
            )
              errors.push(id + " / " + b.id);
          }
        }
        return errors;
      });
      expect(occluded, width + " x " + height).toEqual([]);
    }
    await page.locator("#trip-action").tap();
    await expect(page.locator("#trip-action")).toHaveText("巡航");
  });
  for (const id of ids)
    test(
      id + " walk through the lobby, complete a retry and return to the street",
      async ({ page }) => {
        test.setTimeout(122000);
        const office = offices[id];
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        const action = () => page.locator("#trip-action").tap();
        await page.goto("/?place=" + id + "&prefetch=0");
        await stage(page, "enter");
        await action();
        await stage(page, "desk", 44000);
        const [u, v] = relative(await pose(page), office);
        expect(Math.abs(u)).toBeLessThan(1);
        expect(v).toBeLessThan(-8);
        await page.locator("#car").tap();
        await expect(city(page)).toHaveAttribute("data-travel", "walk");
        await action();
        await stage(page, "seated");
        await expect(page.locator("#stick")).toBeHidden();
        await expect(city(page)).toHaveAttribute("data-work", id + "-ready");
        await expect(page.locator("#trip-action")).toBeEnabled();
        await action();
        await stage(page, "working");
        const answers = page.locator("#trip-action,#trip-other");
        const right = id === "ms-26" ? 1 : 0;
        await answers.nth(1 - right).tap();
        await expect(city(page)).toHaveAttribute("data-work", id + "-retry");
        await answers.nth(right).tap();
        await stage(page, "done");
        await action();
        await stage(page, "exit");
        await action();
        await stage(page, "back", 19000);
        if (id === "ms-25") {
          // Drive to the neighbouring gate, dismount and look directly into the lobby.
          await choose(page, "ms-26");
          await action();
          await stage(page, "drive");
          await action();
          await stage(page, "park", 36000);
          await action();
          await stage(page, "enter");
          await expect
            .poll(async () => Math.abs(delta((await pose(page)).yaw - offices["ms-26"].angle)))
            .toBeLessThan(0.11);
        }
        await page.reload();
        await expect(city(page)).toHaveAttribute("data-ready", "true", { timeout: 20000 });
        await page.locator("#commute").tap();
        await expect(page.locator('[data-to="' + id + '"]')).toContainText("✓");
        expect(errors).toEqual([]);
      },
    );
});

test("five office views stay on the building and return to a walkable door approach", async ({
  page,
}) => {
  test.setTimeout(95000);
  const side = page.getByRole("combobox", { name: "观察方向" });
  const view = page.locator("main canvas");
  const camera = async () => JSON.parse((await view.getAttribute("data-camera"))!);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const id of ids) {
    const o = offices[id];
    await page.goto("/sky-view?place=" + id + "&side=front&prefetch=0");
    await expect(view).toHaveAttribute("data-ready", "true", { timeout: 23000 });
    await expect(view).toHaveAttribute("data-mode", "whitebox");
    await expect(side).toHaveValue("front");
    await expect(side).toBeInViewport();
    for (const [key, offset] of [
      ["front", 0],
      ["back", Math.PI],
      ["left", -Math.PI / 2],
      ["right", Math.PI / 2],
      ["roof", 0],
    ] as const) {
      await side.selectOption(key);
      await expect
        .poll(async () => {
          const { angle, tilt, x, z } = await camera();
          return (
            Math.abs(delta(angle + o.angle - offset)) < 0.001 &&
            x === o.x &&
            z === o.z &&
            tilt > 1.57 === (key === "roof")
          );
        })
        .toBe(true);
      await expect(page.getByRole("button", { name: "定位至" + o.name, exact: true })).toBeHidden();
    }
    await page.locator("#sandbox").click();
    await expect(view).toHaveAttribute("data-mode", "sandbox", { timeout: 15000 });
    await expect(view).toHaveAttribute("data-ready", "true", { timeout: 23000 });
    expect((await camera()).tilt).toBeGreaterThan(1.57);
    await expect(page.locator("#walk")).toHaveAttribute("href", "/?place=" + id + "&prefetch=0");
    await page.locator("#walk").click();
    await stage(page, "enter", 23000);
    const [u, v] = relative(await pose(page), o);
    expect(Math.abs(u)).toBeLessThan(0.1);
    expect(v).toBeGreaterThan(10);
    await expect(page.locator("#sky")).toHaveAttribute("href", new RegExp("place=" + id));
  }
  expect(errors).toEqual([]);
});
