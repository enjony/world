import { expect, test } from "@playwright/test";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";

// Trace the approaches with the rendered furniture, trees and graded building collisions loaded.
const approaches: Record<string, [number, number][][]> = {
  mail: [
    [[-1146.1, -345.52]],
    [
      [-1145, -333],
      [-1146.9, -310.5],
    ],
    [
      [-1150, -341.3],
      [-1155.52, -344],
      [-1156.78, -349.75],
      [-1158.61, -358.66],
      [-1157.55, -359.93],
    ],
  ],
  "law-courts": [
    [
      [336, 347.75],
      [320.8, 348.28],
      [351, 347.23],
    ],
    [
      [335.53, 334.76],
      [350.1, 334.25],
      [354.8, 334.3],
      [354.5, 324],
    ],
  ],
  "yanwu-basket": [
    [
      [-1108.01, -103.2],
      [-1042.2, -71.6],
      [-1153.1, -124.6],
    ],
  ],
  "zengcuoan-teaching": [
    [
      [1102, -270],
      [1084, -266],
      [1084, -273],
    ],
  ],
  yifu: [
    [[-635.76, -409.74]],
    [
      [-616.92, -418.25],
      [-626.06, -422.29],
      [-625.06, -424.56],
    ],
    [
      [-614.45, -404.04],
      [-605.81, -401.32],
      [-592.82, -401.04],
      [-586.41, -401.93],
    ],
  ],
};
const sites = [
  ["群贤门信箱", "b391447", "厦大信箱", "mail", 3, "厦大信箱"],
  ["法学院篮球场", "law-courts", "法学院球场旧景", "law-courts", 3, "法学院球场旧景"],
  ["演武运动场篮球场", "yanwu-basket", "演武篮球场", "yanwu-basket", 3, "演武篮球场"],
  ["逸夫楼大堂", "b382466", "逸夫楼", "yifu", 4, "逸夫楼"],
  ["海韵北区教工住宅", "haiyun-housing", "海韵北区住宅", "haiyun-housing", 5, "海韵北区住宅"],
  ["厦大华侨之家", "b393354", "华侨之家", "huaqiao", 3, "华侨之家"],
  ["思源谷攀岩场", "climbing", "攀岩基地", "climbing", 3, "攀岩基地"],
  ["建南矿泉水厂", "b390058", "建南矿泉水公司", "jiannan-water", 3, "建南矿泉水公司"],
  ["思源谷花圃", "b390053", "厦大花圃", "nursery", 4, "厦大花圃"],
  [
    "海韵学生公寓分馆",
    "b390034",
    "曾厝垵学生公寓教学楼",
    "zengcuoan-teaching",
    4,
    "曾厝垵学生公寓教学楼",
  ],
  ["大南幼儿园", "b389862", "厦大幼儿园（大南）", "danan-kindergarten", 3, "厦大幼儿园（大南）"],
  ["海滨小区", "b510887", "海滨小区", "haibin-residences", 3, "海滨16"],
] as const;
for (const phone of [false, true]) {
  test.describe(phone ? "touch" : "desktop", () => {
    test.use(
      phone
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
          }
        : {},
    );
    for (const [query, key, title, id, views, pin] of sites)
      test(query + " lands at its own campus, in the gallery and on foot", async ({ page }) => {
        const saves: string[] = [],
          errors: string[] = [];
        page.on("request", (r) => {
          if (r.url().includes("/api/save")) saves.push(r.url());
        });
        page.on("pageerror", (e) => errors.push(e.message));
        const choose = (q: string) => (phone ? page.locator(q).tap() : page.locator(q).click());
        await page.goto("/?place=" + encodeURIComponent(query));
        const scene = page.locator("#sceneName");
        await expect(scene).toHaveText(title, { timeout: 30000 });
        await expect(page.locator("#placeStudy")).toHaveValue("scene-" + id);
        await expect(page.locator("#world")).toHaveAttribute(
          "data-quality",
          phone ? "mobile" : "high",
        );
        for (let i = 1; i <= views; i++) {
          if (i > 1) await choose("#nextView");
          await expect(page.locator("#caption")).toContainText(i + " / " + views);
        }
        await choose("#visitSite");
        await expect(page.locator("#hud")).toBeVisible();
        const place = campusPlaces.find((p) => p.key === key)!;
        const { x, z } = walkStart(place);
        await choose("#pause");
        await choose("#birdOpen");
        const find = async () => {
          await page.locator("#birdSearch").fill(query);
          await choose("#birdList [data-key=" + key + "]");
          await expect(page.locator("#birdName")).toContainText(pin);
        };
        await find();
        await choose("#birdScene");
        await expect(scene).toHaveText(title);
        await choose("#visitSite");
        await choose("#pause");
        await choose("#birdOpen");
        await find();
        await choose("#birdWalk");
        await expect(page.locator("#hud")).toBeVisible();
        await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
        if (id !== "danan-kindergarten") {
          await expect(page.locator("#location")).toHaveText(pin);
          if (phone && id === "jiannan-water") {
            const lines = await page.locator("#location").evaluate((node) => {
              const range = document.createRange();
              range.selectNodeContents(node);
              return range.getClientRects().length;
            });
            expect(lines).toBe(1);
          }
          await choose("#reportIssue");
          await expect(page.locator("#issueScene")).toHaveText(pin);
          await choose("#issueClose");
        }
        for (const path of approaches[id] ?? []) {
          const blocked = await page.evaluate((points) => {
            const g = window.game;
            let { x, z } = g.player;
            for (const [a, b] of points) {
              const n = Math.ceil(Math.hypot(a - x, b - z) * 2);
              for (let i = 0; i <= n; i++) {
                const u = x + ((a - x) * i) / n,
                  v = z + ((b - z) * i) / n;
                if (g.solid(u, v, 0.36)) return [u, v];
              }
              x = a;
              z = b;
            }
            return null;
          }, path);
          expect(blocked).toBeNull();
        }
        const pos = await page.evaluate(() => window.game.player);
        expect(pos.x).toBeCloseTo(x, 1);
        expect(pos.z).toBeCloseTo(z, 1);
        if (place.look) expect(pos.yaw).toBeCloseTo(walkStart(place).yaw, 3);
        await page.goto("/");
        await expect(page.locator("#hud")).toBeVisible({ timeout: 30000 });
        expect(await page.evaluate(() => window.game.player)).toEqual(pos);
        expect(errors).toEqual([]);
        expect(saves).toEqual([]);
      });
  });
}
