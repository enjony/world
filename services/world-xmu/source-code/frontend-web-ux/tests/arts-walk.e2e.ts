import { expect, test } from "@playwright/test";
import { artsFront, artsWalk, artsPoint, artsSteps } from "../src/pages/home/arts-plan";
import { gates, gatePoint } from "../src/pages/home/gates";
import { wallRuns } from "../src/pages/home/perimeter";

test("艺术学院临海立面、西院台阶、穿楼通道到东区门和校园围墙", async ({ page }, info) => {
  test.setTimeout(75_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/?quality=high&place=艺术学院%20·%20穿楼通道");
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 30000,
  });
  await page.getByRole("button", { name: "从通道出发" }).click();
  const gate = gates.find((g) => g.id === "dongqu")!;
  const route = [...artsWalk, gatePoint(gate, 0, 5.5)];
  const start = await page.evaluate(() => ({ ...window.game.player }));
  expect(start.x).toBeCloseTo(route[0]!.x, 2);
  expect(start.z).toBeCloseTo(route[0]!.z, 2);
  // The normal game integrator drives every centimetre between the two gates.
  const walk = async (waypoints: { x: number; z: number }[]) =>
    page.evaluate((points) => {
      const g = window.game,
        levels = new Set<number>([g.height]);
      g.view = 0;
      let samples = 0;
      for (const { x, z } of points) {
        for (let n = 0; n < 1500; n++) {
          const dx = x - g.player.x,
            dz = z - g.player.z;
          if (Math.hypot(dx, dz) < 0.098) break;
          g.tick(1 / 60, dx, -dz, false, false);
          levels.add(g.height);
          samples++;
        }
        if (Math.hypot(x - g.player.x, z - g.player.z) > 0.12)
          throw Error("Stopped at " + JSON.stringify(g.player));
      }
      return { samples, levels: [...levels] };
    }, waypoints);
  for (const [name, points] of [
    ["east", route],
    ["court", route.slice().reverse()],
  ] as const) {
    const result = await walk(points);
    expect(result.samples).toBeGreaterThan(1300);
    expect(result.levels).toEqual([0]);
    await page.screenshot({ path: info.outputPath(name + ".jpg") });
  }
  const steps = [artsPoint(artsSteps.u, 24), artsPoint(artsSteps.u, 3.3)];
  expect(await page.evaluate((p) => window.game.teleport(p, 0), steps[0]!)).toBe(true);
  for (const points of [steps, steps.slice().reverse()]) {
    const { levels } = await walk(points);
    expect(levels.length).toBe(33);
    expect(Math.max(...levels)).toBeCloseTo(5.28, 3);
  }
  expect(Math.cos(artsFront.yaw)).toBeGreaterThan(0.98);
  expect(Math.sin(artsFront.yaw)).toBeGreaterThan(0.05);
  const runs = wallRuns();
  expect(runs.reduce((n, r) => n + r.length, 0)).toBeGreaterThan(9000);
  const missing = await page.evaluate(
    (runs) => runs.filter((r) => !window.game.solid(r.x, r.z, 0.34)),
    runs,
  );
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});
