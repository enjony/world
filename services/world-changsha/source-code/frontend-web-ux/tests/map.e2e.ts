import { expect, test, type Page } from "@playwright/test";

const atlasButton = (page: Page, name: string) =>
  page.locator("#atlas").getByRole("button", { name, exact: true });
const names = ["杜甫江阁", "临江长廊", "六角亭", "坡子街", "太平老街", "橘子洲大桥", "橘子洲"];

async function centered(page: Page) {
  await expect(page.locator(".chart-me")).toBeVisible();
  await expect
    .poll(async () => {
      const field = await page.locator(".chart-field").boundingBox();
      const arrow = await page.locator(".chart-me").boundingBox();
      if (!field || !arrow) return Infinity;
      return Math.hypot(
        arrow.x + arrow.width / 2 - field.x - field.width / 2,
        arrow.y + arrow.height / 2 - field.y - field.height / 2,
      );
    })
    .toBeLessThan(1);
}

// Keep one real response pending until the UI has been checked. No sleep
// is needed, even with a fast local server and a warm browser cache.
async function holdModule(page: Page, pattern: RegExp) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(pattern, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}

async function turn(page: Page) {
  const city = page.locator("#city");
  const yaw = async () => JSON.parse((await city.getAttribute("data-pose"))!).yaw as number;
  const before = await yaw();
  await page.keyboard.down("e");
  try {
    await expect.poll(yaw).not.toBe(before);
  } finally {
    await page.keyboard.up("e");
  }
}

test("the independent atlas opens without the 3D renderer and covers all seven landings", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (req) => requests.push(new URL(req.url()).pathname));
  await page.goto("/map?prefetch=0");
  const base = page.locator(".chart-base");
  await expect(base).toHaveAttribute("viewBox", /.+/);
  await expect(page).toHaveTitle("星城游览图 · 星城漫游");
  for (const name of names) await expect(atlasButton(page, name)).toBeVisible();
  await expect(atlasButton(page, "杜甫江阁")).toHaveAttribute("aria-current", "location");
  await expect(base.locator(".map-park path")).toHaveCount(0);
  expect(requests.some((path) => /\/park-.*\.js$/.test(path))).toBe(false);
  const start = await base.getAttribute("viewBox");
  await page.locator(".chart-field").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(base).not.toHaveAttribute("viewBox", start!);
  await atlasButton(page, "江阁").click();
  await expect(base).toHaveAttribute("viewBox", start!);
  await atlasButton(page, "老街").click();
  await expect(atlasButton(page, "地图标记 太平老街")).toBeVisible();
  await atlasButton(page, "橘子洲区域").click();
  await expect(atlasButton(page, "地图标记 橘子洲大桥")).toBeVisible();
  await expect(base.locator(".map-park path").first()).toBeAttached();
  await atlasButton(page, "全图").click();
  for (const name of names) await expect(atlasButton(page, "地图标记 " + name)).toBeVisible();
  await expect(page.locator("#city")).not.toHaveAttribute("data-ready", "true");
  expect(
    requests.filter((path) =>
      /\/(?:scene|three|island|terrain|workshop|blocks|geometry-reader)[.\-_]|\.glb$/i.test(path),
    ),
  ).toEqual([]);
});

test("map pins enter the bridge and return to the pavilion by keyboard", async ({ page }) => {
  await page.goto("/map?prefetch=0");
  await atlasButton(page, "橘子洲区域").click();
  const scene = /\/assets\/scene-[\w-]+\.js$/;
  const release = await holdModule(page, scene);
  try {
    await Promise.all([
      page.waitForRequest(scene),
      atlasButton(page, "地图标记 橘子洲大桥").click(),
    ]);
    await expect(page.locator("#atlas")).toBeHidden();
    await expect(page.locator("#waiting")).toBeVisible();
    await expect(page.locator("#city")).not.toHaveAttribute("data-ready", "true");
  } finally {
    release();
  }
  await expect(page.locator("#waiting")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 15000 });
  await expect(page.locator("#location")).toHaveText("橘子洲大桥");
  await expect(page).toHaveURL(/place=bridge/);
  await page.keyboard.press("m");
  await expect(atlasButton(page, "橘子洲大桥")).toHaveAttribute("aria-current", "location");
  await atlasButton(page, "杜甫江阁").press("Enter");
  await expect(page.locator("#location")).toHaveText("杜甫江阁");
  await expect(page).toHaveURL(/place=jiangge/);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#atlas")).toBeHidden();
});

test("closing a pending transfer restores walking and a late response cannot replace a new visit", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.goto("/?prefetch=0");
  const city = page.locator("#city");
  await expect(city).toHaveAttribute("data-pose", /.+/, { timeout: 20_000 });
  await page.locator("#map").click();
  const district = /\/assets\/markets-[\w-]+\.js$/;
  const release = await holdModule(page, district);
  const atlas = page.locator("#atlas");
  const feedback = atlas.getByRole("status");
  try {
    await Promise.all([page.waitForRequest(district), atlasButton(page, "太平老街").click()]);
    await expect(feedback).toContainText("正在前往太平老街");
    await expect(feedback).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    await expect(atlas).toBeHidden();
    await turn(page);
    await page.locator("#map").click();
    await expect(atlas).toBeVisible();
    await expect(feedback).toBeEmpty();
    await atlasButton(page, "临江长廊").click();
    await expect(atlas).toBeHidden();
    await expect(page.locator("#location")).toHaveText("临江长廊");
    const finished = page.waitForEvent("requestfinished", (request) =>
      district.test(request.url()),
    );
    release();
    await finished;
    await turn(page);
    await expect(page.locator("#location")).toHaveText("临江长廊");
    await expect(page).toHaveURL(/place=gallery/);
  } finally {
    release();
  }
});

test.describe("touch atlas", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("a saved ramp position survives district changes and rotation without selecting a distant landmark", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        "world-changsha:walk:v1",
        JSON.stringify({ x: -720, z: -949.1, yaw: -0.42, pitch: 0 }),
      ),
    );
    await page.goto("/map?prefetch=0");
    await expect(page.locator(".chart-position")).toHaveText("当前位置 · 橘子洲大桥");
    await expect(page.locator("[data-stop][aria-current]")).toHaveCount(0);
    await centered(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await centered(page);
    await atlasButton(page, "江阁").tap();
    await expect(page.locator(".chart-me")).toBeHidden();
    await atlasButton(page, "回到当前位置").tap();
    await centered(page);
  });
  test("a tap visits the old street and the map returns to the island", async ({ page }) => {
    await page.goto("/map?prefetch=0");
    await atlasButton(page, "老街").tap();
    await atlasButton(page, "地图标记 太平老街").tap();
    await expect(page.locator("#city")).toHaveAttribute("data-ready", "true", { timeout: 15000 });
    await expect(page.locator("#location")).toHaveText("太平老街");
    await page.locator("#map").tap();
    await atlasButton(page, "橘子洲").tap();
    await expect(page.locator("#location")).toHaveText("橘子洲");
    await page.locator("#map").tap();
    await atlasButton(page, "关闭游览图").tap();
    await expect(page.locator("#atlas")).toBeHidden();
  });
});
