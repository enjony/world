import { expect, test, type Page } from "@playwright/test";
import { seedSave, stored } from "./local-progress";
import { canteen } from "../src/pages/home/nanguang-plan";
import { furongHall } from "../src/pages/home/furong-court";
import { science, southStair } from "../src/pages/home/science-plan";

const places = {
  科学艺术中心: science,
  "科学艺术中心 · 二楼侧梯": southStair,
  芙蓉餐厅: furongHall,
  南光餐厅: canteen,
};
type Place = keyof typeof places;

async function controls(page: Page, place: Place, touch: boolean) {
  await page.goto("/?quality=balanced&place=" + encodeURIComponent(place));
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  const press = (selector: string) => (touch ? page.tap(selector) : page.click(selector));
  await press("#visitSite");
  await expect(page.locator("#location")).toHaveText(
    place === "科学艺术中心 · 二楼侧梯" ? "科艺中心侧梯" : place,
  );
  const session = touch ? await page.context().newCDPSession(page) : undefined;
  const frame = places[place];
  // Read progress in the local entrance frame. Use only ordinary keyboard
  // or touch input. Never set the position, clock, facing, or floor in-page.
  async function move(key: "w" | "a" | "s" | "d", to: number) {
    const lateral = key === "a" || key === "d";
    const sign = key === "d" || key === "s" ? 1 : -1;
    if (session) {
      const b = await page.locator("#stick").boundingBox();
      const x = b!.x + b!.width / 2,
        y = b!.y + b!.height / 2;
      // Use a half tilt on the short crossing, as a player lining up
      // with the return flight would. A full throw can overrun the turn
      // while the next touch event is being dispatched on slow GPUs.
      const delta = sign * b!.width * (lateral ? 0.17 : 0.38);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 1 }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + (lateral ? delta : 0), y: y + (lateral ? 0 : delta), id: 1 }],
      });
    } else await page.keyboard.down(key);
    try {
      await page.waitForFunction(
        ({ frame: f, to, sign, lateral }) => {
          const p = window.game.player,
            dx = p.x - f.x,
            dz = p.z - f.z;
          const c = Math.cos(f.yaw),
            s = Math.sin(f.yaw);
          return ((lateral ? dx * c - dz * s : dx * s + dz * c) - to) * sign >= -0.24;
        },
        { frame, to, sign, lateral },
        { timeout: 25000 },
      );
    } finally {
      if (session)
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      else await page.keyboard.up(key);
    }
    await page.waitForFunction(() => window.game.speed === 0);
    const end = await page.evaluate(
      ({ f, lateral }) => {
        const p = window.game.player,
          dx = p.x - f.x,
          dz = p.z - f.z;
        return lateral
          ? dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw)
          : dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw);
      },
      { f: frame, lateral },
    );
    expect(Math.abs(end - to)).toBeLessThan(1);
  }
  async function resume(level: 2 | 3) {
    await expect(page.locator("#english")).toContainText(level + " 楼");
    await press("#pause");
    await press("#save");
    const saved = (await stored(page))?.state;
    if (!saved) throw new Error("Expected a saved walk on the upper floor");
    expect(saved.walkLevel).toBe(level);
    await page.goto("/");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 45000,
    });
    await expect(page.locator("#english")).toContainText(level + " 楼");
    await expect(page.locator("#location")).toHaveText(place);
    const pose = await page.evaluate(() => window.game.player);
    expect(pose.x).toBeCloseTo(saved.player.x, 3);
    expect(pose.z).toBeCloseTo(saved.player.z, 3);
  }
  return { move, resume };
}

for (const touch of [false, true])
  test.describe(touch ? "joystick" : "keyboard", () => {
    test.describe.configure({ timeout: 180000 });
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("科学艺术中心 · west square to colonnade and back", async ({ page }) => {
      const { move } = await controls(page, "科学艺术中心", touch);
      const h = await page.evaluate(() => window.game.height);
      await move("w", 57.23);
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(10.56, 2);
      await move("w", 46);
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(12.81, 2);
      expect(h).toBeLessThan(8.23);
      await move("s", science.start);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
    test("科学艺术中心 · climb the south stair from Furong Road", async ({ page }) => {
      const { move } = await controls(page, "科学艺术中心 · 二楼侧梯", touch);
      const h = await page.evaluate(() => window.game.height);
      await move("w", 32.52);
      expect(await page.evaluate(() => window.game.height)).toBeGreaterThan(h + 3.3);
      await move("s", southStair.start);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
    test("芙蓉餐厅 · switchback, third-floor bridge and exit", async ({ page }) => {
      const { move, resume } = await controls(page, "芙蓉餐厅", touch);
      // Walk through the offset 1F door before returning to the atrium.
      await move("a", -6.94);
      await move("w", 6);
      await expect(page.locator("#english")).toContainText("1 楼");
      await move("s", 32);
      await move("d", -1.83);
      await move("w", 18.7);
      await expect(page.locator("#english")).toContainText("2 楼");
      await move("d", 1.86);
      await move("w", 6);
      await expect(page.locator("#english")).toContainText("2 楼");
      // Straight out of the hall leads onto the return flight.
      await move("s", 31.4);
      await move("a", -1.83);
      await move("w", 6);
      await resume(3);
      await move("s", 31.4);
      await move("d", 1.86);
      await move("w", 18.7);
      await move("a", -1.83);
      await move("s", 42);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
    test("南光餐厅 · enter on foot, turn indoors and return to the street", async ({ page }) => {
      const { move, resume } = await controls(page, "南光餐厅", touch);
      await move("w", -3);
      await move("a", -3.36);
      await move("w", -13.3);
      await expect(page.locator("#english")).toContainText("1 楼");
      await move("s", -3);
      await move("d", 0);
      await move("w", -13.55);
      await move("d", 3.6);
      await move("s", -4.3);
      await move("a", -3.1);
      await move("w", -16.1);
      await resume(2);
      await move("s", -4.3);
      await move("d", 3.6);
      await move("w", -13.55);
      await move("a", 0);
      await move("s", 7);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
  });

test("leaving the bus tour returns to the same Furong gallery above the lower stairs", async ({
  page,
}) => {
  test.setTimeout(60000);
  // The same x and z also lie on the 1F–2F flight directly under the gallery.
  const { x, z, yaw } = furongHall;
  const u = -1.83,
    v = 24;
  const player = {
    x: x + u * Math.cos(yaw) + v * Math.sin(yaw),
    z: z - u * Math.sin(yaw) + v * Math.cos(yaw),
    yaw: -yaw,
  };
  await seedSave(page, {
    version: 1,
    player,
    driving: false,
    walkLevel: 3,
    view: -yaw,
    pitch: 0.025,
    visited: [0, 1],
    car: { x: -759.92, z: -514.71, yaw: 1.972 },
  });
  await page.goto("/");
  const label = page.locator("#english");
  await expect(label).toContainText("3 楼", { timeout: 30000 });
  const before = await page.evaluate(() => window.game.height);
  await page.click("#pause");
  await page.click("#busOpen");
  await page.locator("#busPlatform").selectOption("huliBack");
  await page.locator("#busLine").selectOption({ label: "2" });
  await page.click("#busRide");
  await page.click("#rideStart");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "bus");
  await page.click("#pause");
  expect((await stored(page))?.state?.walkLevel).toBe(3);
  await page.click("#rideReturn");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(label).toContainText("3 楼");
  const after = await page.evaluate(() => ({
    state: window.game.snapshot(),
    height: window.game.height,
  }));
  expect(after.state.player).toMatchObject(player);
  expect(after.state.walkLevel).toBe(3);
  expect(after.height).toBeCloseTo(before, 5);
});

// Resume over another walkable floor. Selecting a direction must leave the
// save untouched until the player supplies forward input.
for (const [place, frame, u, v, level, exit, touch] of [
  ["芙蓉餐厅", furongHall, -1.83, 24, 3, 44, false],
  ["芙蓉餐厅", furongHall, -1.83, 24, 3, 44, true],
  ["南光餐厅", canteen, -3.1, -16.1, 2, 10, false],
] as const) {
  test.describe(touch ? "follow by joystick" : "follow by keyboard", () => {
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test(
      place + " · follow directions from an upper save down to the entrance",
      async ({ page }) => {
        test.setTimeout(100000);
        const { x, z, yaw } = frame;
        const c = Math.cos(yaw),
          s = Math.sin(yaw);
        const player = { x: x + u * c + v * s, z: z - u * s + v * c, yaw: -yaw };
        await seedSave(page, {
          version: 1,
          player,
          driving: false,
          walkLevel: level,
          view: -yaw,
          pitch: 0.025,
          visited: [0, 1],
          car: { x: -759.92, z: -514.71, yaw: 1.972 },
        });
        await page.goto("/?quality=balanced");
        await expect(page.locator("#english")).toContainText(level + " 楼", { timeout: 30000 });
        await page.click("#pause");
        await page.click("#birdOpen");
        await page.fill("#birdSearch", place);
        await page.locator("#birdList button").first().click();
        await page.click("#birdPoint");
        const target = page.locator("#target");
        await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
        await expect(target).toContainText(place);
        expect(await page.evaluate(() => window.game.player)).toMatchObject(player);
        const session = touch ? await page.context().newCDPSession(page) : undefined;
        if (touch) await target.tap();
        else await page.keyboard.press("g");
        await expect(target).toHaveAttribute("aria-pressed", "true");
        if (session) {
          const b = (await page.locator("#stick").boundingBox())!;
          // The middle of a 111px iPhone joystick falls between two points.
          // A touch can be held here briefly before the forward drag starts.
          const x = Math.ceil(b.x + b.width / 2) + 0.5,
            y = Math.ceil(b.y + b.height / 2) + 0.5;
          await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x, y, id: 1 }],
          });
          await page.evaluate(async () => {
            for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
          });
          expect(await target.getAttribute("aria-pressed")).toBe("true");
          expect(await page.evaluate(() => window.game.speed)).toBe(0);
          await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x, y: y - b.width * 0.38, id: 1 }],
          });
        } else await page.keyboard.down("w");
        try {
          if (level === 3)
            await expect(page.locator("#english")).toContainText("2 楼", { timeout: 25000 });
          await page.waitForFunction(() => window.game.footSupport?.floor === 1, null, {
            timeout: 30000,
          });
          await expect(target).toHaveAttribute("data-route", "", { timeout: 30000 });
        } finally {
          if (session)
            await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          else await page.keyboard.up("w");
        }
        const end = await page.evaluate(() => ({
          p: window.game.player,
          ground: !window.game.footSupport,
        }));
        expect(end.ground).toBe(true);
        expect(Math.abs((end.p.x - x) * s + (end.p.z - z) * c - exit)).toBeLessThan(2);
      },
    );
  });
}
