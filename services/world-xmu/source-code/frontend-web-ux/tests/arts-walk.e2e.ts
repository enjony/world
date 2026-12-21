import { expect, test } from "@playwright/test";
import { artsFront, artsWalk, artsPoint, artsSteps } from "../src/pages/home/arts-plan";
import { artsApproach, diningFrame, diningSteps, lawSteps } from "../src/pages/home/haibin-plan";
import { gates, gatePoint } from "../src/pages/home/gates";
import { wallRuns } from "../src/pages/home/perimeter";

test("海滨餐厅、法学院台阶和下坡车道、艺术学院西院、穿楼通道到东区门和校园围墙", async ({
  page,
}, info) => {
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
  // The normal game integrator drives every centimetre between the court and the gate.
  const walk = async (waypoints: { x: number; z: number }[]) =>
    page.evaluate((points) => {
      const g = window.game,
        levels = new Set<number>([g.height]);
      g.view = 0;
      let samples = 0,
        steepest = 0;
      const initial = g.height;
      for (const { x, z } of points) {
        for (let n = 0; n < 2200; n++) {
          const dx = x - g.player.x,
            dz = z - g.player.z;
          if (Math.hypot(dx, dz) < 0.098) break;
          const y = g.height,
            x0 = g.player.x,
            z0 = g.player.z;
          g.tick(1 / 60, dx, -dz, false, false);
          const travel = Math.hypot(g.player.x - x0, g.player.z - z0);
          if (travel > 0) steepest = Math.max(steepest, Math.abs(g.height - y) / travel);
          levels.add(g.height);
          samples++;
        }
        if (Math.hypot(x - g.player.x, z - g.player.z) > 0.12)
          throw Error("Stopped at " + JSON.stringify({ player: g.player, target: { x, z } }));
      }
      return { samples, levels: [...levels], steepest, change: g.height - initial };
    }, waypoints);
  for (const [name, points] of [
    ["east", route],
    ["court", route.slice().reverse()],
  ] as const) {
    const result = await walk(points);
    expect(result.samples).toBeGreaterThan(1300);
    expect(result.steepest).toBeLessThan(0.1);
    expect(Math.min(...result.levels)).toBeCloseTo(14.5, 0);
    expect(Math.max(...result.levels)).toBeCloseTo(17, 1);
    await page.screenshot({ path: info.outputPath(name + ".jpg") });
  }
  const steps = [artsPoint(artsSteps.u, 24), artsPoint(artsSteps.u, 3.3)];
  // Keep walking from the lower passage. No teleport between the gate, the
  // upper terrace, Law and the dining hall, including the two side trips.
  const court = [route[0]!, artsPoint(11.76, 19), artsPoint(0, 24), steps[0]!];
  await walk(court);
  for (const points of [steps, steps.slice().reverse()]) {
    const { levels } = await walk(points);
    expect(levels.length).toBe(33);
    expect(Math.min(...levels)).toBe(17);
    expect(Math.max(...levels) - Math.min(...levels)).toBeCloseTo(5.28, 3);
  }
  const point = ([x, z]: [number, number]) => ({ x, z });
  const junction = { x: 204.8, z: 220.1 };
  const lawFront = { x: lawSteps.x, z: 230.7 };
  const west = [
    steps[0]!,
    ...artsApproach[3].map(point).reverse(),
    { x: 352.6, z: 256.3 },
    lawFront,
  ];
  const lawFlight = [
    { x: lawSteps.x, z: 240.7 },
    { x: lawSteps.x, z: 250.4 },
  ];
  const branch = [junction, { x: 208.3, z: 229.7 }, { x: 208.1, z: 309.9 }];
  const doorway = (v: number) => ({
    x: diningFrame.x + 1.79 * Math.cos(diningFrame.heading) + v * Math.sin(diningFrame.heading),
    z: diningFrame.z - 1.79 * Math.sin(diningFrame.heading) + v * Math.cos(diningFrame.heading),
  });
  const street = [lawFront, { x: 217.9, z: 224.3 }, junction];
  const haibin = [junction, { x: 195.6, z: 217.6 }, doorway(15.7), doorway(11.95)];
  const porch = [doorway(11.95), doorway(5)];
  const outward = await walk(west);
  expect(outward.change).toBeGreaterThan(7);
  expect(outward.steepest).toBeLessThan(0.09);
  expect(Math.min(...outward.levels)).toBeGreaterThan(16.7);
  await walk(lawFlight.slice(0, 1));
  for (const points of [lawFlight, lawFlight.slice().reverse()]) {
    const result = await walk(points);
    expect(result.levels.length).toBe(24);
    expect(Math.abs(result.change)).toBeCloseTo(3.795, 3);
  }
  await walk(street);
  for (const points of [branch, branch.slice().reverse()]) {
    const result = await walk(points);
    expect(Math.abs(result.change)).toBeGreaterThan(5);
    expect(result.steepest).toBeLessThan(0.11);
  }
  await walk(haibin);
  for (const points of [porch, porch.slice().reverse()]) {
    const result = await walk(points);
    // Ground, five treads, entrance landing and interior floor.
    expect(diningSteps.count).toBe(5);
    expect(result.levels.length).toBe(diningSteps.count + 3);
    expect(Math.abs(result.change)).toBeCloseTo(0.1975, 3);
  }
  await walk(haibin.slice().reverse());
  await walk(street.slice().reverse());
  const back = await walk(west.slice().reverse());
  expect(back.change).toBeLessThan(-7);
  expect(back.steepest).toBeLessThan(0.09);
  await walk(court.slice().reverse());
  const barriers = await page.evaluate(() => [
    window.game.solid(245, 252.2, 0.34),
    window.game.solid(241.5, 247, 0.34),
    window.game.solid(208.1, 312, 0.34),
    window.game.solid(212.56, 305, 0.34),
    window.game.solid(204.12, 305, 0.34),
  ]);
  expect(barriers).toEqual([true, true, true, true, true]);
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
