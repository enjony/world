import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { fieldLevel } from "../src/pages/home/heightmap";

const rise = 7.92 / 50;

const flights = [
  ["west", -804.256, 47.347],
  ["centre-west", -737.687, 53.468],
  ["centre-east", -729.837, 55.01],
  ["east", -650.201, 77.614],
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

  for (const [name, x, z] of flights) {
    await test.step(name, async () => {
      // Place the pedestrian one metre outside the bottom riser, then use normal controls.
      const start = await page.evaluate(
        ({ x, z }) => {
          const g = window.game;
          if (!g.teleport({ x, z }, 0.194, -0.23)) throw Error("No approach");
          return { x: g.player.x, z: g.player.z, height: g.height };
        },
        { x, z },
      );
      expect(start).toEqual({ x, z, height: fieldLevel });
      await photograph(name + "-foot");
      for (const up of [true, false]) {
        if (!up) {
          await page.mouse.move(960, 410);
          await page.mouse.down();
          await page.mouse.move(541, 474, { steps: 8 });
          await page.mouse.up();
          expect(await page.evaluate(() => window.game.view)).toBeCloseTo(Math.PI + 0.194, 2);
          await photograph(name + "-track");
        }
        const direction = up ? "up" : "down";
        await page.keyboard.down("w");
        const trace = await page.evaluate(
          async ({ x, z, up }) => {
            const g = window.game;
            const trace = [];
            const started = performance.now();
            while (performance.now() - started < 20_000) {
              await new Promise(requestAnimationFrame);
              const dx = g.player.x - x,
                dz = g.player.z - z;
              const progress = dx * Math.sin(0.194) - dz * Math.cos(0.194);
              const drift = dx * Math.cos(0.194) + dz * Math.sin(0.194);
              trace.push({ progress, drift, height: g.height, speed: g.speed });
              if (up ? progress >= 23.7 : progress <= 0.4) break;
            }
            return trace;
          },
          { x, z, up },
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
        expect(Math.max(...trace.map((p) => p.speed))).toBeCloseTo(4.35, 2);
        // A slow frame is capped at 120 ms (0.522 m), just over one tread.
        expect(steps.every((s) => s >= 0 && s <= 2)).toBe(true);
        expect(steps.reduce((total, s) => total + s, 0)).toBe(50);
        expect(
          trace.every(({ height }, i) => Math.abs(height - fieldLevel - levels[i]! * rise) < 1e-6),
        ).toBe(true);
        expect(end.blocked).toBe(false);
        expect(end.height).toBeCloseTo(fieldLevel + (up ? 7.92 : 0), 3);
        const distance = Math.hypot(end.x - x, end.z - z);
        if (up) expect(distance).toBeGreaterThan(23.6);
        else expect(distance).toBeLessThan(1);
        await photograph(name + (up ? "-landing" : "-return"));
      }
    });
  }
  expect(errors).toEqual([]);
});
