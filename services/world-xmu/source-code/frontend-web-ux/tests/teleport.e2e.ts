import { expect, test, type Page } from "@playwright/test";
import { distance, stops, type Point } from "../src/pages/home/game";
import { centerOfMap, mapScale } from "../src/pages/home/atlas";
import { spawn } from "../src/pages/home/geography";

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
  await page.waitForFunction(() => window.game.speed === 10 && window.game.pitch === 0.025);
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

test("all 19 landmarks are reachable and revisitable from the travel list", async ({ page }) => {
  for (const [i, place] of [...stops, stops[1]!].entries()) {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "传送到" + place.name, exact: true }).click();
    await expect(page.locator("#menu")).toBeHidden();
    await expect(page.locator("#location")).toHaveText(place.name);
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
  await expect
    .poll(async () => (await (await page.request.get("/api/save")).json()).state)
    .toEqual(end);
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(end);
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
  await expect
    .poll(async () => (await (await page.request.get("/api/save")).json()).state)
    .toEqual(state);
  await page.reload();
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(state);
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeHidden();
  await expect(page.locator("#enter")).toBeVisible();
});
