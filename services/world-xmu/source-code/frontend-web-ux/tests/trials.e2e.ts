import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { stored, seedSave } from "./local-progress";

declare global {
  interface Window {
    game: Game;
  }
}
const recordKey = "world-xmu:trial:v1:track";
async function start(page: Page, id: string) {
  await expect(page.locator("#trialPanel")).toHaveAttribute("data-phase", "choose", {
    timeout: 20000,
  });
  await page.locator('[data-course="' + id + '"]').click();
  await page.locator("#trialStart").click();
  await expect(page.locator("body")).toHaveAttribute("data-trial", id, { timeout: 15000 });
  await expect(page.locator("#trialChrono")).toHaveText("0.00");
}
test("open on demand, earn a sprint record, retry and keep exploring", async ({ page }) => {
  test.setTimeout(50000);
  const files: string[] = [];
  page.on("request", (r) => files.push(new URL(r.url()).pathname));
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  expect(files.filter((s) => s.includes("/trial"))).toEqual([]);
  await page.keyboard.press("r");
  await start(page, "track");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await expect(page.locator("#trialProgress")).toContainText("1/5", { timeout: 7000 });
  await page.keyboard.press("Escape");
  await expect(page.locator("#trialResume")).toBeVisible();
  const clock = page.locator("#trialChrono"),
    value = await clock.textContent();
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  expect(await clock.textContent()).toBe(value);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await page.locator("#trialResume").click();
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await expect(page.locator("#trialTime")).toBeVisible({ timeout: 22000 });
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await expect(page.locator("#trialProgress")).toContainText("5/5");
  await expect(page.locator(".trialSplits li")).toHaveCount(5);
  const record = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), recordKey);
  expect(record.centers).toBe(3);
  expect(record.splits).toHaveLength(5);
  expect(record.splits[4]).toBe(record.time);
  expect(record.time).toBeGreaterThan(10000);
  expect(record.time).toBeLessThan(12500);
  await page.keyboard.press("r");
  await expect(clock).toHaveText("0.00");
  await page.locator("#pause").click();
  await page.locator("#trialExit").click();
  await expect(page.locator("#enter")).toBeVisible();
  await page.keyboard.press("r");
  await expect(page.locator(".trialTargets")).toContainText((record.time / 1000).toFixed(2));
  await page.keyboard.press("Escape");
  await expect(page.locator("#trialPanel")).toBeHidden();
  await page.keyboard.press("e");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  expect(files).not.toContain("/api/save");
});

test("miss a wind gate, retry, exit and reload mid-run without changing a parked trip", async ({
  page,
}) => {
  test.setTimeout(50000);
  const g = new Game();
  g.interact();
  for (let t = 0; t < 120; t++) g.tick(1 / 60, 0, 1, false, false);
  g.visited.add(0);
  g.visited.add(2);
  g.daylight = 1;
  const before = g.snapshot();
  await seedSave(page, before);
  await page.goto("/");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  await page.locator("#pause").click();
  await page.locator("#trialOpen").click();
  await start(page, "flight");
  await page.keyboard.press("f");
  await page.keyboard.press("b");
  await page.keyboard.press("m");
  await expect(page.locator("#compact")).toBeHidden();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "wing");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await expect(page.locator("#trialAdvice")).toContainText("漏过", { timeout: 9000 });
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await expect(page.locator("#trialProgress")).toContainText("1/7");
  await page.keyboard.press("r");
  await expect(page.locator("#trialChrono")).toHaveText("0.00");
  await page.locator("#pause").click();
  await page.locator("#trialExit").click();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await page.keyboard.press("r");
  await start(page, "tunnel");
  await page.keyboard.down("w");
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "tunnel", { timeout: 8000 });
  await page.keyboard.up("w");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  expect(await stored(page)).toEqual({ revision: 1, state: before });
  await page.reload();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  await expect(page.locator("#count")).toHaveText("2 / 20");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  expect(await stored(page)).toEqual({ revision: 1, state: before });
});

test("a canceled download or a damaged record cannot replace the traveller", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "{invalid"), recordKey);
  await page.goto("/?challenge=track");
  await expect(page.locator("#trialStart")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".trialTargets")).toContainText("最佳 —");
  await page.locator("#trialClose").click();
  const original = await page.evaluate(() => window.game.snapshot());
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => (finish = resolve));
  await page.route(/\/moto\.ts(\?|$)/, async (route) => {
    await wait;
    await route.continue();
  });
  await page.keyboard.press("r");
  await page.locator("[data-course=tunnel]").click();
  await page.locator("#trialStart").click();
  try {
    await page.locator("#trialCancel").click({ timeout: 8000 });
  } finally {
    finish();
  }
  await page.locator("#trialClose").click();
  await expect(page.locator("#trialPanel")).toBeHidden();
  await expect(page.locator("body")).not.toHaveAttribute("data-trial", "tunnel");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(original);
});

test.describe("portrait", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  test("a rounded straight thumb press stays in lane but a deliberate tilt changes lanes", async ({
    page,
  }) => {
    await page.goto("/?challenge=track");
    await start(page, "track");
    const stick = (await page.locator("#stick").boundingBox())!;
    const session = await page.context().newCDPSession(page);
    const origin = await page.evaluate(() => ({ ...window.game.player }));
    const point = { x: Math.floor(stick.x + stick.width / 2), y: stick.y + 6, id: 1 };
    const offset = () =>
      page.evaluate((start) => {
        const p = window.game.player;
        return (p.x - start.x) * Math.cos(start.yaw) + (p.z - start.z) * Math.sin(start.yaw);
      }, origin);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await page.waitForFunction((p) => window.game.player.x - p.x > 4, origin);
    expect(Math.abs(await offset())).toBeLessThan(0.005);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...point, x: point.x + 14 }],
    });
    await expect.poll(offset).toBeGreaterThan(0.4);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  });
  test("touch selection, idle clock, flight controls and rotation", async ({ page }) => {
    await page.goto("/?challenge=flight");
    const choice = page.locator('[data-course="flight"]');
    await expect(choice).toHaveAttribute("aria-pressed", "true", { timeout: 18000 });
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(page.locator("#trialStart")).toBeInViewport({ ratio: 1 });
      expect(await page.locator("#trialPanel").evaluate((p) => p.scrollWidth - p.clientWidth)).toBe(
        0,
      );
    }
    await page.locator("#trialStart").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "wing");
    await expect(page.locator("#flight")).toBeHidden();
    await expect(page.locator("#rise")).toBeVisible();
    await expect(page.locator("#trialChrono")).toHaveText("0.00");
    await page.locator("#pause").tap();
    await page.locator("#trialRetry").tap();
    await expect(page.locator("#trialProgress")).toContainText("0/7");
    await page.locator("#pause").tap();
    await page.locator("#trialExit").tap();
    await expect(page.locator("#flight")).toBeVisible();
  });
});
