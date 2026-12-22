import { expect, test } from "@playwright/test";

test("the player loads for third person only and changing perspective preserves physical pose", async ({
  page,
}) => {
  const scene = page.locator("#scene"),
    game = page.locator("#game"),
    button = page.locator("#perspective");
  const avatars = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((x) => new URL(x.name).pathname)
        .filter((x) => /\/assets\/(?:traveller|egret|lanyu)-/.test(x)),
    );
  await page.goto("/sky-view?mode=sandbox&inspect&prefetch=0");
  await expect(page.locator("#atlas")).toBeVisible();
  expect(await avatars()).toHaveLength(0);
  await page.keyboard.press("v");
  expect(await avatars()).toHaveLength(0);
  await page.goto("/?view=first&inspect&prefetch=0");
  await expect(game).toBeVisible();
  await expect(game).toHaveAttribute("data-view", "first");
  await expect(button).toHaveAccessibleName("切换到第三视角");
  expect(await avatars()).toHaveLength(0);
  const pose = await scene.getAttribute("data-pose");
  const eye = await scene.getAttribute("data-camera");
  await button.click();
  await expect(scene).toHaveAttribute("data-player", "Idle");
  await expect(scene).toHaveAttribute("data-suit", "egret");
  expect((await avatars()).some((x) => x.includes("/lanyu-"))).toBe(false);
  expect(await scene.getAttribute("data-pose")).toBe(pose);
  expect(await scene.getAttribute("data-camera")).not.toBe(eye);
  await page.keyboard.press("v");
  await expect(scene).toHaveAttribute("data-player", "");
  expect(await scene.getAttribute("data-camera")).toBe(eye);
  expect(await scene.getAttribute("data-pose")).toBe(pose);
  await page.reload();
  await expect(game).toBeVisible();
  await expect(game).toHaveAttribute("data-view", "first");
  expect(await avatars()).toHaveLength(0);
  await page.keyboard.press("v");
  await expect(scene).toHaveAttribute("data-player", "Idle");
  await page.keyboard.down("w");
  try {
    await expect(scene).toHaveAttribute("data-player", "Run");
  } finally {
    await page.keyboard.up("w");
  }
  await expect(scene).toHaveAttribute("data-player", "Idle");
  await page.keyboard.press("b");
  await expect(scene).toHaveAttribute("data-player", "Bike");
  await expect(scene).toHaveAttribute("data-bicycle", "true");
  await page.keyboard.press("p");
  await expect(page.locator("#postcard")).toBeVisible();
  await expect(scene).toHaveAttribute("data-player", "");
  await expect(scene).toHaveAttribute("data-bicycle", "false");
  await page.keyboard.press("Escape");
  await expect(scene).toHaveAttribute("data-player", "Bike");
  await page.keyboard.press("b");
  await page.keyboard.press("f");
  await expect(scene).toHaveAttribute("data-player", "Hover");
  await button.click();
  await expect(scene).toHaveAttribute("data-player", "");
  await page.keyboard.press("v");
  await expect(scene).toHaveAttribute("data-player", "Hover");
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await expect(scene).toHaveAttribute("data-player", "");
  await page.keyboard.press("m");
  await expect(scene).toHaveAttribute("data-player", "Hover");
  await page.keyboard.press("h");
  await page.locator("#suit").selectOption("lanyu");
  await page.keyboard.press("Escape");
  await expect(scene).toHaveAttribute("data-suit", "lanyu");
  await page.reload();
  await expect(scene).toHaveAttribute("data-suit", "lanyu");
  expect((await avatars()).some((x) => x.includes("/egret-"))).toBe(false);
});
test("compact controls keep the view button separate from the tools and the joystick", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/?inspect&prefetch=0");
  await expect(page.locator("#game")).toBeVisible();
  const button = page.locator("#perspective");
  const bounds = await button.boundingBox(),
    tools = await page.locator("#tools").boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  expect(bounds!.y).toBeGreaterThanOrEqual(tools!.y + tools!.height);
  await button.click();
  await expect(page.locator("#game")).toHaveAttribute("data-view", "first");
  await button.click();
  await expect(page.locator("#scene")).toHaveAttribute("data-player", "Idle");
});
