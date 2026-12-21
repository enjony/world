import { expect, test } from "@playwright/test";
import { stops } from "../src/pages/home/game";
import { map, inside } from "../src/pages/home/geography";

const views: [string, number, number, number, number][] = [
  ["danan", -763.11, -518.05, 1.972, 0.025],
  ["lake", -528, -243, -1.181, -0.118],
  ["temple", -862, -616, 0.144, -0.035],
  ["towers", -1410, -175, -1.47, -0.42],
  ["jiannan", -737, 100, 0.158, -0.11],
  ["songen", -722, -320, -1.146, -0.62],
  ["beach", -276, 259, 3.46, 0.12],
  ["west", -1180, -318, 2.026, -0.015],
  ["qunxian", -988, -222, 0.46, -0.14],
  ["baicheng", -288, 128, 2.98, 0.05],
  ["yanwu", -975, -95, 0.49, -0.01],
  ["plaza", -501, -96, 0.5, -0.055],
  ["shangxian", -734, 77, 3.18, 0.065],
];
test("Siming viewpoints match mapped approaches and show rendered 3D", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length > 0,
  );
  for (const [label, x, z, view, pitch] of views) {
    const collision = await page.evaluate(
      ({ x, z, view, pitch }) => {
        const g = window.game;
        g.reset();
        g.player = { x, z, yaw: view };
        g.view = view;
        g.pitch = pitch;
        return g.solid(x, z, 0.34);
      },
      { x, z, view, pitch },
    );
    expect(collision, label).toBe(false);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const frame = await page.screenshot({
      path: info.outputPath(label + ".jpg"),
      type: "jpeg",
      quality: 88,
      mask: [page.locator("#notice")],
    });
    expect(frame.length, label).toBeGreaterThan(30000);
  }
  expect(errors).toEqual([]);
});
test("Danan–Baicheng alignment, lake and stadium are geographically anchored", () => {
  const road = map.roads.find(([id]) => id === 167145465)![3];
  expect(road).toContainEqual([-283.3, 155]);
  const plaza = stops.find((s) => s.name === "三家村广场");
  expect(plaza).toMatchObject({ x: -493.5, z: -98.7 });
  const gate = stops[0]!;
  expect(gate.x / 101390 + 118.1).toBeCloseTo(118.09264, 5);
  expect(24.437 - gate.z / 110760).toBeCloseTo(24.4416, 5);
  const field = map.fields.find(([id]) => id === 1485932619)![1];
  expect(inside(field, -734.5, 94.7)).toBe(true);
  expect(inside(map.water.find(([id]) => id === 177695044)![1], -630, -244)).toBe(true);
  expect(
    map.buildings.find(([id]) => id === 560033573)![2].every(([, z]) => z < field[0]![1]),
  ).toBe(true);
});

const photographs = [
  "大南校门",
  "芙蓉湖",
  "建南大会堂",
  "群贤校门",
  "南普陀寺",
  "白城沙滩",
  "世茂双子塔",
  "白城校门",
  "演武场",
  "群贤楼群",
  "三家村广场",
  "颂恩楼",
  "上弦场",
  "自钦楼",
  "思明校区",
  "凌云路",
  "情人谷",
  "水库",
  "艺术学院",
  "法学院",
  "芙蓉隧道",
  "厦大学生公寓",
  "厦大海韵校区",
  "凌云隧道",
];
test("photo tour renders every viewpoint, wraps and returns to the same game", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /shader error|GL_INVALID/i.test(m.text())) errors.push(m.text());
  });
  await page.goto("/?quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready");
  await expect(page.locator("#world")).toHaveAttribute("data-cascades", "3");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  await page.locator("#pause").click();
  const initial = await page.evaluate(() => window.game.snapshot());
  await page.locator("#photos").click();
  await expect(page.locator("#hud")).toBeHidden();
  for (const [i, name] of photographs.entries()) {
    await expect(page.locator("#caption")).toContainText(name);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const frame = await page.screenshot({
      path: info.outputPath("photograph-" + i + ".jpg"),
      type: "jpeg",
      quality: 90,
    });
    expect(frame.length, name).toBeGreaterThan(30000);
    if (i % 2) await page.keyboard.press("ArrowRight");
    else await page.locator("#nextView").click();
  }
  await expect(page.locator("#caption")).toContainText(photographs[0]!);
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#caption")).toContainText(photographs.at(-1)!);
  await page.keyboard.press("Escape");
  await expect(page.locator("#viewfinder")).toBeHidden();
  await expect(page.locator("#vehicle")).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(initial);
  expect(errors).toEqual([]);
});

test("mobile profile never downloads desktop maps or enables desktop passes", async ({
  browser,
  baseURL,
}) => {
  const p = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/150.0.0.0 Mobile Safari/537.36",
  });
  const files: string[] = [];
  p.on("request", (r) => files.push(r.url()));
  await p.goto("/?quality=high");
  const canvas = p.locator("#world");
  await expect(canvas).toHaveAttribute("data-quality", "mobile");
  await expect(canvas).toHaveAttribute("data-ao", "off");
  await expect(canvas).toHaveAttribute("data-ssr", "off");
  await expect(canvas).toHaveAttribute("data-cascades", "1");
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.width * el.height)).toBeLessThan(
    822000,
  );
  await p.locator("#pause").tap();
  await p.locator("#photos").tap();
  await p.locator("#nextView").tap();
  await expect(p.locator("#caption")).toContainText("芙蓉湖");
  await p.locator("#endView").tap();
  await expect(p.locator("#enter")).toBeVisible();
  expect(files.filter((url) => url.includes("/materials/") || url.includes("/desktop.ts"))).toEqual(
    [],
  );
  await p.close();
});
