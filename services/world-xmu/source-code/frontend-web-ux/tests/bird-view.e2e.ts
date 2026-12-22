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

test.describe("touch aerial directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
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
