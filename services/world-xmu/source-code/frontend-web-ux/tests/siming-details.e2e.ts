import { expect, test } from "@playwright/test";
import { hall } from "../src/pages/home/shangxian";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true, effectiveType: "4g" },
    });
  });
});

test("walking into the eave range is not blocked by the lettering prefetch band", async ({
  page,
}) => {
  await page.goto("/?quality=balanced");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  const world = page.locator("#world");
  await expect(world).not.toHaveAttribute("data-jiannan-eaves", "ready");
  const reached = await page.evaluate(
    ({ x, z }) => window.game.teleport({ x, z: z + 104 }, 0),
    hall,
  );
  expect(reached).toBe(true);
  await expect(world).toHaveAttribute("data-jiannan-eaves", "ready", { timeout: 15000 });
  expect(await world.getAttribute("data-jiannan-letters")).toBeNull();
});

test("an unavailable carving leaves photo controls usable and retries after leaving", async ({
  page,
}) => {
  test.setTimeout(60000);
  const failed = /\/qunxian-carvings\.glb$/;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(failed, (route) => route.abort(), { times: 3 });
  await page.goto("/?quality=balanced&place=" + encodeURIComponent("群贤楼群"));
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-qunxian-carvings", "error", { timeout: 20000 });
  await page.locator("#nextView").click();
  await expect(page.locator("#caption")).toContainText("2 / 5");
  const choose = page.locator("#placeStudy");
  await choose.selectOption("芙蓉宿舍楼群");
  await expect(world).toHaveAttribute("data-furong-arcade", "ready");
  await choose.selectOption("群贤楼群");
  await expect(world).toHaveAttribute("data-qunxian-carvings", "ready");
  expect(errors).toEqual([]);
});
