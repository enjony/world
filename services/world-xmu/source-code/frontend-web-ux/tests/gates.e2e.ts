import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { gatePoint, gates } from "../src/pages/home/gates";
import { Game } from "../src/pages/home/game";

test("每处校门三机位可切换，浏览保留存档并可从门外步行出发", async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 400));
  });
  const seed = new Game().snapshot();
  seed.visited = [1];
  const initial = await (await page.request.get("/api/save")).json();
  const seeded = await page.request.put("/api/save", {
    data: { revision: initial.revision, state: seed },
  });
  expect(seeded.ok()).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  const first = gates[0]!;
  await page.goto("/?quality=high&gate=" + first.id + "&angle=3");
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 30_000,
  });
  await expect(page.locator("#save")).toBeEnabled();
  const place = page.locator("#placeStudy");
  const caption = page.locator("#caption");
  const depart = page.getByRole("button", { name: "从校门出发" });
  await expect(caption).toContainText("3 / 3   " + first.name);
  await page.locator("#nextView").click();
  await expect(caption).toContainText("1 / 3   " + first.name);
  await place.selectOption("大南校门");
  await expect(depart).toBeHidden();
  await expect(page.locator("#visitDock")).toBeHidden();
  await expect(place.locator('optgroup[label="校门漫游"] option')).toHaveCount(gates.length);
  const snapshot = () => page.evaluate(() => window.game.snapshot());
  const photograph = async (name: string) => {
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    );
    const shot = await page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 94 });
    expect(shot.length).toBeGreaterThan(30_000);
  };
  const walks = [];
  for (const [i, gate] of gates.entries()) {
    if (i) {
      await page.locator("#pause").click();
      await page.locator("#photos").click();
    }
    const start = await snapshot();
    if (!i) expect(start).toEqual(seed);
    await place.selectOption("gate-" + gate.id);
    await expect(depart).toHaveAttribute("data-gate", gate.id);
    await expect(page.locator("#visitDock")).toBeHidden();
    for (let k = 1; k <= 3; k++) {
      await expect(caption).toContainText(k + " / 3   " + gate.name);
      await photograph(gate.id + "-" + k);
      await page.locator("#nextView").click();
    }
    expect(await snapshot()).toEqual(start);
    if (!i) expect((await (await page.request.get("/api/save")).json()).state).toEqual(seed);
    await depart.click();
    await expect(page.locator("#hud")).toBeVisible();
    const after = await snapshot();
    expect(after.visited).toContain(1);
    expect(after.car).toEqual(seed.car);
    const arrival = gatePoint(gate, 0, 4);
    const offset = Math.hypot(after.player.x - arrival.x, after.player.z - arrival.z);
    expect.soft(offset, gate.name).toBeLessThan(0.1);
    expect(after.player.yaw).toBeCloseTo(-gate.yaw, 5);
    expect(
      await page.evaluate(() => {
        const g = window.game;
        return g.solid(g.player.x, g.player.z, 0.34);
      }),
    ).toBe(false);
    await photograph(gate.id + "-walk");
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        ({ x, z, yaw }) => {
          const p = window.game.player;
          return (x - p.x) * Math.sin(yaw) + (z - p.z) * Math.cos(yaw) >= 8;
        },
        { ...arrival, yaw: gate.yaw },
        { timeout: 10000 },
      );
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForFunction(() => window.game.speed === 0);
    const end = (await snapshot()).player;
    const deviation =
      (end.x - arrival.x) * Math.cos(gate.yaw) - (end.z - arrival.z) * Math.sin(gate.yaw);
    expect(Math.abs(deviation), gate.name).toBeLessThan(0.1);
    walks.push({ id: gate.id, name: gate.name, start: after.player, offset, end, deviation });
  }
  await writeFile(info.outputPath("walks.json"), JSON.stringify(walks, null, 2));
  const end = await snapshot();
  await expect
    .poll(async () => (await (await page.request.get("/api/save")).json()).state, { timeout: 8500 })
    .toEqual(end);
  expect(errors).toEqual([]);
});

test("从双塔前坪走入学生公寓并原路返回，公交场站和软件园可下地步行", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const gate = gates.find((g) => g.id === "apartments")!;
  await page.goto("/?quality=high&gate=apartments");
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 30000,
  });
  await page.getByRole("button", { name: "从校门出发" }).click();
  const stops = [30, -17, 30].map((v) => gatePoint(gate, 0, v));
  const end = await page.evaluate((stops) => {
    const g = window.game;
    g.view = 0;
    for (const { x, z } of stops) {
      for (let i = 0; i < 1200; i++) {
        const dx = x - g.player.x,
          dz = z - g.player.z;
        if (Math.hypot(dx, dz) < 0.1) break;
        g.tick(1 / 60, dx, -dz, false, false);
      }
      if (Math.hypot(x - g.player.x, z - g.player.z) > 0.12)
        throw Error("Blocked on approach " + JSON.stringify(g.player));
    }
    return { ...g.player };
  }, stops);
  expect(Math.hypot(end.x - stops[2]!.x, end.z - stops[2]!.z)).toBeLessThan(0.12);
  for (const [place, x, z] of [
    ["大南校门公交场站", -774.268, -555.198],
    ["厦门软件园一期", 979, 477],
  ] as const) {
    await page.locator("#pause").click();
    await page.locator("#photos").click();
    await page.locator("#placeStudy").selectOption(place);
    await page.getByRole("button", { name: "在此步行" }).click();
    await expect(page.locator("#hud")).toBeVisible();
    const p = await page.evaluate(() => ({ ...window.game.player }));
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.1);
    await page.screenshot({ path: info.outputPath(place + ".jpg") });
  }
  expect(errors).toEqual([]);
});
