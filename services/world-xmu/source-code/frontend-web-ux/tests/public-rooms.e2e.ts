import { expect, test } from "@playwright/test";
import { allSchools, galleryEntry, rows, type Front } from "../src/pages/home/public-places";
import { furongHouses, gardenGates } from "../src/pages/home/furong-plan";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { stored } from "./local-progress";
import { walkControls } from "./walk-controls";

const map = "/?place=" + encodeURIComponent("思明鸟瞰");
type Stop = [u: number, v: number, level?: 1 | 2];
type Visit = { name: string; frame: Front; start: ReturnType<typeof walkStart>; path: Stop[] };
function survey() {
  const visits: Visit[] = [];
  const at = (key: string) => walkStart(campusPlaces.find((p) => p.key === key)!);
  for (const row of rows) {
    const { u, approach } = galleryEntry(row);
    const path: Stop[] = [[u, -1.72, 1]];
    for (const unit of row.shops) {
      path.push([unit.u, -1.72, 1], [unit.u, -5.42, 1], [unit.u, -1.72, 1]);
    }
    path.push([u, -1.72, 1], [u, approach]);
    visits.push({ name: row.label, frame: row, start: at(row.building), path });
    for (const { key, title, u, approach, brand } of row.shops) {
      const last = brand === "market" || brand === "grocer" ? -8 : -6.06;
      visits.push({
        name: title,
        frame: row,
        start: at(key),
        path: [
          [u, last, 1],
          [u, -1.72, 1],
          [u, approach],
        ],
      });
    }
  }
  for (const school of allSchools) {
    const count = school.width >= 43 ? 2 : 1;
    const w = (school.width / 2 - 2.22) / count;
    const path: Stop[] = [[0, -1.72, 1]];
    for (const level of [1, 2] as const) {
      const u = 2 + w / 2;
      if (level === 2) path.push([0, -11.1, 2], [u, -11.1, 2], [u, -1.72, 2]);
      for (const side of [-1, 1])
        for (let j = 0; j < count; j++) {
          const x = side * (2 + (j + 0.5) * w);
          path.push([x, -1.72, level], [x, -6.3, level], [x, -1.72, level]);
        }
      if (level === 2) path.push([u, -1.72, 2], [u, -11.1, 2], [0, -11.1, 2]);
      path.push([0, -1.72, 1]);
    }
    path.push([0, school.approach]);
    visits.push({ name: school.title, frame: school, start: at(school.key), path });
  }
  for (const [i, [x, z, yaw, w, d]] of furongHouses.entries()) {
    const [a, b] = gardenGates(w),
      v = d / 2 + 4.45,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const k of [-1, 1])
      for (const reverse of [false, true]) {
        const left = k * (reverse ? b : a),
          right = k * (reverse ? a : b);
        visits.push({
          name: "芙蓉" + (i + 1) + "号楼 / " + left,
          frame: { x, z, yaw },
          start: { x: x + c * left + s * v, z: z - s * left + c * v, yaw: -yaw },
          path: [
            [left, d / 2 - 1.35, 1],
            [right, d / 2 - 1.35, 1],
            [right, v],
          ],
        });
      }
  }
  return visits;
}

for (const tier of ["mobile", "high"] as const) {
  const touch = tier === "mobile";
  test.describe(tier, () => {
    test.describe.configure({ timeout: 130000 });
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("walk the complete district including planted trees, guide façades and both ends of every arcade", async ({
      page,
    }) => {
      await page.goto("/?quality=" + tier);
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 50000,
      });
      await page.waitForFunction(() => window.game?.walks);
      const failures = await page.evaluate((trips) => {
        const g = window.game,
          oldCrowd = g.crowd;
        const issues: string[] = [];
        // Freeze only passers-by for this synchronous static geometry check.
        g.crowd = undefined;
        try {
          for (const { name, start, frame, path } of trips) {
            g.reset();
            if (
              !g.walkTo(start, start.yaw) ||
              Math.hypot(start.x - g.player.x, start.z - g.player.z) > 0.001
            ) {
              issues.push(name + " arrival");
              continue;
            }
            const c = Math.cos(frame.yaw),
              s = Math.sin(frame.yaw);
            for (const [u, v, level] of path) {
              const x = frame.x + u * c + v * s,
                z = frame.z - u * s + v * c;
              const distance = () => Math.hypot(x - g.player.x, z - g.player.z);
              // Size the simulation by distance, including traversals between
              // two shops on opposite ends of a 78 m covered gallery.
              const limit = Math.ceil(60 * (distance() / 2 + 3));
              for (let j = 0; j < limit && distance() > 0.067; j++) {
                const before = g.height;
                g.view = Math.atan2(x - g.player.x, g.player.z - z);
                g.tick(1 / 60, 0, Math.min(1, distance() * 2.43), false, false);
                if (Math.abs(g.height - before) > 0.246) {
                  issues.push(name + " discontinuity");
                  break;
                }
              }
              if (distance() > 0.07 || level !== g.footSupport?.floor) {
                issues.push(
                  [name, u, v, level, "stopped", g.player.x, g.player.z, g.footSupport?.floor].join(
                    " ",
                  ),
                );
                break;
              }
              if (level) {
                const save = g.snapshot(),
                  h = g.height;
                g.restore(save);
                if (
                  Math.abs(h - g.height) > 0.001 ||
                  distance() > 0.07 ||
                  level !== g.footSupport?.floor
                )
                  issues.push(name + " resume");
              }
            }
          }
        } finally {
          g.crowd = oldCrowd;
        }
        return issues;
      }, survey());
      expect(failures).toEqual([]);
    });

    test("map search, walk into a campus bank and market and leave through the same door", async ({
      page,
    }) => {
      await page.goto(map + "&quality=" + tier);
      const hit = (s: string) => (touch ? page.tap(s) : page.click(s));
      for (const [i, unit] of rows[0]!.shops.entries()) {
        if (i) {
          await hit("#pause");
          await hit("#birdOpen");
        }
        await page.locator("#birdSearch").fill(i ? "生活超市" : "校内的银行");
        await expect(page.locator("#birdList button")).toHaveCount(i ? 2 : 3);
        await hit('#birdList button[data-key="' + unit.key + '"]');
        await expect(page.locator("#birdAlias")).toContainText("室内");
        await hit("#birdWalk");
        await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
          timeout: 50000,
        });
        const move = await walkControls(page, rows[0]!, touch);
        await move("w", -1.68);
        await move("w", -5.46, true);
        await expect(page.locator("#location")).toHaveText(unit.title);
        await expect(page.locator("#destination")).toContainText(i ? "收银" : "自助区");
        await expect(page.locator("#bearing")).toBeHidden();
        await expect(page.locator("#bike")).toBeHidden();
        await expect(page.locator("#flight")).toBeHidden();
        await hit("#perspective");
        await move("s", unit.approach);
        await expect(page.locator("#location")).toHaveText("芙蓉楼群");
        await expect(page.locator("#destination")).not.toContainText(unit.sign);
        await expect(page.locator("#bike")).toBeVisible();
      }
    });
    test("walk into class, change camera without releasing movement, reload upstairs and descend", async ({
      page,
    }) => {
      const school = touch ? allSchools[1]! : allSchools[0]!;
      const x = 2 + (school.width / 2 - 2.22) / 4;
      await page.goto(map + "&site=" + school.key + "&quality=" + tier);
      const hit = (s: string) => (touch ? page.tap(s) : page.click(s));
      await expect(page.locator("#birdAlias")).toContainText("二楼");
      await hit("#birdWalk");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 50000,
      });
      const move = await walkControls(page, school, touch);
      await move("w", -1.62);
      await move("d", x);
      await move("w", -6.4, true);
      await expect(page.locator("#english")).toContainText("1 楼");
      await hit("#perspective");
      await move("s", -1.65);
      await move("a", 0);
      await move("w", -11.16);
      await move("d", x);
      await move("s", -5.5);
      await expect(page.locator("#english")).toContainText("2 楼");
      await hit("#pause");
      await hit("#save");
      const saved = (await stored(page))?.state;
      if (!saved) throw Error("missing classroom save");
      expect(saved.walkLevel).toBe(2);
      await page.goto("/?quality=" + tier);
      await expect(page.locator("#english")).toContainText("2 楼", { timeout: 50000 });
      await expect(page.locator("#destination")).toContainText("黑板旁通楼梯");
      const p = await page.evaluate(() => window.game.player);
      expect(p.x).toBeCloseTo(saved.player.x, 3);
      expect(p.z).toBeCloseTo(saved.player.z, 3);
      await move("w", -11.16);
      await move("a", 0);
      await move("s", school.approach);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
  });
}
