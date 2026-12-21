import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { fieldLevel } from "../src/pages/home/heightmap";

import { standPoint } from "../src/pages/home/shangxian";

const rise = 7.92 / 50;

const flights = [
  ["west", -117],
  ["centre-west", -4],
  ["centre-east", 4],
  ["east", 125],
] as const;

test("上弦场两翼与中央分流梯可步行往返建南平台", async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" || /shader error|GL_INVALID/.test(message.text()))
      errors.push(message.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.on("requestfailed", (r) => errors.push(r.url() + " " + r.failure()?.errorText));
  await page.setViewportSize({ width: 1440, height: 900 });
  // Keep this minute-long walk on the same build when the dev server reloads.
  await page.routeWebSocket(/127\.0\.0\.1:5328\/\?token=/, () => {});
  await page.goto("/?quality=high");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 30_000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  const photograph = async (file: string) => {
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    const shot = await page.screenshot({ path: info.outputPath(file + ".jpg"), quality: 94 });
    expect(shot.length).toBeGreaterThan(30_000);
  };

  for (const [name, station] of flights) {
    const { x, z } = standPoint(station, 28.85);
    const top = standPoint(station, 5.35);
    const yaw = Math.atan2(top.x - x, z - top.z);
    const target = Math.hypot(top.x - x, top.z - z);
    await test.step(name, async () => {
      // Place the pedestrian one metre outside the bottom riser, then use normal controls.
      const start = await page.evaluate(
        ({ x, z, yaw }) => {
          const g = window.game;
          if (!g.teleport({ x, z }, yaw, -0.23)) throw Error("No approach");
          return { x: g.player.x, z: g.player.z, height: g.height };
        },
        { x, z, yaw },
      );
      expect(start).toEqual({ x, z, height: fieldLevel });
      await photograph(name + "-foot");
      for (const up of [true, false]) {
        if (!up) {
          await page.mouse.move(960, 410);
          await page.mouse.down();
          await page.mouse.move(541, 474, { steps: 8 });
          await page.mouse.up();
          const turn = (await page.evaluate(() => window.game.view)) - yaw;
          expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeCloseTo(Math.PI, 2);
          await photograph(name + "-track");
        }
        const direction = up ? "up" : "down";
        await page.keyboard.down("w");
        const trace = await page.evaluate(
          async ({ x, z, up, yaw, target }) => {
            const g = window.game;
            const trace = [];
            const started = performance.now();
            while (performance.now() - started < 20_000) {
              await new Promise(requestAnimationFrame);
              const dx = g.player.x - x,
                dz = g.player.z - z;
              const progress = dx * Math.sin(yaw) - dz * Math.cos(yaw);
              const drift = dx * Math.cos(yaw) + dz * Math.sin(yaw);
              trace.push({ progress, drift, height: g.height, speed: g.speed });
              if (up ? progress >= target : progress <= 0.4) break;
            }
            return trace;
          },
          { x, z, up, yaw, target },
        );
        await page.keyboard.up("w");
        await page.waitForFunction(() => window.game.speed === 0);
        const end = await page.evaluate(() => {
          const g = window.game;
          return { ...g.player, height: g.height, blocked: g.solid(g.player.x, g.player.z, 0.34) };
        });
        await writeFile(
          info.outputPath(name + "-" + direction + ".json"),
          JSON.stringify({ origin: start, trace, end }),
        );
        const levels = trace.map(({ height }) => Math.round((height - fieldLevel) / rise));
        const reached = new Set(levels).size - 1;
        const steps = levels.slice(1).map((h, i) => (h - levels[i]!) * (up ? 1 : -1));
        console.log(name, direction, { samples: trace.length, observedRises: reached, end });
        expect(Math.max(...trace.map((p) => Math.abs(p.drift)))).toBeLessThan(0.2);
        const mid = trace
          .filter(({ progress }) => progress > 3 && progress < target - 3)
          .map((p) => p.speed);
        expect(mid.length).toBeGreaterThan(30);
        expect(Math.min(...mid)).toBeGreaterThan(2);
        expect(mid.reduce((a, b) => a + b, 0) / mid.length).toBeLessThan(3.8);
        expect(Math.max(...trace.map((p) => p.speed))).toBeLessThanOrEqual(4.35 * 1.07 + 0.001);
        // A slow frame is capped at 120 ms (0.522 m), just over one tread.
        expect(steps.every((s) => s >= 0 && s <= 2)).toBe(true);
        expect(steps.reduce((total, s) => total + s, 0)).toBe(50);
        expect(
          trace.every(({ height }, i) => Math.abs(height - fieldLevel - levels[i]! * rise) < 1e-6),
        ).toBe(true);
        expect(end.blocked).toBe(false);
        expect(end.height).toBeCloseTo(fieldLevel + (up ? 7.92 : 0), 3);
        const distance = Math.hypot(end.x - x, end.z - z);
        if (up) expect(distance).toBeGreaterThanOrEqual(target - 0.01);
        else expect(distance).toBeLessThan(1);
        await photograph(name + (up ? "-landing" : "-return"));
      }
    });
  }
  expect(errors).toEqual([]);
});
