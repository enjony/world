import { test, expect } from "@playwright/test";
import type { Game } from "../src/pages/home/game";

declare global {
  interface Window {
    game: Game;
  }
}

test("a walker gives way near the gate, pauses with the game and stays out of the save", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(
    () =>
      window.game?.crowd?.people.length &&
      document.querySelector("#world")?.getAttribute("data-quality"),
  );
  const getWalkers = () =>
    page.evaluate(() => window.game.crowd!.people.map((p) => [p.x, p.z, p.distance]));
  const initial = await getWalkers();
  expect(initial.length).toBeGreaterThanOrEqual(295);
  // Turn from the centre of the road towards the near pavement.
  await page.mouse.move(490, 320);
  await page.mouse.down();
  await page.mouse.move(504, 320);
  await page.mouse.up();
  await page.keyboard.down("w");
  await page.waitForFunction(
    () =>
      window.game.crowd!.people.some(
        (p) =>
          p.alert > 0 &&
          p.avoiding > 0 &&
          Math.hypot(p.x - window.game.player.x, p.z - window.game.player.z) < 6,
      ),
    null,
    { timeout: 8000 },
  );
  await page.keyboard.up("w");
  const { contacts, saved } = await page.evaluate(() => ({
    contacts: window.game.crowd!.contacts,
    saved: window.game.snapshot(),
  }));
  expect(contacts).toBe(0);
  expect(saved).not.toHaveProperty("crowd");
  await page.locator("#pause").click();
  await expect(page.locator("#menu")).toBeVisible();
  const paused = await getWalkers();
  expect(paused).not.toEqual(initial);
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  expect(await getWalkers()).toEqual(paused);
  await page.locator("#resume").click();
  await expect.poll(getWalkers).not.toEqual(paused);
});
