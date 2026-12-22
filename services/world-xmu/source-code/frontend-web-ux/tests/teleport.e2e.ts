import { stored } from "./local-progress";
import { expect, test, type Page } from "@playwright/test";
import { distance, stops, type Point } from "../src/pages/home/game";
import { centerOfMap, mapScale } from "../src/pages/home/atlas";
import { spawn, waterHeight } from "../src/pages/home/geography";
import { dockOrigin, dockHeading, dockHeight } from "../src/pages/home/training-dock";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  await expect(page.locator("#save")).toBeEnabled();
});

async function pick(page: Page, map: "atlas" | "compact", point: Point, preview?: string) {
  const canvas = page.locator("#" + map);
  const rect = (await canvas.boundingBox())!;
  const border = await canvas.evaluate((c) => c.clientLeft);
  const xy: [number, number] = [
    rect.x +
      rect.width / 2 +
      ((point.x - centerOfMap.x) * mapScale * (rect.width - 2 * border)) / 620,
    rect.y +
      rect.height / 2 +
      ((point.z - centerOfMap.z) * mapScale * (rect.height - 2 * border)) / 520,
  ];
  if (preview) {
    await page.mouse.move(...xy);
    await expect(page.locator("#travelPreview")).toContainText(preview);
  }
  await page.mouse.click(...xy);
}

test("hover identifies a landmark before travel and running restores the chase camera", async ({
  page,
}) => {
  await page.keyboard.press("Escape");
  await pick(page, "atlas", stops[4]!, "传送到世茂双子塔");
  await expect(page.locator("#location")).toHaveText("世茂双子塔");
  expect(await page.evaluate(() => window.game.pitch)).toBeLessThan(-0.4);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  // Running speed varies with the direction of the waterfront slope.
  await page.waitForFunction(() => window.game.speed > 8 && window.game.pitch === 0.025);
  expect(await page.evaluate(() => window.game.speed)).toBeLessThanOrEqual(10.7 + 1e-6);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
});

test("a scaled map moves to arbitrary land, skips solid interiors and rejects open sea", async ({
  page,
}) => {
  const before = await page.evaluate(() => window.game.snapshot());
  await page.keyboard.press("Escape");
  await pick(page, "atlas", { x: -1230, z: 470 });
  await expect(page.locator("#mapHint")).toContainText("没有安全落点");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  const field = { x: -734, z: 142 };
  await pick(page, "atlas", field);
  await expect(page.locator("#menu")).toBeHidden();
  const state = await page.evaluate(() => window.game.snapshot());
  expect(distance(state.player, field)).toBeLessThan(3);
  expect(state.car).toEqual(spawn.car);
  for (const target of [
    { x: -633, z: -247 },
    { x: -722, z: -7 },
  ]) {
    await page.keyboard.press("m");
    await pick(page, "compact", target);
    await expect(page.locator("#compact")).toBeHidden();
    const after = await page.evaluate(() => {
      const g = window.game;
      return { player: g.player, solid: g.solid(g.player.x, g.player.z, 0.34) };
    });
    expect(after.solid).toBe(false);
    expect(distance(after.player, target)).toBeGreaterThan(4);
    expect(distance(after.player, target)).toBeLessThan(85);
  }
  await page.keyboard.press("Escape");
  await page.locator("#parked").click();
  await expect(page.locator("#enter")).toBeVisible();
});

const center = "水上运动中心";

async function checkPontoon(page: Page) {
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-watersports", "ready", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-travel", "walk");
  const state = await page.evaluate(() => window.game.snapshot());
  expect(state.player).toEqual({ ...dockOrigin, yaw: dockHeading });
  expect(state.view).toBe(dockHeading);
  await page.screenshot({ path: test.info().outputPath("pontoon.jpg"), quality: 94 });
  return state;
}

test(`all ${stops.length} landmarks are reachable and revisitable from the travel list`, async ({
  page,
}) => {
  for (const [i, place] of [...stops, stops[1]!].entries()) {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "传送到" + place.name, exact: true }).click();
    await expect(page.locator("#menu")).toBeHidden();
    await expect(page.locator("#location")).toHaveText(place.name);
    if (place.name === center) await checkPontoon(page);
    await expect(page.locator("#count")).toHaveText(
      Math.min(i + 1, stops.length) + " / " + stops.length,
    );
    expect(
      await page.evaluate(() => {
        const g = window.game;
        return g.driving || g.solid(g.player.x, g.player.z, 0.34);
      }),
    ).toBe(false);
  }
  const end = await page.evaluate(() => window.game.snapshot());
  await expect.poll(async () => (await stored(page))?.state).toEqual(end);
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取");
  await expect(page.locator("#hud")).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(end);
});

test.describe("mobile", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("the twentieth stop loads the pontoon on demand and restores the walk", async ({ page }) => {
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-quality", "mobile");
    await page.locator("#pause").tap();
    const entry = page.locator("#places li").nth(19);
    await expect(entry).toContainText("20 " + center);
    expect(await world.getAttribute("data-watersports")).toBeNull();
    const loading = page.waitForResponse("**/assets/watersports.glb");
    await entry.getByRole("button", { name: "传送到" + center }).tap();
    expect((await loading).ok()).toBe(true);
    await expect(page.locator("#location")).toHaveText(center);
    const state = await checkPontoon(page);
    expect(state.visited).toEqual([19]);
    await page.locator("#pause").tap();
    await page.locator("#save").tap();
    await expect(page.locator("#saveStatus")).toContainText("已保存");
    await page.reload();
    await expect(page.locator("#saveStatus")).toContainText("已读取");
    await expect(world).toHaveAttribute("data-watersports", "ready", { timeout: 15000 });
    await expect(page.locator("#hud")).toBeVisible();
    expect(await page.evaluate(() => window.game.snapshot())).toEqual(state);
  });
});

test("the water sports map pin parks the car on the bank with a dry exit", async ({ page }) => {
  await page.keyboard.press("e");
  await page.keyboard.press("Escape");
  await pick(page, "atlas", dockOrigin, "传送到" + center);
  await expect(page.locator("#location")).toHaveText(center);
  await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready", {
    timeout: 15000,
  });
  const { car, driving, visited } = await page.evaluate(() => window.game.snapshot());
  expect(driving).toBe(true);
  expect(visited).toEqual([19]);
  expect(distance(car, dockOrigin)).toBeLessThan(21);
  expect(dockHeight(car.x, car.z)).toBeUndefined();
  expect(waterHeight(car.x, car.z)).toBeUndefined();
  await page.screenshot({ path: test.info().outputPath("bank.jpg"), quality: 94 });
  await page.keyboard.press("e");
  await expect(page.locator("#enter")).toBeVisible();
  const { x, z } = await page.evaluate(() => window.game.player);
  expect(waterHeight(x, z)).toBeUndefined();
  expect(dockHeight(x, z)).toBeUndefined();
});

test("compact map stops a moving car, clears held controls, saves it and leaves space to exit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1030, height: 645 });
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.game.speed > 2);
  await page.keyboard.press("m");
  await pick(page, "compact", stops[1]!);
  await expect(page.locator("#location")).toHaveText("芙蓉湖");
  await expect(page.locator("#compact")).toBeHidden();
  await expect(page.locator("#speed")).toHaveText("0");
  await page.keyboard.up("w");
  const state = await page.evaluate(() => window.game.snapshot());
  expect(state.driving).toBe(true);
  expect(distance(state.car, stops[1]!)).toBeLessThan(12);
  await expect.poll(async () => (await stored(page))?.state).toEqual(state);
  await page.reload();
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(state);
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeHidden();
  await expect(page.locator("#enter")).toBeVisible();
});
