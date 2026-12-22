import { expect, test, type Page } from "@playwright/test";
const names = [
  "平江路",
  "众安桥",
  "伏羲琴茶馆",
  "大儒巷",
  "小飞虹",
  "远香堂",
  "荷风四面亭",
  "苏州博物馆",
];

function atlasButton(page: Page, name: string) {
  return page.locator("#atlas").getByRole("button", { name, exact: true });
}

async function expectWalkPosition(page: Page, name: string) {
  const atlas = page.locator("#atlas");
  await expect(atlas.locator(".chart-position")).toHaveText("当前位置 · " + name);
  await expect(atlas.locator(".chart-position")).toBeVisible();
  await expect(atlas.locator("[data-stop]")).toHaveCount(names.length);
  await expect(atlas.locator("[data-stop][aria-current], [data-stop].active")).toHaveCount(0);
  await expect(atlas.locator(".chart-caption")).toBeEmpty();
  await expect(atlas.locator(".chart-me")).toBeVisible();
  await expect
    .poll(async () => {
      const field = await atlas.locator(".chart-field").boundingBox();
      const arrow = await atlas.locator(".chart-me").boundingBox();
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

test("the standalone map restores Dongbei Street and shows garden markers across the boundary", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "world-suzhou:walk:v1",
      JSON.stringify({ x: -286.9, z: -1171.2, yaw: -1.82, pitch: -0.038 }),
    ),
  );
  await page.goto("/map?prefetch=0");
  await expectWalkPosition(page, "东北街");
  await atlasButton(page, "缩小地图").click();
  await expect(atlasButton(page, "地图标记 远香堂")).toBeVisible();
  await atlasButton(page, "平江街区").click();
  await expect(page.locator(".chart-me")).toBeHidden();
  await expect(page.locator(".chart-position")).toBeHidden();
  await atlasButton(page, "回到当前位置").click();
  await expectWalkPosition(page, "东北街");
  await expect(page.locator("#city")).not.toHaveAttribute("data-ready", "true");
});

test("opening the map after walking north on Pingjiang Road uses the live pose", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "world-suzhou:walk:v1",
      JSON.stringify({ x: -210.05, z: -1108, yaw: -0.1, pitch: -0.02 }),
    ),
  );
  await page.goto("/?prefetch=0");
  const city = page.locator("#city");
  await expect(city).toHaveAttribute("data-ready", "true");
  await page.keyboard.down("w");
  try {
    await expect
      .poll(async () => JSON.parse((await city.getAttribute("data-pose")) ?? "{}").z)
      .toBeLessThan(-1109);
  } finally {
    await page.keyboard.up("w");
  }
  // The city samples its data-pose attribute about ten times per second.
  // Compare with the first sample after stopping, before the map pauses rendering.
  const pose = await city.evaluate(
    (canvas) =>
      new Promise<{ x: number; z: number }>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve(JSON.parse(canvas.getAttribute("data-pose")!));
        });
        observer.observe(canvas, { attributeFilter: ["data-pose"] });
      }),
  );
  await page.keyboard.press("m");
  await expectWalkPosition(page, "平江路");
  const box = await page.locator(".chart-base").getAttribute("viewBox");
  const [x, z, width, height] = box!.split(" ").map(Number);
  expect(x! + width! / 2).toBeCloseTo(pose.x);
  expect(z! + height! / 2).toBeCloseTo(pose.z);
});

test("the street map selects a bridge, closes without changing position and returns by keyboard", async ({
  page,
}) => {
  await page.goto("/map?prefetch=0");
  const atlas = page.locator("#atlas");
  const chart = atlas.locator(".chart-base");
  await expect(chart).toHaveAttribute("viewBox", /.+/);
  for (const name of names) await expect(atlasButton(page, name)).toBeVisible();
  const before = await chart.getAttribute("viewBox");
  await atlas.locator(".chart-field").focus();
  await page.keyboard.press("ArrowRight");
  await expect(chart).not.toHaveAttribute("viewBox", before!);
  await atlasButton(page, "平江街区").click();
  await expect(chart).toHaveAttribute("viewBox", before!);
  const scene = /\/assets\/scene-[\w-]+\.js$/;
  const release = await holdModule(page, scene);
  try {
    await Promise.all([page.waitForRequest(scene), atlasButton(page, "地图标记 众安桥").click()]);
    await expect(page.locator("#atlas")).toBeHidden();
    await expect(page.locator("#waiting")).toBeVisible();
    await expect(page.locator("#city")).not.toHaveAttribute("data-ready", "true");
  } finally {
    release();
  }
  await expect(page.locator("#waiting")).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#city")).toHaveAttribute("data-ready", "true");
  await expect(page.locator("#location")).toHaveText("众安桥");
  await expect(page).toHaveURL(/place=bridge/);
  await page.keyboard.press("m");
  await expect(atlasButton(page, "众安桥")).toHaveAttribute("aria-current", "location");
  await page.keyboard.press("Escape");
  await expect(atlas).not.toBeVisible();
  await page.keyboard.press("m");
  await expect(atlas).toBeVisible();
  await page.keyboard.press("m");
  await expect(atlas).not.toBeVisible();
  await expect(page.locator("#location")).toHaveText("众安桥");
});

test("closing a pending transfer restores walking and a late response cannot replace a new visit", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.goto("/?prefetch=0");
  const city = page.locator("#city");
  await expect(city).toHaveAttribute("data-pose", /.+/, { timeout: 20_000 });
  await page.locator("#map").click();
  const district = /\/assets\/garden-[\w-]+\.js$/;
  const release = await holdModule(page, district);
  const atlas = page.locator("#atlas");
  const feedback = atlas.getByRole("status");
  try {
    await Promise.all([page.waitForRequest(district), atlasButton(page, "小飞虹").click()]);
    await expect(feedback).toContainText("正在前往小飞虹");
    await expect(feedback).toBeInViewport({ ratio: 1 });
    await atlasButton(page, "关闭游览图").click();
    await expect(atlas).toBeHidden();
    await turn(page);
    await page.locator("#map").click();
    await expect(atlas).toBeVisible();
    await expect(feedback).toBeEmpty();
    await atlasButton(page, "众安桥").click();
    await expect(atlas).toBeHidden();
    await expect(page.locator("#location")).toHaveText("众安桥");
    const finished = page.waitForEvent("requestfinished", (request) =>
      district.test(request.url()),
    );
    release();
    await finished;
    await turn(page);
    await expect(page.locator("#location")).toHaveText("众安桥");
    await expect(page).toHaveURL(/place=bridge/);
  } finally {
    release();
  }
});

test.describe("mobile atlas", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("all eight stops keep their labels on a small screen, including the museum entrance", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/map?place=museum&prefetch=0");
    const atlas = page.locator("#atlas");
    const museum = atlasButton(page, "苏博");
    await expect(museum).toHaveAttribute("aria-pressed", "true");
    await expect(atlas.locator("#sz-museum")).toBeInViewport({ ratio: 1 });
    await expect(atlas.locator("[data-stop] strong")).toHaveText(names);
    await expect(atlas.locator("[data-stop] span")).toHaveText([
      "1.03 km",
      "990 m",
      "1.16 km",
      "1.24 km",
      "160 m",
      "188 m",
      "196 m",
      "当前位置",
    ]);
    await expect(atlasButton(page, "苏州博物馆")).toHaveAttribute("aria-current", "location");
    for (const viewport of [
      { width: 320, height: 568 },
      { width: 568, height: 320 },
    ]) {
      await page.setViewportSize(viewport);
      for (const [area, stops] of [
        ["平江街区", names.slice(0, 4)],
        ["拙政园", names.slice(4, 7)],
        ["苏博", names.slice(7)],
      ] as const) {
        await atlasButton(page, area).tap();
        for (const stop of stops) {
          await expect(atlasButton(page, stop)).toBeInViewport({ ratio: 1 });
          const pin = atlasButton(page, "地图标记 " + stop);
          await expect(pin).toBeInViewport({ ratio: 1 });
          await expect(pin).not.toHaveClass(/compact/);
          await pin.tap({ trial: true });
        }
      }
      await atlasButton(page, "拙政园").press("Enter");
      await expect(museum).toHaveAttribute("aria-pressed", "false");
      await museum.press("Space");
      await expect(atlas.locator("#sz-museum")).toBeInViewport({ ratio: 1 });
    }
    await expect(page.locator("#city")).not.toHaveAttribute("data-ready", "true");
  });
  test("the northern Pingjiang section stays centred across rotation and a district change", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        "world-suzhou:walk:v1",
        JSON.stringify({ x: -210.05, z: -1108, yaw: -0.1, pitch: -0.02 }),
      ),
    );
    await page.goto("/map?prefetch=0");
    await expectWalkPosition(page, "平江路");
    await page.setViewportSize({ width: 844, height: 390 });
    await expectWalkPosition(page, "平江路");
    await atlasButton(page, "拙政园").tap();
    await expect(atlasButton(page, "地图标记 小飞虹")).toBeVisible();
    await atlasButton(page, "回到当前位置").tap();
    await expectWalkPosition(page, "平江路");
  });
  test("a tap opens the garden and a second destination returns to Pingjiang", async ({ page }) => {
    await page.goto("/map?prefetch=0");
    await atlasButton(page, "拙政园").tap();
    await expect(atlasButton(page, "地图标记 荷风四面亭")).toBeVisible();
    await atlasButton(page, "地图标记 小飞虹").tap();
    await expect(page.locator("#city")).toHaveAttribute("data-ready", "true");
    await expect(page.locator("#location")).toHaveText("小飞虹");
    await page.locator("#map").tap();
    await expect(atlasButton(page, "拙政园")).toHaveAttribute("aria-pressed", "true");
    await atlasButton(page, "平江路").tap();
    await expect(page.locator("#location")).toHaveText("平江路");
    await page.locator("#map").tap();
    await atlasButton(page, "关闭游览图").tap();
    await expect(page.locator("#atlas")).not.toBeVisible();
  });
});
