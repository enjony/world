import route from "./route.json" with { type: "json" };
import { map, spawn } from "../src/pages/home/geography";
import { stops } from "../src/pages/home/game";
import { expect, test } from "@playwright/test";
import type { Game } from "../src/pages/home/game";

declare global {
  interface Window {
    game: Game;
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  await page.waitForFunction(
    () => window.game && document.querySelector("canvas")?.getContext("webgl2"),
  );
});

test("sprint, enter, drive, steer, brake, exit, and continue running", async ({ page }) => {
  const k = page.keyboard;
  await k.down("Shift");
  await k.down("w");
  await page.waitForFunction(() => window.game.speed === 10 && window.game.player.x > -761);
  await k.up("w");
  await k.up("Shift");
  await k.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  await k.down("w");
  await expect(page.locator("#count")).toContainText("1 / " + stops.length);
  await k.press("e");
  await expect(page.locator("#notice")).toHaveText("请先刹车停稳");
  await k.down("a");
  await page.waitForFunction(() => window.game.car.yaw < 1.74);
  await k.up("a");
  await k.up("w");
  await k.down("Space");
  await page.waitForFunction(() => window.game.speed === 0);
  await k.up("Space");
  await k.press("e");
  await expect(page.locator("#vehicle")).toBeHidden();
  const z = await page.evaluate(() => window.game.player.x);
  await k.down("w");
  await page.waitForFunction((z) => window.game.player.x > z + 1, z);
  await k.up("w");
  await k.press("m");
  await expect(page.locator("#compact")).toBeVisible();
  await expect(page.locator("#menu")).toBeHidden();
  await k.press("m");
  await expect(page.locator("#compact")).toBeHidden();
  await page.locator("#pause").click();
  await expect(page.locator("#places li.done")).toHaveCount(1);
  await page.locator("#reset").click();
  await expect(page.locator("#enter")).toBeVisible();
  expect(await page.evaluate(() => window.game.player.z)).toBe(spawn.player.z);
});

test("drive the mapped road from Danan Gate to Baicheng Gate and run onto the beach", async ({
  page,
}) => {
  const road = map.roads.find(([id]) => id === 167145465)![3];
  const stamp = await page.evaluate((points) => {
    const g = window.game;
    g.interact();
    for (const [x, z] of points) {
      for (let n = 0; n < 1400; n++) {
        const dx = x - g.car.x,
          dz = z - g.car.z;
        if (Math.hypot(dx, dz) < 4.6) break;
        const a = Math.atan2(dx, -dz) - g.car.yaw;
        const turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 3.25));
        g.tick(1 / 60, turn, g.speed > 11 ? 0 : 1, false, false);
      }
      if (Math.hypot(x - g.car.x, z - g.car.z) > 4.7) throw Error("Blocked near " + [x, z]);
    }
    for (let i = 0; i < 100; i++) g.tick(1 / 60, 0, 0, false, true);
    if (g.interact()) throw Error("Cannot leave car");
    for (let n = 0; n < 800; n++) g.tick(1 / 60, 0, 1, true, false);
    return [...g.visited];
  }, road);
  expect(stamp).toEqual([0, 10, 5]);
  await expect(page.locator("#location")).toHaveText("白城沙滩");
});

test("continuous campus tour on foot through the original 13 landmarks", async ({ page }) => {
  const visited = await page.evaluate(
    (points) => {
      const g = window.game;
      g.view = 0;
      for (const [x, z] of points) {
        for (let n = 0; n < 900; n++) {
          const dx = x - g.player.x,
            dz = z - g.player.z;
          if (Math.hypot(dx, dz) < 0.19) break;
          g.tick(1 / 60, dx, -dz, true, false);
        }
        if (Math.hypot(x - g.player.x, z - g.player.z) > 0.21)
          throw Error("Blocked at " + JSON.stringify(g.player));
      }
      return [...g.visited];
    },
    route as [number, number][],
  );
  expect(visited).toEqual([0, 3, 6, 1, 12, 10, 5, 7, 2, 11, 9, 8, 4]);
  await expect(page.locator("#count")).toHaveText("13 / " + stops.length);
});

test("solid architecture and both shorelines stop movement", async ({ page }) => {
  const solid = await page.evaluate(() => {
    const g = window.game;
    return [
      [-745.8, -510],
      [-757, -337],
      [-722, 4],
      [-633, -247],
      [-275, 387],
      [-276, 259],
    ].map(([x, z]) => g.solid(x!, z!, 0.34));
  });
  expect(solid).toEqual([false, true, true, true, true, false]);
});

test.describe("mobile", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("two-finger sprint, camera, boarding and landscape controls", async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    async function point(selector: string, id: number) {
      const b = (await page.locator(selector).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    }
    const stick = await point("#stick", 1),
      boost = await point("#boost", 2);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: (typeof stick)[]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", [stick, boost]);
    await send("touchMove", [{ ...stick, y: stick.y - 50 }, boost]);
    await page.waitForFunction(() => window.game.speed > 5);
    await send("touchEnd", []);
    await page.locator("#enter").tap();
    await expect(page.locator("#gas")).toBeVisible();
    await send("touchStart", [{ x: 200, y: 335, id: 3 }]);
    await send("touchMove", [{ x: 110, y: 335, id: 3 }]);
    await send("touchEnd", []);
    expect(await page.evaluate(() => window.game.view)).toBeGreaterThan(spawn.player.yaw + 0.35);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator("#center").tap();
    expect(await page.evaluate(() => window.game.view)).toBe(spawn.player.yaw);
    await page.locator("#enter").tap();
    await expect(page.locator("#gas")).toBeHidden();
    await page.locator("#mapButton").tap();
    await expect(page.locator("#places li")).toHaveCount(stops.length);
    await page.locator("#resume").tap();
  });
});

test("autosave, manual save, and resume in the car and on foot", async ({ page, browser }) => {
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.game.visited.has(0));
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.game.speed === 0);
  await page.keyboard.up("Space");
  await expect
    .poll(async () => (await (await page.request.get("/api/save")).json()).state?.visited)
    .toEqual([0]);
  await page.locator("#pause").click();
  const before = await page.evaluate(() => window.game.snapshot());
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存");
  await page.reload();
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  const exitSave = page.waitForResponse(
    (r) => r.request().method() === "PUT" && r.url().endsWith("/api/save"),
  );
  await page.keyboard.press("e");
  expect((await exitSave).ok()).toBe(true);
  await page.reload();
  await expect(page.locator("#saveStatus")).toContainText("已读取");
  await expect(page.locator("#vehicle")).toBeHidden();
  await expect(page.locator("#count")).toContainText("1 / " + stops.length);
  const other = await browser.newContext();
  const res = await other.request.get(new URL("/api/save", page.url()).href);
  expect(await res.json()).toEqual({ revision: 0, state: null });
  await other.close();
});

test("late save never stalls first play or silently overwrites progress", async ({ page }) => {
  const before = await page.evaluate(() => window.game.snapshot());
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let writes = 0;
  await page.route("**/api/save", async (r) => {
    if (r.request().method() !== "GET") {
      writes++;
      return r.abort();
    }
    await gate;
    return r.fulfill({ json: { revision: 4, state: { ...before, visited: [2, 5] } } });
  });
  await page.reload();
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length > 0);
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  release();
  await expect(page.locator("#returning")).toBeVisible();
  await page.locator("#restore").click();
  await expect(page.locator("#count")).toHaveText("2 / " + stops.length);
  await expect(page.locator("#vehicle")).toBeHidden();
  expect(writes).toBe(0);
});

test("map directions and generated sound controls", async ({ page }) => {
  const audio = page.locator("#audio");
  await audio.click();
  await expect(audio).toHaveAttribute("aria-pressed", "true");
  await page.locator("#mapButton").click();
  await page.locator("#places button").filter({ hasText: "芙蓉湖" }).click();
  await expect(page.locator("#destination")).toContainText("芙蓉湖");
  await audio.click();
  await expect(audio).toHaveAttribute("aria-pressed", "false");
});
