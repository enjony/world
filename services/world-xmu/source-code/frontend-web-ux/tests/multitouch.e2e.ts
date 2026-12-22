import { test, expect, type Page } from "@playwright/test";

type Contact = { id: number; x: number; y: number };
async function hands(page: Page) {
  await page.goto("/");
  const world = page.locator("#world"),
    knob = page.locator("#stick div");
  await expect(world).toHaveAttribute("data-travel", "walk");
  const session = await page.context().newCDPSession(page);
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    ...touchPoints: Contact[]
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
  async function point(id: string, index = 2) {
    const control = page.locator("#" + id);
    await expect(control).toBeVisible();
    const b = (await control.boundingBox())!;
    return { id: index, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  const center = await point("stick", 1),
    up = { ...center, y: center.y - 40 };
  async function tap(id: string, left = up) {
    const right = await point(id);
    await send("touchStart", left, right);
    await send("touchEnd", right);
    await expect(knob).toHaveAttribute("style", /translate/);
  }
  const travel = (mode: string) => expect(world).toHaveAttribute("data-travel", mode);
  const idle = async () => {
    await expect(knob).not.toHaveAttribute("style", /translate/);
    await expect(page.locator("#actions .held")).toHaveCount(0);
  };
  return { send, point, tap, up, center, travel, idle };
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test.describe("compact phone", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 330 } });
  test("a tap on Pause does not pass through to the newly opened Close button", async ({
    page,
  }) => {
    await page.goto("/");
    for (const [width, height] of [
      [320, 330],
      [390, 360],
      [320, 330],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.locator("#pause").tap();
      await expect(page.locator("#resume")).toBeVisible();
      await page.locator("#resume").tap();
      await expect(page.locator("#menu")).toBeHidden();
    }
    await page.locator("#bike").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "bike");
    await page.locator("#bike").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test.describe("two hands " + viewport.width, () => {
    test.use({ isMobile: true, hasTouch: true, viewport });
    test("sprint, pan and rotate without leaving a held input behind", async ({ page }) => {
      const { send, point, up, idle, travel } = await hands(page);
      const boost = await point("boost");
      await send("touchStart", boost);
      await send("touchStart", boost, up);
      await page.waitForFunction(() => window.game.speed > 6);
      await expect(page.locator("#enter")).toBeHidden();
      await send("touchEnd", boost);
      await expect(page.locator("#boost")).not.toHaveClass(/held/);
      await page.waitForFunction(() => window.game.speed < 5 && window.game.speed > 1);
      const before = await page.evaluate(() => window.game.view);
      const pan = { id: 3, x: viewport.width / 2, y: viewport.height / 2 };
      await send("touchStart", up, pan);
      await send("touchMove", up, { ...pan, x: pan.x + 65 });
      await page.waitForFunction((v) => Math.abs(window.game.view - v) > 0.2, before);
      await send("touchEnd", { ...pan, x: pan.x + 65 });
      const sprint = await point("boost");
      await send("touchStart", up, sprint);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await page.setViewportSize({ width: viewport.height, height: viewport.width });
      await idle();
      await send("touchEnd");
      await page.waitForFunction(() => window.game.speed === 0);
      await page.locator("#bike").tap();
      await travel("bike");
    });
    test("a sprint held while boarding cannot brake the car or block a fresh brake", async ({
      page,
    }) => {
      const { send, point, up, center, travel, idle } = await hands(page);
      const sprint = await point("boost");
      const enter = await point("enter", 3);
      await send("touchStart", center, sprint);
      await send("touchStart", center, sprint, enter);
      await send("touchEnd", enter);
      await travel("car");
      await expect(page.locator("#boost")).not.toHaveClass(/held/);
      const right = { ...up, x: up.x + 15 };
      await send("touchMove", right, sprint);
      await page.waitForFunction(() => window.game.speed > 2 && window.game.steer > 0.1);
      const brake = await point("boost", 4);
      await send("touchStart", right, sprint, brake);
      await send("touchEnd", sprint);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchEnd");
      await idle();
    });
    test("walk into a car without lifting the stick, brake and get out", async ({ page }) => {
      const { send, point, tap, up, center, travel, idle } = await hands(page);
      await send("touchStart", center);
      await send("touchMove", up);
      await page.waitForFunction(() => window.game.speed > 0);
      await tap("enter");
      await travel("car");
      await page.waitForFunction(() => window.game.driving && window.game.speed > 2);
      await tap("enter");
      await expect(page.locator("#notice")).toHaveText("请先刹车停稳");
      await travel("car");
      const brake = await point("boost");
      await send("touchStart", up, brake);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await send("touchMove", center, brake);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchEnd", brake);
      await tap("enter", center);
      await travel("walk");
      await send("touchEnd");
      await idle();
    });
    test("ride, change perspective, fly and change gear on the same thumb", async ({ page }) => {
      const { send, tap, up, travel, idle } = await hands(page);
      await send("touchStart", up);
      await tap("bike");
      await travel("bike");
      await page.waitForFunction(() => window.game.biking && window.game.speed > 6);
      await tap("perspective");
      await expect(page.locator("#perspective")).toHaveText(/第三人称/);
      await tap("perspective");
      await expect(page.locator("#perspective")).toHaveText(/第一人称/);
      await tap("flight");
      await travel("wing");
      await tap("bike");
      await travel("jet");
      await page.waitForFunction(() => window.game.flying && window.game.speed > 5);
      await send("touchCancel");
      await idle();
      await page.waitForFunction(() => window.game.speed === 0);
    });
    test("ignore a drag off a button, accept either finger first and release on pause", async ({
      page,
    }) => {
      const { send, point, up, travel, idle } = await hands(page);
      await send("touchStart", up);
      const bike = await point("bike");
      const off = { ...bike, x: viewport.width / 2, y: viewport.height / 2 };
      await send("touchStart", up, bike);
      await send("touchMove", up, off);
      await send("touchEnd", off);
      await travel("walk");
      await send("touchEnd");
      await send("touchStart", bike);
      await send("touchStart", bike, up);
      await send("touchEnd", up);
      await send("touchEnd");
      await travel("bike");
      await idle();
      await send("touchStart", up);
      await page.waitForFunction(() => window.game.speed > 2);
      const pause = await point("pause");
      await send("touchStart", up, pause);
      await send("touchEnd", pause);
      await expect(page.locator("#menu")).toBeVisible();
      await idle();
      await send("touchEnd");
      await page.locator("#resume").tap();
      await page.waitForFunction(() => window.game.speed === 0);
      await page.locator("#bike").tap();
      await travel("walk");
      await page.locator("#bike").click();
      await travel("bike");
      await page.keyboard.press("b");
      await travel("walk");
    });
  });
}
