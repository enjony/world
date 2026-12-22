import { expect, test, type Page } from "@playwright/test";

const camera = (page: Page) =>
  page.evaluate(() => ({ view: window.game.view, pitch: window.game.pitch }));
const lockTarget = (page: Page) => page.evaluate(() => document.pointerLockElement?.id ?? null);

async function play(page: Page) {
  await page.goto("/");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
}

async function lock(page: Page) {
  await page.mouse.click(620, 340);
  await expect.poll(() => lockTarget(page)).toBe("world");
  await expect(page.locator("#help")).toContainText("释放鼠标");
}

test("click to look around hands-free, then Escape releases before pausing", async ({
  page,
}, info) => {
  await play(page);
  await expect(page.locator("#help")).toContainText("锁定鼠标");
  await lock(page);
  const initial = await camera(page);
  await page.mouse.move(740, 415);
  const moved = await camera(page);
  expect(moved.view).toBeGreaterThan(initial.view);
  expect(moved.pitch).toBeGreaterThan(initial.pitch);
  await page.keyboard.press("c");
  expect(await camera(page)).toEqual(initial);
  await page.keyboard.press("f");
  await expect(page.locator("#flight")).toContainText("降落");
  expect(await lockTarget(page)).toBe("world");
  await page.mouse.move(500, 190);
  expect((await camera(page)).view).toBeLessThan(initial.view);
  await page.screenshot({ path: info.outputPath("locked-flight.jpg"), quality: 90 });
  await page.keyboard.press("b");
  await expect(page.locator("#bike")).toContainText("背包");
  await expect(page.locator("#world")).toHaveAttribute("data-canopy", "closed");
  await page.keyboard.press("b");
  await expect(page.locator("#english")).toContainText("背包");
  await expect(page.locator("#world")).toHaveAttribute("data-canopy", "closed");
  expect(await lockTarget(page)).toBe("world");
  await page.keyboard.press("Escape");
  await expect.poll(() => lockTarget(page)).toBeNull();
  await expect(page.locator("#menu")).toBeHidden();
  const released = await camera(page);
  await page.mouse.move(610, 330);
  expect(await camera(page)).toEqual(released);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
  await page.locator("#photos").click();
  await page.mouse.click(610, 330);
  await page.mouse.wheel(0, -120);
  await expect(page.locator("#photoZoom")).toHaveValue("1.1");
  expect(await lockTarget(page)).toBeNull();
  await page.keyboard.press("Escape");
  await expect(page.locator("#viewfinder")).toBeHidden();
  await expect(page.locator("#menu")).toBeHidden();
});

test("dragging stays unlocked and the map, focus loss and browser exit release the pointer", async ({
  page,
}) => {
  await play(page);
  const initial = await camera(page);
  await page.mouse.move(610, 320);
  await page.mouse.down();
  await page.mouse.move(490, 320, { steps: 4 });
  await page.mouse.up();
  expect((await camera(page)).view).toBeCloseTo(initial.view + 0.9);
  expect(await lockTarget(page)).toBeNull();
  await page.locator("#center").click();
  expect(await camera(page)).toEqual(initial);
  await lock(page);
  await page.keyboard.press("m");
  await expect(page.locator("#compact")).toBeVisible();
  await expect.poll(() => lockTarget(page)).toBeNull();
  await page.keyboard.press("m");
  await lock(page);
  await page.locator("#pause").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#menu")).toBeVisible();
  await expect.poll(() => lockTarget(page)).toBeNull();
  await page.locator("#resume").click();
  await lock(page);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect.poll(() => lockTarget(page)).toBeNull();
  await lock(page);
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator("#help")).toContainText("锁定鼠标");
  await expect(page.locator("#menu")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
});

test("denied pointer lock keeps drag and normal pause available", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.requestPointerLock = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await play(page);
  await page.mouse.click(610, 320);
  await expect(page.locator("#notice")).toContainText("可拖动");
  const initial = await camera(page);
  await page.mouse.down();
  await page.mouse.move(490, 360, { steps: 4 });
  await page.mouse.up();
  expect((await camera(page)).view).toBeGreaterThan(initial.view);
  expect((await camera(page)).pitch).toBeGreaterThan(initial.pitch);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
  expect(errors).toEqual([]);
});

test("without Pointer Lock the game still advertises and accepts drag", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, "requestPointerLock", { value: undefined });
  });
  await play(page);
  await expect(page.locator("#help")).toContainText("拖动");
  const initial = await camera(page);
  await page.mouse.click(610, 320);
  await page.mouse.down();
  await page.mouse.move(690, 290);
  await page.mouse.up();
  expect((await camera(page)).view).toBeLessThan(initial.view);
  expect(await lockTarget(page)).toBeNull();
  await page.locator("#pause").click();
  await expect(page.locator("#menu")).toBeVisible();
});

test("a late map unlock does not swallow a new click and feedback still releases the mouse", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const request = HTMLCanvasElement.prototype.requestPointerLock;
    let calls = 0;
    HTMLCanvasElement.prototype.requestPointerLock = function (...args) {
      // Pointer lock state changes before the browser delivers its notification.
      // Replay the old exit after the second click but before the new grant.
      if (++calls === 2) document.dispatchEvent(new Event("pointerlockchange"));
      return request.apply(this, args);
    };
  });
  await play(page);
  await lock(page);
  await page.keyboard.press("m");
  await expect(page.locator("#compact")).toBeVisible();
  await expect.poll(() => lockTarget(page)).toBeNull();
  await page.keyboard.press("m");
  await lock(page);
  const start = await camera(page);
  await page.mouse.move(728, 370);
  expect((await camera(page)).view).toBeGreaterThan(start.view);
  await page.locator("#reportIssue").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#issueMessage")).toBeVisible();
  await expect.poll(() => lockTarget(page)).toBeNull();
  await page.keyboard.press("Escape");
  await expect(page.locator("#feedback")).toBeHidden();
  await page.mouse.move(620, 340);
  await page.mouse.down();
  // The same late exit can also land between a new press and its release.
  await page.evaluate(() => document.dispatchEvent(new Event("pointerlockchange")));
  await page.mouse.up();
  await expect.poll(() => lockTarget(page)).toBe("world");
  await expect(page.locator("#help")).toContainText("释放鼠标");
});
