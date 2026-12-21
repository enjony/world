import { expect, test } from "@playwright/test";
import { raised, reservoirCircuit } from "../src/pages/home/reservoir-loop";
import { gazebo } from "../src/pages/home/reservoir-path";
import { dockPoint } from "../src/pages/home/training-dock";

for (const mobile of [false, true])
  test.describe(mobile ? "手机逆向" : "电脑正向", () => {
    test.use(
      mobile
        ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1280, height: 800 } },
    );
    test("环库一周后穿过东南门，走下台阶进两间船屋，再由中央搭板到浮桥", async ({ page }, info) => {
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("/?place=水上运动中心&angle=3");
      await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready", {
        timeout: 30_000,
      });
      await expect(page.locator("#caption")).toContainText("3 / 4");
      await expect(page.locator("#world")).toHaveAttribute(
        "data-quality",
        mobile ? "mobile" : "high",
      );
      const leave = page.getByRole("button", { name: "从浮桥出发" });
      if (mobile) await leave.tap();
      else await leave.click();
      await expect(page.locator("#hud")).toBeVisible();
      // Start midway along the raised segment opposite the gate. Close the
      // loop there, then proceed straight down the stairs without teleporting.
      const gate = dockPoint(-15.76, -7.21);
      const split = reservoirCircuit.indexOf(raised[4]!);
      expect(split).toBeGreaterThan(0);
      const circuit = [
        gate,
        ...[...reservoirCircuit.slice(split, -1), ...reservoirCircuit.slice(0, split)].map(
          ([x, z]) => ({ x, z }),
        ),
        gate,
      ];
      if (mobile) circuit.reverse();
      const path = [
        [-8.41, -7.21],
        [-8.41, -11.4],
        [-6.08, -11.4],
        [-6.08, -18.75],
        [-6.08, -24.75],
        [-6.08, -18.75],
        [-2.1, -18.75],
        [-0.65, -15.5],
        [-0.65, -6.73],
        [-0.65, -2.1],
      ] as const;
      const { full, result } = await page.evaluate(
        ({ points, dock }) => {
          const g = window.game;
          let ticks = 0,
            length = 0,
            step = 0;
          const first = points[0]!;
          if (!g.teleport(first)) throw Error("无法落在环道入口");
          for (const [i, p] of points.entries()) {
            const d = () => Math.hypot(p.x - g.player.x, p.z - g.player.z);
            const dist = d();
            length += dist;
            for (let n = 0; d() > 0.048 && n < Math.ceil(dist * 36) + 30; n++) {
              const y = g.height;
              g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
              g.tick(1 / 60, 0, 1, false, false);
              ticks++;
              step = Math.max(step, Math.abs(g.height - y));
              if (g.boating || g.solid(g.player.x, g.player.z, 0.34))
                throw Error("环路有水或障碍 " + JSON.stringify({ i, p, foot: g.player }));
            }
            if (d() > 0.048)
              throw Error(
                "环路中断 " +
                  JSON.stringify({
                    i,
                    p,
                    foot: g.player,
                    near: g.obstacles
                      .filter(
                        (o) =>
                          Math.abs(o.x - g.player.x) < o.w / 2 + 0.8 &&
                          Math.abs(o.z - g.player.z) < o.d / 2 + 0.8,
                      )
                      .map(({ x, z, w, d }) => ({ x, z, w, d })),
                  }),
              );
          }
          const full = { length, ticks, step, obstacles: g.obstacles.length };
          let steps = 0,
            max = 0;
          for (const [i, p] of dock.entries()) {
            const d = () => Math.hypot(p.x - g.player.x, p.z - g.player.z);
            for (let n = 0; d() > 0.048 && n < 300; n++) {
              const y = g.height;
              g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
              g.tick(1 / 60, 0, 1, false, false);
              if (y - g.height > 0.1) steps++;
              max = Math.max(max, Math.abs(y - g.height));
              if (g.boating) throw Error("码头意外落水");
            }
            if (d() > 0.048) throw Error("码头中断 " + JSON.stringify({ i, p, foot: g.player }));
          }
          return { full, result: { steps, max } };
        },
        { points: circuit, dock: path.map(([u, v]) => dockPoint(u, v)) },
      );
      console.log("环库实走", full);
      expect(full.length).toBeGreaterThan(1200);
      expect(full.step).toBeLessThan(0.11);
      expect(full.obstacles).toBeGreaterThan(100);
      expect(result.steps).toBe(13);
      expect(result.max).toBeCloseTo(0.145, 3);
      const pavilion = await page.evaluate(({ x, z }) => {
        const g = window.game;
        const approach = { x: x + 6.7 * Math.cos(Math.PI / 8), z: z + 6.7 * Math.sin(Math.PI / 8) };
        if (!g.teleport(approach)) throw Error("无法到达八角亭");
        let max = 0,
          steps = 0;
        for (const p of [{ x, z }, approach]) {
          const d = () => Math.hypot(p.x - g.player.x, p.z - g.player.z);
          for (let n = 0; n < 200 && d() > 0.048; n++) {
            const y = g.height;
            g.view = Math.atan2(p.x - g.player.x, g.player.z - p.z);
            g.tick(1 / 60, 0, 1, false, false);
            const rise = Math.abs(y - g.height);
            max = Math.max(max, rise);
            if (rise > 0.1) steps++;
            if (g.boating) throw Error("八角亭意外落水");
          }
          if (d() > 0.048) throw Error("亭柱挡路");
        }
        return { max, steps };
      }, gazebo);
      expect(pavilion.steps).toBe(4);
      expect(pavilion.max).toBeLessThan(0.17);
      for (const [name, u, v, du, dv, pitch] of [
        ["gate", -15.76, -7.21, 1, 0, 0.35],
        ["stairs", -5.68, -6.42, -1, -0.13, -0.02],
        ["court", 2.6, -15.5, -1, -0.35, 0.02],
        ["doors", -3.55, -18.75, -1, 0, 0.06],
        ["room-1", -6.08, -16, 0, 1, 0.1],
        ["room-2", -6.08, -21.3, -0.25, -1, 0.1],
      ] as const) {
        const p = dockPoint(u, v),
          q = dockPoint(u + du, v + dv);
        await page.evaluate(
          ({ p, q, pitch }) => {
            const game = window.game;
            game.teleport(p, Math.atan2(q.x - p.x, p.z - q.z), pitch);
            game.firstPerson = true;
          },
          { p, q, pitch },
        );
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
        await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92 });
      }
      expect(errors).toEqual([]);
    });
  });

test("木栈道的中文地点链接打开对应的导览镜头和步行点", async ({ page }) => {
  await page.goto("/?place=思源谷木栈道&angle=2");
  await expect(page.locator("#caption")).toContainText("2 / 2");
  await expect(page.locator("#sceneName")).toHaveText("思源谷木栈道");
  await page.getByRole("button", { name: "在此步行" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  const player = await page.evaluate(() => window.game.player);
  expect(Math.hypot(player.x + 130.46, player.z + 389.36)).toBeLessThan(5);
});
