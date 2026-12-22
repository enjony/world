import { expect, test, type Page } from "@playwright/test";
import { BaichengWalk } from "../src/pages/home/baicheng-walk";
import { spawn } from "../src/pages/home/geography";
import { saveKey } from "../src/pages/home/persistence";

async function forward(page: Page, touch: boolean, metres: number) {
  const start = await page.evaluate(() => window.game.player);
  const wait = () =>
    page.waitForFunction(
      ({ start, metres }) => {
        const p = window.game.player;
        return Math.hypot(p.x - start.x, p.z - start.z) >= metres;
      },
      { start, metres },
      { timeout: 12000 },
    );
  if (!touch) {
    await page.keyboard.down("w");
    await wait();
    await page.keyboard.up("w");
  } else {
    const cdp = await page.context().newCDPSession(page);
    const b = (await page.locator("#stick").boundingBox())!;
    const finger = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...finger, y: finger.y - 42 }],
    });
    await wait();
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

const walk = new BaichengWalk();
const crest = walk.curve.getPointAt(0.5),
  tangent = walk.curve.getTangentAt(0.5);
for (const { name, viewport, x, z, yaw, y, ground } of [
  {
    name: "白城天桥",
    viewport: { width: 1024, height: 600 },
    x: crest.x,
    z: crest.z,
    yaw: Math.atan2(tangent.x, -tangent.z),
    y: 15.3,
    ground: false,
  },
  {
    // 45 cm to the outside of the first sharp turn, facing along
    // the next span. A square-ended slab left this point unsupported.
    name: "南普陀步桥",
    viewport: { width: 1024, height: 600 },
    x: -822.20233,
    z: -619.95377,
    yaw: Math.atan2(2.6, 0.9),
    y: 10.27188,
    ground: false,
  },
  {
    name: "演武大桥",
    viewport: { width: 390, height: 844 },
    x: -870.5,
    z: 276.75,
    yaw: Math.atan2(160, -15.9),
    y: 14.886,
    ground: false,
  },
  {
    name: "演武大桥 · 白城匝道",
    viewport: { width: 844, height: 390 },
    x: -388.08,
    z: 183.85,
    yaw: Math.atan2(-38.2, -10.9),
    y: 0,
    ground: true,
  },
]) {
  const touch = viewport.width !== 1024;
  test.describe(name, () => {
    test.use({
      viewport,
      hasTouch: touch,
      isMobile: touch,
      ...(touch
        ? {
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
          }
        : {}),
    });
    test("开伞落在桥面，读档后继续步行", async ({ page }, info) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (e) => {
        if (e.type() === "error") errors.push(e.text());
      });
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + " " + r.url());
      });
      page.on("requestfailed", (r) => {
        if (r.failure()?.errorText !== "net::ERR_ABORTED") errors.push(r.url());
      });
      // A fresh browser opens at the approach. Every move from here uses
      // the same keyboard, stick, launch and save controls as a player.
      await page.addInitScript(
        ({ key, state }) => {
          if (!localStorage.getItem(key))
            localStorage.setItem(key, JSON.stringify({ revision: 1, state }));
        },
        {
          key: saveKey,
          state: {
            version: 1,
            player: { x, z, yaw },
            car: spawn.car,
            driving: false,
            view: yaw,
            pitch: ground ? 0.06 : 0.48,
            visited: [],
            ...(ground ? {} : { flightY: y + 18, biking: true }),
          },
        },
      );
      await page.goto("/");
      const canvas = page.locator("#world"),
        flight = page.locator("#flight");
      await expect(canvas).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      await expect(page.locator("#hud")).toBeVisible();
      await expect(page.locator("#save")).toBeEnabled();
      const press = () => (touch ? flight.tap() : page.keyboard.press("f"));
      await expect(canvas).toHaveAttribute("data-surface", ground ? "ground" : "air");
      await page.screenshot({ path: info.outputPath("start.jpg") });
      if (ground) {
        await forward(page, touch, 15);
        await expect(canvas).toHaveAttribute("data-surface", "bridge");
        await expect(page.locator("#location")).toHaveText(name);
        await page.screenshot({ path: info.outputPath("walk-up.jpg") });
        await press();
        await page.waitForFunction(() => window.game.height > 27);
      }
      const at = await page.evaluate(() => window.game.player);
      await expect(flight).toContainText("桥面降落");
      await press();
      await expect(canvas).toHaveAttribute("data-pose", "Drop");
      await expect(page.locator("#english")).toContainText("桥面降落中");
      if (!ground && touch) {
        await press();
        await expect(canvas).toHaveAttribute("data-travel", "wing");
        await expect(flight).toContainText("桥面降落");
        await press();
      }
      await page.waitForFunction(() => window.game.canopy === 1 && window.game.falling);
      await page.screenshot({ path: info.outputPath("approach.jpg") });
      await expect(canvas).toHaveAttribute("data-surface", "bridge", { timeout: 18000 });
      await expect(canvas).toHaveAttribute("data-canopy", "closed");
      await expect(canvas).toHaveAttribute("data-travel", "walk");
      await expect(page.locator("#bike")).toBeHidden();
      await expect(page.locator("#location")).toHaveText(name);
      const landed = await page.evaluate(() => ({
        x: window.game.player.x,
        z: window.game.player.z,
        y: window.game.height,
      }));
      expect(landed.x).toBeCloseTo(at.x, 3);
      expect(landed.z).toBeCloseTo(at.z, 3);
      if (y) expect(landed.y).toBeCloseTo(y, 3);
      await page.screenshot({ path: info.outputPath("landed.jpg") });
      await page.locator("#pause").click();
      await page.locator("#save").click();
      await expect(page.locator("#saveStatus")).toContainText("已保存");
      await page.reload();
      await expect(canvas).toHaveAttribute("data-surface", "bridge", { timeout: 30000 });
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(landed.y, 4);
      await forward(page, touch, 1.6);
      await expect(canvas).toHaveAttribute("data-surface", "bridge");
      await page.screenshot({ path: info.outputPath("walk.jpg") });
      expect(errors).toEqual([]);
    });
  });
}

test("海面上空开伞，转向桥面并在降落途中读档", async ({ page }, info) => {
  test.setTimeout(60000);
  await page.addInitScript(
    ({ key, car }) => {
      if (localStorage.getItem(key)) return;
      const state = {
        version: 1,
        player: { x: -870.5, z: 284.75, yaw: 0 },
        car,
        driving: false,
        view: 0,
        pitch: 0.5,
        visited: [],
        flightY: 43,
      };
      localStorage.setItem(key, JSON.stringify({ revision: 1, state }));
    },
    { key: saveKey, car: spawn.car },
  );
  await page.goto("/");
  const canvas = page.locator("#world");
  await expect(canvas).toHaveAttribute("data-travel", "jet", { timeout: 30000 });
  await expect(page.locator("#flight span")).toHaveText("降落");
  await page.keyboard.press("f");
  await expect(page.locator("#notice")).toContainText("落向水面");
  await page.keyboard.down("w");
  await expect(page.locator("#english")).toContainText("桥面降落中");
  await page.keyboard.up("w");
  await page.locator("#pause").click();
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  await page.reload();
  await expect(canvas).toHaveAttribute("data-travel", "drop", { timeout: 30000 });
  await expect(page.locator("#location")).toHaveText("演武大桥");
  await page.screenshot({ path: info.outputPath("steering.jpg") });
  await expect(canvas).toHaveAttribute("data-surface", "bridge", { timeout: 18000 });
  expect(await page.evaluate(() => window.game.height)).toBeCloseTo(14.886, 3);
  await page.keyboard.press("f");
  await expect(canvas).toHaveAttribute("data-travel", "jet");
  await expect(page.locator("#flight")).toContainText("桥面降落");
  expect(await page.pageErrors()).toEqual([]);
});

// Exercise the full world, including nearby roofs, trees and the upper
// carriageway. A broad flight clearance cell need not cover the deck.
for (const [x, z, name] of [
  [-253.2, 183.75, "白城天桥"],
  [-1841.08, -221.17, "演武大桥"],
  [-1181.01, -471.25, "人行天桥"],
  [-1789.36, -986.3, "高架桥"],
] as const) {
  test(name + " · 露天桥面正上方可垂直降落", async ({ page }) => {
    await page.addInitScript(
      ({ x, z, car, key }) => {
        const state = {
          version: 1,
          player: { x, z, yaw: 0 },
          flightY: 35,
          car,
          driving: false,
          view: 0,
          pitch: 0.42,
          visited: [],
        };
        localStorage.setItem(key, JSON.stringify({ revision: 1, state }));
      },
      { x, z, car: spawn.car, key: saveKey },
    );
    await page.goto("/");
    const canvas = page.locator("#world");
    await expect(canvas).toHaveAttribute("data-travel", "jet", { timeout: 15000 });
    await expect(page.locator("#flight")).toContainText("桥面降落");
    await page.keyboard.press("f");
    await expect(canvas).toHaveAttribute("data-surface", "bridge", { timeout: 15000 });
    await expect(page.locator("#location")).toHaveText(name);
    const p = await page.evaluate(() => window.game.player);
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.01);
    expect(await page.pageErrors()).toEqual([]);
  });
}
