import { test, expect, type Page } from "@playwright/test";
import { campusPlaces as places } from "../src/pages/home/campus-index";
import { checkWorld, fixtures } from "./siming-coverage";
import catalog from "../../../data/survey/xmu-map/places.json" with { type: "json" };

const aerial = "/?place=" + encodeURIComponent("思明鸟瞰");
async function choose(page: Page, name: string) {
  await page.locator("#birdSearch").fill(name);
  await page.locator("#birdList button").first().click();
  await expect(page.locator("#birdDetails")).toBeVisible();
}
test("Esc opens a lazy aerial directory, pans independently and returns to the player", async ({
  page,
}) => {
  const files: string[] = [];
  page.on("request", (r) => files.push(r.url()));
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  expect(files.some((v) => /bird-view|aerial-forest|campus-index/.test(v))).toBe(false);
  const before = await page.evaluate(() => window.game.snapshot());
  await page.keyboard.press("Escape");
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
  await expect(page.locator("#world")).toHaveAttribute("data-grove", /^\d{5,}$/);
  await expect(page.locator("#world")).toHaveAttribute("data-quality", "high");
  const north = page.locator("#birdNorth");
  const angle = await north.getAttribute("style");
  await page.locator("#birdRotate").click();
  await expect(north).not.toHaveAttribute("style", angle!);
  await page.locator("#birdNorth").click();
  await expect(north).toHaveAttribute("style", /rotate\(0rad\)/);
  await page.locator("#birdReset").click();
  await expect(north).toHaveAttribute("style", angle!);
  const marker = page.locator("#birdLabels [data-key=s385234]");
  const start = await marker.getAttribute("style");
  await page.locator("#birdZoomIn").click();
  await expect(marker).not.toHaveAttribute("style", start!);
  const enlarged = await marker.getAttribute("style");
  await page.mouse.move(510, 200);
  await page.mouse.down();
  await page.mouse.move(550, 224, { steps: 5 });
  await page.mouse.up();
  await expect(marker).not.toHaveAttribute("style", enlarged!);
  await page.locator("#birdReset").click();
  await expect(marker).toHaveAttribute("style", start!);
  await page.locator("#birdNames").click();
  await expect(page.locator("#birdLabels button")).toHaveCount(0);
  await page.locator("#birdNames").click();
  await page.locator("#birdLabels [data-key=b377588]").click();
  await expect(page.locator("#birdName")).toContainText("颂恩楼");
  await page.locator("#birdStar").click();
  await page.locator("#birdDirectory").click();
  await expect(page.locator("#birdCount")).toHaveText(places.length + " 处");
  await page.keyboard.press("Escape");
  await expect(page.locator("#birdResults")).toBeHidden();
  await expect(page.locator("#bird")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#bird")).toBeHidden();
  await expect(page.locator("#hud")).toBeVisible();
  const after = await page.evaluate(() => window.game.snapshot());
  expect(after.car).toEqual(before.car);
  expect(after.player).toEqual(before.player);
  await page.goto(aerial);
  await page.locator("#birdStarred").click();
  await expect(page.locator("#birdCount")).toHaveText("1 处");
  await page.locator("#birdList button").click();
  await expect(page.locator("#birdStar")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#birdScene").click();
  await expect(page.locator("#caption")).toContainText("颂恩楼");
  await page.keyboard.press("Escape");
  await expect(page.locator("#hud")).toBeVisible();
  expect(files.some((v) => v.includes("/api/save"))).toBe(false);
});

test("all public Siming records have reachable exterior starts and valid view links", async ({
  page,
}) => {
  await page.goto(aerial);
  await expect(page.locator("#bird")).toBeVisible();
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
  expect(await page.evaluate(checkWorld, fixtures())).toEqual([]);
  await page.locator("#birdDirectory").click();
  await expect(page.locator("#birdList button")).toHaveCount(places.length);
  expect(new Set(catalog.map((p) => p.key)).size).toBe(349);
  expect(new Set(places.map((p) => p.key)).size).toBe(places.length);
  expect(places.length).toBeGreaterThanOrEqual(354);
  const invalid = await page.evaluate((rows) => {
    const menu = document.querySelector<HTMLSelectElement>("#placeStudy")!;
    const available = Array.from(menu.options, (o) => o.value);
    const bad: string[] = [];
    for (const r of rows) {
      const [x, z] = r.walk as [number, number];
      const game = window.game;
      if (
        !game.walkTo({ x, z }, Math.atan2(r.x - x, z - r.z)) ||
        Math.hypot(game.player.x - x, game.player.z - z) > 0.01 ||
        game.underground ||
        game.boating ||
        game.biking ||
        game.driving
      )
        bad.push(r.key);
      if (r.view) {
        const q = new URLSearchParams(r.view);
        const key =
          q.get("place") ??
          ["scene", "gate", "college"]
            .map((k) => (q.has(k) ? k + "-" + q.get(k) : ""))
            .find(Boolean);
        if (!key || !available.includes(key)) bad.push(r.key + " " + r.view);
      }
    }
    return bad;
  }, places);
  expect(invalid).toEqual([]);
  await page.locator("#birdFilter").selectOption("校门");
  await expect(page.locator("#birdCount")).toHaveText("9 处");
  await page.locator("#birdFilter").selectOption("");
  await choose(page, "法学院");
  await expect(page.locator("#birdSource")).toHaveAttribute(
    "href",
    /^https:\/\/map\.xmu\.edu\.cn\/#\/detail\/fireBound\/\d+$/,
  );
  const before = await page.evaluate(() => window.game.player);
  const target = await page.locator("#birdName").innerText();
  await page.locator("#birdPoint").click();
  await expect(page.locator("#destination")).toContainText(target);
  expect(await page.evaluate(() => window.game.player)).toEqual(before);
});

test("find stairs by name and walk from the side entrance lane", async ({ page }) => {
  await page.goto(aerial);
  await page.locator("#birdDirectory").click();
  await page.locator("#birdSearch").fill("楼梯");
  for (const key of ["b382415", "science-side", "b389962", "b382450"])
    await expect(page.locator(`#birdList [data-key="${key}"]`)).toHaveCount(1);
  await expect(page.locator('#birdList [data-key="b382415"]')).toContainText("西广场大阶");
  await expect(page.locator('#birdList [data-key="science-side"]')).toContainText("芙蓉路南梯");
  await choose(page, "科学艺术中心西面楼梯");
  await expect(page.locator("#birdAlias")).toContainText("映雪楼");
  await expect(page.locator("#birdKind")).toContainText("西广场大阶");
  const bearing = () =>
    page.locator("#birdNorth").evaluate((el) => parseFloat(el.style.transform.slice(7)));
  // The plaza is west of the building. The side stair faces Furong Road.
  await expect.poll(bearing).toBeLessThan(-Math.PI / 2);
  await choose(page, "科艺中心二楼入口");
  await expect(page.locator("#birdName")).toHaveText("科艺中心侧梯");
  await expect(page.locator("#birdAlias")).toContainText("芙蓉路");
  await expect.poll(async () => Math.abs(await bearing())).toBeLessThan(Math.PI / 4);
  await page.locator("#birdWalk").click();
  await expect(page.locator("#bird")).toBeHidden();
  const base = await page.evaluate(() => window.game.height);
  await page.keyboard.down("w");
  try {
    await page.waitForFunction((y) => window.game.height > y + 3.3, base);
  } finally {
    await page.keyboard.up("w");
  }
  await expect(page.locator("#location")).toHaveText("科艺中心侧梯");
});

test.describe("touch aerial directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("the south entrance pin stays over the same building after phone rotation", async ({
    page,
  }) => {
    await page.goto(aerial + "&site=science-side");
    const pin = page.locator('#birdLabels [data-key="science-side"].selected');
    await expect(pin).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    const centre = () =>
      pin.evaluate((el) => {
        const b = el.getBoundingClientRect();
        return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
      });
    // A stale portrait projection puts the pin underneath the compass.
    await expect.poll(async () => (await centre())[0]).toBeGreaterThan(422);
    await pin.tap({ trial: true });
    const rotated = await centre();
    await page.locator("#birdClear").tap();
    await expect(pin).toHaveCount(0);
    await choose(page, "科艺中心南梯");
    await expect.poll(centre).toEqual(rotated);
  });
  test("west steps and other entrance pins stay clear of controls in short landscape", async ({
    page,
  }) => {
    await page.goto(aerial + "&site=b382415");
    await expect(page.locator("#birdWalk")).toBeVisible();
    const pin = page.locator("#birdLabels .selected");
    const check = async (key: string) => {
      await expect(pin).toHaveAttribute("data-key", key);
      await pin.tap({ trial: true });
      await page.locator("#birdWalk").tap({ trial: true });
      await expect
        .poll(() =>
          page.locator("#birdDetails").evaluate((el) => el.scrollHeight - el.clientHeight),
        )
        .toBeLessThanOrEqual(1);
    };
    await page.setViewportSize({ width: 874, height: 315 });
    await check("b382415");
    await page.setViewportSize({ width: 568, height: 320 });
    await check("b382415");
    for (const [query, key] of [
      ["科艺中心南梯", "science-side"],
      ["芙蓉餐厅三楼", "b389962"],
      ["南光餐厅二楼", "b382450"],
    ] as const) {
      await choose(page, query);
      await check(key);
    }
  });
  test("deep link, nearby medical buildings, aliases, walk and device save", async ({ page }) => {
    const saves: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/save")) saves.push(r.url());
    });
    await page.goto(aerial + "&site=b377588");
    await expect(page.locator("#birdName")).toContainText("颂恩楼");
    await expect(page.locator("#world")).toHaveAttribute("data-quality", "mobile");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
    expect(await page.evaluate(checkWorld, fixtures())).toEqual([]);
    await page.locator("#birdReset").tap();
    await choose(page, "科艺中心西梯");
    await expect(page.locator("#birdAlias")).toContainText("西广场");
    await choose(page, "芙蓉餐厅三楼楼梯");
    await expect(page.locator("#birdAlias")).toContainText("向右折返上三楼");
    await choose(page, "南光餐厅室内楼梯");
    await expect(page.locator("#birdAlias")).toContainText("半层平台");
    await choose(page, "AED");
    await expect(page.locator("#birdPoint")).toBeHidden();
    await expect(page.locator("#birdAlias")).toContainText("急救设备");
    await choose(page, "海滨一号楼");
    await expect(page.locator("#birdName")).toHaveText("海滨01");
    await choose(page, "水上训练基地");
    await expect(page.locator("#birdName")).toHaveText("水上运动中心");
    await expect(page.locator("#birdSource")).toBeHidden();
    await page.locator("#birdWalk").tap();
    await expect(page.locator("#bird")).toBeHidden();
    await expect(page.locator("#destination")).toContainText("水上运动中心");
    const position = await page.evaluate(() => window.game.player);
    expect(
      await page.evaluate(() => window.game.driving || window.game.boating || window.game.flying),
    ).toBe(false);
    await page.goto("/");
    await expect(page.locator("#hud")).toBeVisible();
    expect(await page.evaluate(() => window.game.player)).toEqual(position);
    expect(saves).toEqual([]);
  });
});
