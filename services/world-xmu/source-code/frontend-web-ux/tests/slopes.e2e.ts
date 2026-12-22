import { test, expect } from "@playwright/test";
import { surveySlopes, uphill } from "../src/pages/home/slope-survey";

const hills = surveySlopes().filter((s) => s.small && s.area !== "周边");

test("the on-demand map can zoom, cycle, park on a footpath visit and return to the car", async ({
  page,
}) => {
  const files: string[] = [];
  page.on("request", (r) => files.push(r.url()));
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
  expect(files.some((f) => f.includes("slope-map"))).toBe(false);
  await page.keyboard.press("e");
  await expect(page.locator("#vehicle")).toBeVisible();
  const car = await page.evaluate(() => window.game.car);
  await page.keyboard.press("Escape");
  await page.locator("#slopeOpen").click();
  const panel = page.locator("#slopeMap");
  await expect(panel).toBeVisible();
  await expect(page.locator("#hillIndex")).toContainText("/ " + hills.length);
  const start = await page.locator("#hillIndex").innerText();
  await page.locator("#slopeZoom").click();
  await expect(page.locator("#slopeZoom")).toHaveText("查看全校");
  await page.locator("#nextSlope").click();
  await expect(page.locator("#hillIndex")).not.toHaveText(start);
  await page.locator("#prevSlope").click();
  await expect(page.locator("#hillIndex")).toHaveText(start);
  for (const area of new Set(hills.map((h) => h.area))) {
    const group = hills.filter((h) => h.area === area);
    await page.locator("#slopeArea").selectOption(area);
    await expect(page.locator("#slopeStats")).toContainText(group.length + " 段 ·");
    await expect(page.locator("#slopePlace")).toContainText(area + " ·");
    await page.locator("#nextSlope").click();
    await expect(page.locator("#slopePlace")).toContainText(area + " ·");
    await expect(page.locator("#hillIndex")).toContainText("/ " + group.length);
  }
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page.locator("#menu")).toBeVisible();
  await page.locator("#slopeOpen").click();
  const { foot } = uphill(hills.find((s) => s.walkOnly)!);
  // Choose a known pedestrian segment on the actual plan.
  const r = hills.find((s) => s.walkOnly)!;
  const a = r.points[0]!,
    b = r.points[1]!;
  const scale = Math.min(1440 / 2820, 810 / 1560);
  const box = (await page.locator("#slopePlan").boundingBox())!;
  await page.mouse.click(
    box.x + box.width * (0.5 + ((a.x + b.x) * 0.5 * scale) / 1440),
    box.y + box.height * (0.5 + (((a.z + b.z) * 0.5 + 130) * scale) / 810),
  );
  await expect(page.locator("#slopeGo")).toHaveText("停车后步行前往");
  await page.locator("#slopeGo").click();
  await expect(page.locator("#menu")).toBeHidden();
  const end = await page.evaluate(() => ({
    driving: window.game.driving,
    car: window.game.car,
    player: window.game.player,
  }));
  expect(end.driving).toBe(false);
  expect(end.car).toEqual(car);
  expect(Math.hypot(end.player.x - foot.x, end.player.z - foot.z)).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await page.locator("#parked").click();
  await expect(page.locator("#enter")).toBeVisible();
  expect(files.some((f) => f.includes("/api/save"))).toBe(false);
});

for (const touch of [false, true])
  test.describe(touch ? "touch" : "desktop", () => {
    test.use(
      touch
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 3,
          }
        : {},
    );
    for (const reverse of [false, true]) {
      test(
        "all short grades can be traversed " +
          (reverse ? "downhill" : "uphill") +
          " with the rendered scene's obstacles",
        async ({ page }) => {
          test.setTimeout(90000);
          await page.goto("/");
          await expect(page.locator("#hud")).toBeVisible();
          await expect(page.locator("#world")).toHaveAttribute(
            "data-quality",
            touch ? "mobile" : "high",
          );
          const routes = hills.map((s) => {
            const points = uphill(s).points.slice();
            if (reverse) points.reverse();
            return { part: s.part, walkOnly: s.walkOnly, points };
          });
          const stats = await page.evaluate(
            ({ routes, reverse }) => {
              const g = window.game;
              let total = 0,
                worst = 0;
              for (const mode of ["walk", "bike", "car"]) {
                const car = mode === "car";
                for (const { part, walkOnly, points } of routes) {
                  if (car && walkOnly) continue;
                  g.reset();
                  if (car) g.interact();
                  const [foot, b] = points;
                  const yaw = Math.atan2(b!.x - foot!.x, foot!.z - b!.z);
                  if (!g.teleport(foot!, yaw)) throw Error("Unsafe arrival on " + part);
                  if (mode === "bike") g.toggleBike();
                  const start = g.height;
                  if (car !== g.driving || g.biking !== (mode === "bike"))
                    throw Error("Wrong travel mode");
                  const radius = car ? 2.9 : 0.24;
                  for (const p of points.slice(1)) {
                    for (let i = 0; i < 600; i++) {
                      const dx = p.x - g.subject.x,
                        dz = p.z - g.subject.z;
                      if (Math.hypot(dx, dz) <= radius) break;
                      const y = g.height;
                      if (car) {
                        const a = Math.atan2(dx, -dz) - g.subject.yaw;
                        g.tick(
                          1 / 60,
                          Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 4)),
                          g.speed < 5 ? 1 : 0,
                          false,
                          false,
                        );
                      } else {
                        g.view = 0;
                        g.tick(1 / 60, dx, -dz, false, false);
                      }
                      worst = Math.max(worst, Math.abs(g.height - y));
                      if (g.boating || g.underground) throw Error("Wrong surface at " + part);
                    }
                    if (Math.hypot(p.x - g.subject.x, p.z - g.subject.z) > radius)
                      throw Error(mode + " blocked on part " + part + " near " + p.s);
                  }
                  if ((g.height - start) * (reverse ? -1 : 1) <= 0)
                    throw Error("Wrong slope direction " + part);
                  total++;
                }
              }
              return { total, worst };
            },
            { routes, reverse },
          );
          expect(stats.total).toBe(2 * hills.length + hills.filter((s) => !s.walkOnly).length);
          expect(stats.worst).toBeLessThan(0.05);
        },
      );
    }
  });
