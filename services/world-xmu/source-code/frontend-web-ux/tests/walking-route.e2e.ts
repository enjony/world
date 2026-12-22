import { expect, test, type Page } from "@playwright/test";

const destination = (page: Page, id: number) =>
  page.locator("#places li").nth(id).locator("button").first();
const route = (page: Page) => page.locator("#target");
const ready = async (page: Page) =>
  expect(route(page)).toHaveAttribute("data-route", "ready", { timeout: 30000 });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible();
});

test("a directory walk can be steered, replaced or cancelled without relocating the player", async ({
  page,
}) => {
  test.setTimeout(65000);
  const target = route(page);
  const choosePoint = async (name: string) => {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await page.locator("#birdSearch").fill(name);
    await page.locator("#birdList button").first().click();
    await expect(page.locator("#birdPoint")).toHaveText("步行导航");
    await page.locator("#birdPoint").click();
    await ready(page);
    await expect(target).toHaveAttribute("aria-pressed", "false");
  };
  const before = await page.evaluate(() => window.game.snapshot());
  await choosePoint("陈嘉庚铜像");
  await expect(target).toHaveText(/陈嘉庚雕像.*步行.*跟随/);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("d");
  try {
    await expect(target).toHaveAttribute("aria-pressed", "false");
  } finally {
    await page.keyboard.up("d");
  }
  await target.click();
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await choosePoint("图书馆");
  await expect(target).toHaveText(/图书馆.*步行/);
  await page.locator("#pause").click();
  await page.getByRole("button", { name: "取消导航" }).click();
  await expect(target).toHaveAttribute("data-route", "");
  await expect(target).not.toHaveAttribute("aria-pressed");
  const after = await page.evaluate(() => window.game.snapshot());
  expect(after.car).toEqual(before.car);
  expect(
    Math.hypot(after.player.x - before.player.x, after.player.z - before.player.z),
  ).toBeLessThan(8);
});

test("standing at the statue, G opens the inscription and returns in place in the same light", async ({
  page,
}) => {
  test.setTimeout(55000);
  await page.keyboard.press("n");
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("陈嘉庚雕像");
  await page.locator("#birdList button").first().click();
  await page.locator("#birdWalk").click();
  const target = route(page);
  await expect(target).toHaveAttribute("data-route", "inscription");
  await expect(target).toHaveText(/陈嘉庚雕像.*读铭文/);
  await expect(target).not.toHaveAttribute("aria-pressed");
  await expect(page.locator("#bearing")).toBeHidden();
  const before = await page.evaluate(() => window.game.snapshot());
  expect(await page.evaluate(() => window.game.framingArrival)).toBe(true);
  await page.keyboard.press("g");
  await expect(page.locator("#caption")).toHaveText("2 / 2 陈嘉庚铜像 · 铭文");
  await expect(page.locator("#lightStudy")).toHaveValue("日落");
  await page.getByRole("button", { name: "上一个视角", exact: true }).click();
  await expect(page.locator("#caption")).toHaveText("1 / 2 陈嘉庚铜像 · 铭文");
  await expect(page.locator("#lightStudy")).toHaveValue("日落");
  await page.keyboard.press("Escape");
  await expect(target).toBeVisible();
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await page.goto("/");
  await expect(target).toHaveAttribute("data-route", "inscription");
  expect(await page.evaluate(() => window.game.framingArrival)).toBe(true);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await page.keyboard.press("b");
  await expect(target).toBeDisabled();
  expect(await page.evaluate(() => window.game.framingArrival)).toBe(false);
  await page.keyboard.press("b");
  await expect(target).toHaveAttribute("data-route", "inscription");
  await page.goto("/");
  await expect(target).toHaveAttribute("data-route", "inscription");
  expect(await page.evaluate(() => window.game.snapshot().car)).toEqual(before.car);
});

test("keyboard, car and map preserve a walking destination and cancel cleanly", async ({
  page,
}) => {
  test.setTimeout(60000);
  const start = await page.evaluate(() => window.game.snapshot());
  await page.keyboard.press("Escape");
  await destination(page, 1).click();
  await ready(page);
  await expect(route(page)).toHaveText(/芙蓉湖.*步行.*m/);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(start);
  await page.keyboard.press("g");
  await expect(route(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("c");
  await expect(route(page)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("e");
  await expect(route(page)).toHaveText(/芙蓉湖.*直线/);
  await expect(route(page)).toBeDisabled();
  await page.keyboard.press("e");
  await ready(page);
  await page.keyboard.press("m");
  await expect(page.locator("#compact")).toBeVisible();
  await page.keyboard.press("m");
  await page.locator("#pause").click();
  await page.getByRole("button", { name: "取消导航" }).click();
  await expect(route(page)).toHaveAttribute("data-route", "");
  await expect(route(page)).toBeDisabled();
  await expect(page.locator("#hud")).toBeVisible();
});

test("a delayed guide request cannot replace a new destination or resurrect a cancelled walk", async ({
  page,
}) => {
  test.setTimeout(65000);
  let unblock!: () => void;
  const wait = new Promise<void>((r) => (unblock = r));
  const pending = page.waitForRequest(/\/walking-route\.ts/);
  await page.route(/\/walking-route\.ts/, async (route) => {
    await wait;
    await route.continue();
  });
  await page.locator("#pause").click();
  await destination(page, 9).click();
  await pending;
  await expect(route(page)).toHaveAttribute("data-route", "planning");
  await page.locator("#pause").click();
  await destination(page, 5).click();
  await expect(route(page)).toContainText("白城沙滩");
  unblock();
  await ready(page);
  await expect(route(page)).toContainText("白城沙滩");
  await page.locator("#pause").click();
  await page.locator("#reset").click();
  await expect(route(page)).toHaveAttribute("data-route", "");
  await expect(page.locator("#enter")).toBeVisible();
});

test("a photography break and an outing preserve the selected route", async ({ page }) => {
  test.setTimeout(80000);
  await page.keyboard.press("Escape");
  await destination(page, 1).click();
  await ready(page);
  await page.keyboard.press("g");
  await expect(route(page)).toHaveAttribute("aria-pressed", "true");
  await expect(route(page)).toContainText("跟随中");
  const path = await route(page).textContent();
  const start = await page.evaluate(() => window.game.snapshot());
  await page.keyboard.press("p");
  await page.locator("#album [data-place=gate]").click();
  await expect(page.locator(".rollMeter")).toContainText("正好看向你", { timeout: 15000 });
  await page.keyboard.press("Escape");
  await expect(page.locator("#album")).toHaveAttribute("data-page", "index");
  await page.keyboard.press("Escape");
  await expect(page.locator("#album")).toBeHidden();
  await expect(route(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("r");
  await page.locator('[data-course="track"]').click();
  await page.locator("#trialStart").click();
  await expect(page.locator("#trialChrono")).toBeVisible({ timeout: 15000 });
  await expect(route(page)).toBeHidden();
  await page.keyboard.press("p");
  await expect(page.locator("#album")).toBeHidden();
  await page.keyboard.press("Escape");
  await page.locator("#trialExit").click();
  await ready(page);
  await expect(route(page)).toBeVisible();
  await expect(route(page)).toHaveAttribute("aria-pressed", "true");
  await expect(route(page)).toHaveText(path!);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(start);
});

test.describe("phone", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("walking notices leave the map credit and controls clear", async ({ page }) => {
    test.setTimeout(60000);
    await page.locator("#pause").tap();
    await page.locator("#birdOpen").tap();
    await page.locator("#birdSearch").fill("陈嘉庚雕像");
    await page.locator("#birdList button").first().tap();
    await page.locator("#birdPoint").tap();
    const notice = page.locator("#notice");
    await expect(notice).toHaveText("指向 · 陈嘉庚雕像");
    const pointing = await notice.innerText();
    await ready(page);
    await route(page).tap();
    await expect(notice).toContainText("向前推摇杆");
    const following = await notice.innerText();
    for (const [width, height] of [
      [320, 265],
      [360, 280],
      [320, 330],
      [320, 480],
      [320, 568],
      [390, 844],
      [390, 360],
      [420, 280],
      [480, 255],
      [568, 265],
      [667, 312],
      [844, 390],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height });
      // Both announcements expire after 2.4 s. Replay their text during resize.
      const collisions = await notice.evaluate(
        (node, messages) => {
          const errors: string[] = [];
          for (const message of messages) {
            node.removeAttribute("hidden");
            node.textContent = message;
            const a = node.getBoundingClientRect();
            if (
              !a.height ||
              a.left < 0 ||
              a.right > innerWidth ||
              a.top < 0 ||
              a.bottom > innerHeight
            )
              errors.push(message + " outside screen");
            for (const id of [
              "#attribution",
              "#mapButton",
              "#place",
              "#tour",
              ".tools",
              "#stick",
              "#actions",
              "#target",
            ]) {
              const b = document.querySelector(id)!.getBoundingClientRect();
              if (
                Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom) < 4
              )
                errors.push(message + " near " + id);
            }
          }
          return errors;
        },
        [pointing, following],
      );
      expect.soft(collisions, width + "×" + height).toEqual([]);
    }
  });
  test("a two-line place name keeps the map credit and progress button usable", async ({
    page,
  }) => {
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到厦大学生公寓" }).tap();
    await expect(page.locator("#location")).toHaveText("厦大学生公寓");
    await page.setViewportSize({ width: 320, height: 265 });
    const credit = (await page.locator("#attribution").boundingBox())!;
    const map = (await page.locator("#mapButton").boundingBox())!;
    const progress = page.locator("#tour");
    const button = (await progress.boundingBox())!;
    expect(map.y + map.height).toBeLessThanOrEqual(credit.y);
    expect(credit.x + credit.width).toBeLessThanOrEqual(button.x);
    await progress.tap();
    await expect(page.locator("#menu")).toBeVisible();
  });
  test("the follow control stays clear of the joystick and travel buttons", async ({ page }) => {
    test.setTimeout(60000);
    await page.locator("#pause").tap();
    await destination(page, 1).tap();
    await ready(page);
    const target = route(page);
    for (const [width, height] of [
      [402, 714],
      [320, 480],
      [390, 844],
      [568, 265],
      [667, 300],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(target).toBeInViewport({ ratio: 1 });
      const box = (await target.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      for (const id of ["#enter", "#boost", "#stick"]) {
        const other = (await page.locator(id).boundingBox())!;
        const clearance = Math.max(
          other.x - box.x - box.width,
          box.x - other.x - other.width,
          box.y - other.y - other.height,
        );
        expect(clearance, width + "px " + id).toBeGreaterThanOrEqual(6);
      }
      const previous = await target.getAttribute("aria-pressed");
      await target.tap();
      await expect(target).toHaveAttribute("aria-pressed", String(previous !== "true"));
    }
  });
  test("a stamped stop remains selectable, and facing the route does not move the player", async ({
    page,
  }) => {
    test.setTimeout(65000);
    await page.locator("#pause").tap();
    const places = page.locator("#places li");
    await places.nth(1).getByRole("button", { name: "传送到芙蓉湖" }).tap();
    await expect(page.locator("#count")).toContainText("1 / 20");
    await page.locator("#pause").tap();
    await page.locator("#reset").tap();
    await page.locator("#pause").tap();
    await expect(destination(page, 1)).toContainText("✓");
    await destination(page, 1).tap();
    await ready(page);
    const state = await page.evaluate(() => ({ ...window.game.subject }));
    await route(page).tap();
    await expect(route(page)).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(async () =>
        page
          .locator("#bearing")
          .evaluate((el) => +(el.style.transform.match(/\((.*)rad/)?.[1] ?? "NaN")),
      )
      .toBeCloseTo(0, 3);
    expect(await page.evaluate(() => ({ ...window.game.subject }))).toEqual(state);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(route(page)).toBeInViewport({ ratio: 1 });
    await page.mouse.move(364, 177);
    await page.mouse.down();
    await page.mouse.move(441, 179, { steps: 4 });
    await page.mouse.up();
    await expect(route(page)).toHaveAttribute("aria-pressed", "false");
    await ready(page);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "取消导航" }).tap();
    await expect(route(page)).toHaveAttribute("data-route", "");
  });
});

test("walk the gate, water, tunnel and stadium routes against the loaded district", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.locator("#pause").click();
  await destination(page, 1).click();
  await ready(page);
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
  const results = await page.evaluate(async () => {
    const home = "/src/pages/home/";
    const { Game, stops }: typeof import("../src/pages/home/game") = await import(home + "game.ts");
    const { travelTo }: typeof import("../src/pages/home/atlas") = await import(home + "atlas.ts");
    const { WalkingGuide }: typeof import("../src/pages/home/walking-route") = await import(
      home + "walking-route.ts"
    );
    const rows = [];
    for (const [from, id] of [
      [-1, 1],
      [1, 7],
      [19, 3],
      [16, 17],
      [13, 19],
      [17, 0],
    ] as const) {
      const g = new Game();
      g.obstacles = window.game.obstacles;
      g.footbridge = window.game.footbridge;
      g.bridges = window.game.bridges;
      if (from >= 0 && !travelTo(g, stops[from]!, from)) throw Error("No approach");
      const nav = new WalkingGuide(g, id);
      let idle = 0;
      for (let k = 0; k < 5400 && !g.visited.has(id); k++) {
        nav.update();
        const aim = nav.aim;
        if (!aim) {
          if (++idle > 150 || nav.state === "direct") break;
          continue;
        }
        idle = 0;
        const heading = Math.atan2(aim.x - g.player.x, g.player.z - aim.z) - g.view;
        for (let i = 0; i < 6; i++)
          g.tick(1 / 60, Math.sin(heading), Math.cos(heading), true, false);
        if (g.boating || g.onBridge) break;
      }
      if (!g.visited.has(id))
        rows.push({ from, id, at: [g.player.x, g.player.z], state: nav.state });
      nav.dispose();
    }
    return rows;
  });
  expect(results).toEqual([]);
});

test("directory walks join exterior approaches to the roads in both directions", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await expect(page.locator("#bird")).toBeVisible();
  const failures = await page.evaluate(async () => {
    const home = "/src/pages/home/";
    const { Game, distance }: typeof import("../src/pages/home/game") = await import(
      home + "game.ts"
    );
    const { campusPlaces, walkStart }: typeof import("../src/pages/home/campus-index") =
      await import(home + "campus-index.ts");
    const { WalkingGuide }: typeof import("../src/pages/home/walking-route") = await import(
      home + "walking-route.ts"
    );
    const rows: string[] = [];
    for (const name of ["图书馆", "颂恩楼（嘉庚三）", "科学楼", "海滨东区25", "陈嘉庚雕像"]) {
      const pin = walkStart(campusPlaces.find((p) => p.name === name)!);
      for (const backwards of [false, true]) {
        const g = new Game();
        g.obstacles = window.game.obstacles;
        g.footbridge = window.game.footbridge;
        g.bridges = window.game.bridges;
        const goal = backwards ? { ...g.player } : pin;
        if (backwards && !g.walkTo(pin, pin.yaw)) throw Error("Invalid entrance " + name);
        const car = { ...g.car };
        const nav = new WalkingGuide(g, goal);
        for (let n = 0; n < 600 && nav.state === "planning"; n++) nav.update();
        if (name === "图书馆" && (nav.remaining ?? Infinity) > 200) rows.push("Library detour");
        nav.toggleFollow();
        for (let i = 0; i < 6000 && nav.following && distance(g.player, goal) >= 1.65; i++) {
          nav.update();
          if (nav.state === "planning") continue;
          for (let t = 0; t < 5; t++) {
            const input = nav.steer(0, 1, 1 / 60, false);
            g.tick(1 / 60, input?.x ?? 0, input?.y ?? 1, true, false);
          }
          if (g.onBridge || g.boating || g.flying) break;
        }
        if (distance(g.player, goal) >= 1.65 || g.underground || distance(car, g.car) > 0)
          rows.push(name + (backwards ? " to gate" : " from gate"));
        nav.dispose();
      }
    }
    return rows;
  });
  expect(failures).toEqual([]);
});
