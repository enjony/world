import { test, expect } from "@playwright/test";
import { east, west, tunnel, tunnelZ, tunnelFloor, terrainHeight } from "../src/pages/home/relief";
import type { Outline } from "../src/pages/home/geography";

for (const [name, path] of [
  ["凌云路", west.slice(0, 23)],
  ["法学院和凌云隧道", east],
] as const) {
  for (const driving of [false, true])
    test(
      name + (driving ? " driving" : " running") + " climbs to the reservoir",
      async ({ page }) => {
        await page.goto("/");
        await page.waitForFunction(
          () => window.game && performance.getEntriesByName("xmu-playable").length,
        );
        const result = await page.evaluate(
          ({ path, driving }: { path: Outline; driving: boolean }) => {
            const g = window.game;
            if (driving) g.interact();
            const [x, z] = path[0]!,
              [a, b] = path[1]!;
            if (!g.teleport({ x, z }, Math.atan2(a - x, z - b))) throw Error("unavailable");
            const start = g.height;
            let previous = start,
              step = 0;
            for (const [x, z] of path.slice(1)) {
              for (let i = 0; i < 1700; i++) {
                const dx = x - g.subject.x,
                  dz = z - g.subject.z;
                if (Math.hypot(dx, dz) < (driving ? 2.9 : 0.18)) break;
                if (driving) {
                  const a = Math.atan2(dx, -dz) - g.car.yaw;
                  g.tick(
                    1 / 60,
                    Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 4)),
                    g.speed < 6 ? 1 : 0,
                    false,
                    false,
                  );
                } else {
                  g.view = 0;
                  g.tick(1 / 60, dx, -dz, true, false);
                }
                step = Math.max(step, Math.abs(g.height - previous));
                previous = g.height;
                if (g.underground) throw Error("wrong tunnel");
              }
              if (Math.hypot(x - g.subject.x, z - g.subject.z) > (driving ? 3 : 0.21))
                throw Error("blocked at " + JSON.stringify(g.subject) + " approaching " + [x, z]);
            }
            return { start, step, top: g.height, stamps: [...g.visited] };
          },
          { path, driving },
        );
        console.log(name, { driving, ...result });
        expect(result.start).toBeCloseTo(terrainHeight(...path[0]!), 1);
        expect(result.top).toBeGreaterThan(50.2);
        expect(result.top - result.start).toBeGreaterThan(26);
        expect(result.step).toBeLessThan(0.045);
        expect(result.stamps).toContain(13);
      },
    );
}
test("Furong pedestrian passage traverses under Lingyun and restores on the correct level", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  const result = await page.evaluate(
    ({ line, x, z, floor }) => {
      const g = window.game;
      g.teleport({ x, z });
      g.view = 0;
      let saved = false;
      for (const [a, b] of line) {
        for (let i = 0; i < 7000; i++) {
          const dx = a - g.player.x,
            dz = b - g.player.z;
          if (Math.hypot(dx, dz) < 0.18) break;
          g.tick(1 / 60, dx, -dz, true, false);
          if (g.underground && g.player.x > 184 && !saved) {
            const s = g.snapshot();
            g.restore(s);
            saved = true;
            if (!g.underground) throw Error("level changed");
          }
          if (Math.abs(g.height - floor) > 0.1)
            throw Error("tunnel height jumped " + JSON.stringify(g.player));
        }
        if (Math.hypot(a - g.player.x, b - g.player.z) > 1)
          throw Error("blocked " + JSON.stringify(g.player));
      }
      return { saved, x: g.player.x, under: g.underground };
    },
    {
      line: [...tunnel, [817, tunnelZ(817)]] as Outline,
      x: -210,
      z: tunnelZ(-210),
      floor: tunnelFloor,
    },
  );
  expect(result.saved).toBe(true);
  expect(result.x).toBeGreaterThan(816);
  expect(result.under).toBe(false);
});

test("shortcuts face the initial Lingyun hollow and the uphill Law approach", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#save")).toBeEnabled();
  // Saves can connect before the campus loads and binds the keyboard shortcut.
  await expect(page.locator("#hud")).toBeVisible();
  for (const [name, point] of [
    ["lingyun", west[0]!],
    ["law", east[0]!],
  ] as const) {
    await page.keyboard.press("Escape");
    await expect(page.locator("#menu")).toBeVisible();
    await page.locator("#" + name).click();
    await expect(page.locator("#menu")).toBeHidden();
    const start = await page.evaluate(() => window.game.subject);
    expect(start.x).toBeCloseTo(point[0], 1);
    expect(start.z).toBeCloseTo(point[1], 1);
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForFunction(
      ({ base, direction }) => (window.game.height - base) * direction > 0.2,
      { base: terrainHeight(...point), direction: name === "lingyun" ? -1 : 1 },
      { timeout: 7000 },
    );
    await expect(page.locator("#english")).toContainText(name === "lingyun" ? "下坡" : "上坡");
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
});
