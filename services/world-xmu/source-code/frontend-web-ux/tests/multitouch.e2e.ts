import { test, expect, type Page } from "@playwright/test";

type Contact = { id: number; x: number; y: number };
async function hands(page: Page, start: "gate" | "route" | "plaza" = "gate") {
  await page.goto(start === "gate" ? "/" : "/?place=思明鸟瞰&site=陈嘉庚雕像");
  if (start === "plaza") {
    await page.locator("#birdWalk").tap();
    await expect(page.locator("#target")).toHaveAttribute("data-route", "inscription");
  } else if (start === "route") {
    await page.locator("#birdPoint").tap();
    await page.locator('#target[data-route="ready"]').tap();
    await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "true");
  }
  const world = page.locator("#world"),
    knob = page.locator("#stick div");
  await expect(world).toHaveAttribute("data-travel", "walk");
  const session = await page.context().newCDPSession(page);
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    ...touchPoints: Contact[]
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
  async function point(id: string, index = 2) {
    const control = page.locator("#" + id);
    await expect(control).toBeVisible();
    const b = (await control.boundingBox())!;
    return { id: index, x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }
  const center = await point("stick", 1),
    up = { ...center, y: center.y - 40 };
  async function tap(id: string, left = up) {
    const right = await point(id);
    await send("touchStart", left, right);
    await send("touchEnd", right);
    await expect(knob).toHaveAttribute("style", /translate/);
  }
  const travel = (mode: string) => expect(world).toHaveAttribute("data-travel", mode);
  const idle = async () => {
    await expect(knob).not.toHaveAttribute("style", /translate/);
    await expect(page.locator("#actions .held")).toHaveCount(0);
  };
  return { send, point, tap, up, center, travel, idle };
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const [width, height, action, vehicle] of [
  [390, 844, "enter", "car"],
  [667, 312, "bike", "bike"],
  [320, 568, "flight", "jet"],
] as const) {
  test.describe("walking directions " + width, () => {
    test.use({ isMobile: true, hasTouch: true, viewport: { width, height } });
    test("changing to " + vehicle + " keeps the stick under the moving thumb", async ({ page }) => {
      const { send, point, tap, center, travel, idle } = await hands(page, "route");
      const forward = { ...center, y: center.y - 32 };
      const knob = () => point("stick div");
      const alignment = async (finger: Contact) => {
        const cursor = await knob();
        return Math.hypot(cursor.x - finger.x, cursor.y - finger.y);
      };
      await send("touchStart", center);
      await send("touchMove", forward);
      await expect.poll(() => alignment(forward)).toBeLessThan(1);
      await tap(action, forward);
      await travel(vehicle);
      await expect(page.locator("#target")).toHaveAttribute("data-route", "direct");
      expect(await alignment(forward)).toBeLessThan(1);
      const right = { ...forward, x: forward.x + 9 };
      await send("touchMove", right);
      await expect.poll(() => alignment(right)).toBeLessThan(1);
      await send("touchMove", center);
      await expect.poll(() => alignment(center)).toBeLessThan(1);
      await send("touchEnd");
      await idle();
      expect(await alignment(await point("stick"))).toBeLessThan(1);
    });
  });
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 480, height: 255 },
  { width: 844, height: 390 },
]) {
  test.describe("driving challenge " + viewport.width, () => {
    test.use({ isMobile: true, hasTouch: true, viewport });
    test("steer, accelerate and brake at the same positions as free driving", async ({ page }) => {
      const { send, point, travel, center, idle } = await hands(page);
      await page.locator("#enter").tap();
      await travel("car");
      const brake = await point("boost");
      const gas = await point("gas");
      const view = await point("perspective");
      await page.locator("#pause").tap();
      await page.locator("#trialOpen").tap();
      await page.locator("[data-course=drive]").tap();
      await page.locator("#trialStart").tap();
      await expect(page.locator("#trialAdvice")).toBeVisible();
      await expect(page.locator("#enter")).toBeHidden();
      expect(await point("boost")).toEqual(brake);
      expect(await point("gas")).toEqual(gas);
      expect(await point("perspective")).toEqual(view);
      expect(await point("stick", 1)).toEqual(center);
      const covered = await page.locator("#trialAdvice").evaluate((el) => {
        const a = el.getBoundingClientRect();
        return [...document.querySelectorAll("#actions button, #stick")]
          .filter((node) => {
            const b = node.getBoundingClientRect();
            return b.width && a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;
          })
          .map((node) => node.id);
      });
      expect(covered).toEqual([]);
      // Use the very same screen coordinates recorded before the mode switch.
      const turn = { ...center, x: center.x + 10 };
      await send("touchStart", center);
      await send("touchMove", turn);
      await send("touchStart", turn, gas);
      await page.waitForFunction(() => window.game.speed > 3 && window.game.steer > 0);
      await send("touchEnd", gas);
      await send("touchStart", turn, brake);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchEnd");
      await idle();
      await page.locator("#pause").tap();
      await page.locator("#trialExit").tap();
      await expect(page.locator("#enter")).toBeVisible();
      expect(await point("gas")).toEqual(gas);
      expect(await point("boost")).toEqual(brake);
    });
  });
}

test.describe("mount before the district finishes loading", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("a diagonal thumb keeps its course and speed through a motorcycle switch", async ({
    page,
  }) => {
    const { send, tap, center, travel, idle } = await hands(page);
    const diagonal = { ...center, x: center.x - 16, y: center.y - 24 };
    const sample = () =>
      page.evaluate(() => {
        const { player, view, speed } = window.game;
        return { x: player.x, z: player.z, view, speed };
      });
    const leg = async () => {
      const a = await sample();
      await page.waitForFunction(
        ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 0.22,
        a,
      );
      const b = await sample();
      return { ...b, direction: Math.atan2(b.x - a.x, a.z - b.z) };
    };
    await send("touchStart", center);
    await send("touchMove", diagonal);
    await page.waitForFunction(() => window.game.speed > 2.5);
    const start = await leg();
    await tap("bike", diagonal);
    await travel("bike");
    const ride = await leg();
    expect(ride.view).toBeCloseTo(start.view, 4);
    expect(ride.direction).toBeCloseTo(start.direction, 3);
    expect(ride.speed).toBeGreaterThan(start.speed);
    await tap("bike", diagonal);
    await travel("walk");
    const end = await leg();
    expect(end.view).toBeCloseTo(start.view, 4);
    expect(end.direction).toBeCloseTo(start.direction, 3);
    await send("touchEnd");
    await idle();
    await page.waitForFunction(() => window.game.speed === 0);
  });
  for (const air of [false, true]) {
    test(
      "a slow motorcycle download keeps a moving rider seated " +
        (air ? "through takeoff" : "until dismount"),
      async ({ page }) => {
        let release!: () => void;
        const held = new Promise<void>((resolve) => (release = resolve));
        const file = /\/moto\.ts(\?|$)/;
        await page.route(file, async (route) => {
          await held;
          await route.continue();
        });
        const { send, tap, up, center, travel, idle } = await hands(page);
        const world = page.locator("#world");
        try {
          await send("touchStart", center);
          await send("touchMove", up);
          await expect(world).toHaveAttribute("data-pose", "Run");
          await Promise.all([page.waitForRequest(file), tap("bike")]);
          await travel("bike");
          await expect(world).toHaveAttribute("data-pose", "Bike", { timeout: 1200 });
          await expect(world).toHaveAttribute("data-motorcycle", "chassis");
          await page.waitForFunction(() => window.game.speed > 5);
          if (air) {
            await tap("flight");
            await travel("wing");
            await tap("perspective");
            await expect(page.locator("#perspective")).toHaveText(/第三人称/);
          } else {
            await tap("bike");
            await travel("walk");
          }
        } finally {
          release();
        }
        if (!air) {
          await expect(world).toHaveAttribute("data-pose", "Run");
          await expect(world).toHaveAttribute("data-motorcycle", "off");
          await tap("bike");
        }
        await expect(world).toHaveAttribute("data-motorcycle", "ready");
        await expect(world).toHaveAttribute("data-pose", "Bike");
        await travel(air ? "wing" : "bike");
        await expect(page.locator("#stick div")).toHaveAttribute("style", /translate/);
        await tap("bike");
        await travel(air ? "jet" : "walk");
        await expect(world).toHaveAttribute("data-motorcycle", "off");
        await send("touchEnd");
        await idle();
        await expect(page.locator("#status")).toBeHidden();
      },
    );
  }
});

test.describe("water and air equipment on a slow connection", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  const board = /\/surf\.ts(\?|$)/;
  const flight = /\/flight-kit\.ts(\?|$)/;
  async function lake(page: Page) {
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
    await expect(page.locator("#menu")).toBeHidden();
  }

  test("ride immediately and keep steering when the detailed hull arrives", async ({ page }) => {
    const held = Promise.withResolvers<void>();
    await page.route(board, async (route) => {
      await held.promise;
      await route.continue();
    });
    const { send, point, tap, travel, idle } = await hands(page);
    const world = page.locator("#world");
    const request = page.waitForRequest(board);
    await lake(page);
    const stick = await point("stick", 1);
    const forward = { ...stick, y: stick.y - 19 };
    try {
      await send("touchStart", stick);
      await send("touchMove", forward);
      await travel("water");
      await request;
      await expect(world).toHaveAttribute("data-pose", "Surf", { timeout: 1200 });
      await expect(world).toHaveAttribute("data-watercraft", "hull");
      await tap("perspective", forward);
      await expect(page.locator("#perspective")).toHaveText(/第三人称/);
    } finally {
      held.resolve();
    }
    await expect(world).toHaveAttribute("data-watercraft", "ready");
    await page.waitForFunction(() => window.game.boating && window.game.speed > 1);
    await tap("flight", forward);
    await travel("jet");
    await expect(world).toHaveAttribute("data-watercraft", "off");
    await send("touchEnd");
    await idle();
  });

  test("a late flight detail error cannot cover a walk after touchdown", async ({ page }) => {
    const held = Promise.withResolvers<void>();
    await page.route(flight, async (route) => {
      await held.promise;
      await route.fulfill({ status: 404 });
    });
    const { send, tap, up, center, travel, idle } = await hands(page);
    const world = page.locator("#world");
    const reply = page.waitForResponse(flight);
    try {
      await send("touchStart", center);
      await send("touchMove", up);
      await Promise.all([page.waitForRequest(flight), tap("flight")]);
      await travel("jet");
      await page.waitForFunction(() => window.game.height > 18);
      await tap("flight");
      await travel("drop");
      await expect(world).toHaveAttribute("data-canopy", "landing");
      await expect(world).toHaveAttribute("data-parachute", "rigged");
      await travel("walk");
    } finally {
      held.resolve();
    }
    expect((await reply).status()).toBe(404);
    await expect(world).toHaveAttribute("data-pose", "Run");
    await tap("bike");
    await travel("bike");
    await send("touchEnd");
    await idle();
    await expect(page.locator("#status")).toBeHidden();
  });

  for (const water of [true, false]) {
    test(
      "resume a saved " + (water ? "boat" : "flight") + " with details unavailable",
      async ({ page }) => {
        const { send, point, travel, idle } = await hands(page);
        if (water) {
          await lake(page);
          const stick = await point("stick", 1);
          await send("touchStart", stick);
          await send("touchMove", { ...stick, y: stick.y - 19 });
          await travel("water");
          await send("touchEnd");
          await idle();
        } else {
          await page.locator("#flight").tap();
          await travel("jet");
          // A vertical launch deliberately leads over the road until hover.
          await page.waitForFunction(
            () =>
              window.game.height > 18 &&
              !window.game.snapshot().launchTarget &&
              window.game.speed === 0,
          );
        }
        await page.locator("#pause").tap();
        await page.locator("#save").tap();
        await expect(page.locator("#saveStatus")).toContainText("已保存");
        const saved = await page.evaluate(() => window.game.snapshot());
        const file = water ? board : flight;
        await page.route(file, (route) => route.fulfill({ status: 404 }));
        const [reply] = await Promise.all([page.waitForResponse(file), page.reload()]);
        expect(reply.status()).toBe(404);
        await travel(water ? "water" : "jet");
        await expect(page.locator("#status")).toBeHidden();
        const restored = await page.evaluate(() => window.game.snapshot());
        expect(restored.player.x).toBeCloseTo(saved.player.x);
        expect(restored.player.z).toBeCloseTo(saved.player.z);
        expect(restored.car).toEqual(saved.car);
        if (water) {
          await expect(page.locator("#world")).toHaveAttribute("data-pose", "Surf");
          await page.locator("#flight").tap();
          await travel("jet");
        } else {
          await page.locator("#flight").tap();
          await travel("drop");
          await expect(page.locator("#world")).toHaveAttribute("data-parachute", "rigged");
        }
      },
    );
  }
});

test.describe("evening at the gate", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("switch from a lit motorcycle into flight while steering with the same thumb", async ({
    page,
  }) => {
    const { send, tap, up, center, travel, idle } = await hands(page);
    const world = page.locator("#world");
    for (let i = 0; i < 2; i++) {
      await page.locator("#pause").tap();
      await page.locator("#hour").tap();
      await expect(page.locator("#menu")).not.toBeVisible();
    }
    await send("touchStart", center);
    await send("touchMove", up);
    await page.waitForFunction(() => window.game.speed > 0);
    await tap("bike");
    await travel("bike");
    await expect(world).toHaveAttribute("data-headlights", "low", { timeout: 15000 });
    await page.waitForFunction(() => window.game.biking && window.game.speed > 5);
    await tap("perspective");
    await expect(page.locator("#perspective")).toHaveText(/第三人称/);
    await tap("flight");
    await travel("wing");
    await expect(world).toHaveAttribute("data-headlights", "off");
    await tap("bike");
    await travel("jet");
    await page.waitForFunction(() => window.game.flying && window.game.speed > 5);
    await send("touchEnd");
    await idle();
    await page.waitForFunction(() => window.game.speed === 0);
  });
});

test.describe("leaving a landmark", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 667, height: 312 } });
  for (const input of ["sprint", "Shift"] as const) {
    test(`holding ${input} without steering still fits the motorcycle beside the planter`, async ({
      page,
    }) => {
      const { send, point, travel, idle } = await hands(page, "plaza");
      const start = await page.evaluate(() => window.game.snapshot());
      if (input === "sprint") {
        const sprint = await point("boost", 1);
        const bike = await point("bike");
        await send("touchStart", sprint);
        await expect(page.locator("#boost")).toHaveClass(/held/);
        await send("touchStart", sprint, bike);
        await send("touchEnd", bike);
        await travel("bike");
        await expect(page.locator("#boost")).toHaveClass(/held/);
        await send("touchEnd");
      } else {
        await page.keyboard.down("Shift");
        await page.keyboard.press("b");
        await travel("bike");
        await page.keyboard.up("Shift");
      }
      await idle();
      await travel("bike");
      const stopped = await page.evaluate(() => window.game.snapshot());
      expect(stopped.player).toMatchObject({ x: start.player.x, z: start.player.z });
      expect(stopped.view).toBe(start.view);
      expect(await page.evaluate(() => window.game.speed)).toBe(0);
    });
  }
  test("after reading at rest, the motorcycle fits beside the planter and can pull away", async ({
    page,
  }) => {
    const { send, center, point, travel, idle } = await hands(page, "plaza");
    const start = await page.evaluate(() => window.game.snapshot());
    await page.locator("#bike").tap();
    await travel("bike");
    // The compass refreshes independently of the vehicle. Start a new
    // gesture at the memorised point after the reading prompt has gone.
    await expect(page.locator("#target")).toHaveAttribute("data-route", "");
    expect(await point("stick", 1)).toEqual(center);
    const mounted = await page.evaluate(() => window.game.snapshot());
    expect(mounted.view).toBe(start.view);
    expect(mounted.player).toMatchObject({ x: start.player.x, z: start.player.z });
    expect(mounted.car).toEqual(start.car);
    const left = { ...center, x: center.x - 30 };
    await send("touchStart", left);
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 1,
      start.player,
    );
    await send("touchEnd");
    await idle();
    await page.waitForFunction(() => window.game.speed === 0);
  });
  test("the reading action can disappear without moving a held stick", async ({ page }) => {
    const { send, point, tap, center, travel, idle } = await hands(page, "plaza");
    const forward = { ...center, y: center.y - 30 };
    const away = { ...center, y: center.y + 30 };
    await send("touchStart", forward);
    // A bike facing the inscription would put the front axle in the flowerbed.
    await tap("bike", forward);
    await travel("walk");
    await expect(page.locator("#notice")).toContainText("转向");
    expect(Math.abs((await point("stick div")).y - forward.y)).toBeLessThan(1);
    const start = await page.evaluate(() => ({ ...window.game.player }));
    await send("touchMove", away);
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 0.45,
      start,
    );
    await expect(page.locator("#target")).toHaveAttribute("data-route", "inscription");
    await tap("bike", away);
    await travel("bike");
    await expect(page.locator("#target")).toHaveAttribute("data-route", "");
    expect(Math.abs((await point("stick div")).y - away.y)).toBeLessThan(1);
    await page.waitForFunction(() => window.game.speed > 5);
    await send("touchCancel");
    await idle();
    expect(await point("stick", 1)).toEqual(center);
  });
  test("both thumbs stay in place when boarding and dismounting at the inscription", async ({
    page,
  }) => {
    const { point, travel } = await hands(page, "plaza");
    const prompt = page.locator("#target");
    const controls = () => Promise.all(["stick", "bike", "flight", "boost"].map((id) => point(id)));
    for (const [width, height] of [
      [667, 312],
      [402, 714],
      [390, 844],
      [320, 330],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      const before = await controls();
      await page.locator("#bike").tap();
      await travel("bike");
      await expect(prompt).toHaveAttribute("data-route", "");
      expect.soft(await controls(), "mount " + width).toEqual(before);
      await page.locator("#bike").tap();
      await travel("walk");
      await expect(prompt).toHaveAttribute("data-route", "inscription");
      expect.soft(await controls(), "dismount " + width).toEqual(before);
    }
  });
});

test.describe("compact phone", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 330 } });
  for (const start of ["gate", "route"] as const) {
    test(`short landscape leaves room for the map, speed and vehicle actions from ${start}`, async ({
      page,
    }) => {
      const { travel } = await hands(page, start);
      for (const mode of ["walk", "bike", "wing", "jet"]) {
        if (mode !== "walk") await page.locator(mode === "wing" ? "#flight" : "#bike").tap();
        await travel(mode);
        for (const [width, height] of [
          [320, 265],
          [320, 300],
          [360, 300],
          [390, 265],
          [480, 255],
          [568, 265],
          [390, 288],
          [375, 320],
        ] as const) {
          await page.setViewportSize({ width, height });
          const conflicts = await page.evaluate(() => {
            const controls = document.querySelectorAll("#stick, #actions button");
            const labels = document.querySelectorAll("#vehicle, #attribution, #notice, #target");
            const overlaps: string[] = [];
            for (const control of controls) {
              const a = control.getBoundingClientRect();
              if (!a.width) continue;
              for (const label of labels) {
                const b = label.getBoundingClientRect();
                if (b.width && a.right > b.x && b.right > a.x && a.bottom > b.y && b.bottom > a.y)
                  overlaps.push(control.id + " / " + label.id);
              }
            }
            return overlaps;
          });
          expect(conflicts, mode + " " + width + "×" + height).toEqual([]);
        }
      }
    });
  }

  test("a tap on Pause does not pass through to the newly opened Close button", async ({
    page,
  }) => {
    await page.goto("/");
    for (const [width, height] of [
      [320, 330],
      [390, 360],
      [320, 330],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.locator("#pause").tap();
      await expect(page.locator("#resume")).toBeVisible();
      await page.locator("#resume").tap();
      await expect(page.locator("#menu")).toBeHidden();
    }
    await page.locator("#bike").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "bike");
    await page.locator("#bike").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test.describe("two hands " + viewport.width, () => {
    test.use({ isMobile: true, hasTouch: true, viewport });
    test("a moving takeoff keeps travelling before the wings clear the ground", async ({
      page,
    }) => {
      const { send, tap, up, travel, idle } = await hands(page);
      await send("touchStart", up);
      await tap("bike");
      await travel("bike");
      await page.waitForFunction(() => window.game.speed > 8);
      // Start watching before the right finger lifts. A single post-flight
      // position would miss a full stop during the first few tenths of a second.
      const samples = page.evaluate(async () => {
        const game = window.game;
        const positions = [];
        const end = performance.now() + 4000;
        while (performance.now() < end) {
          await new Promise(requestAnimationFrame);
          if (!game.flying) continue;
          positions.push({ x: game.player.x, z: game.player.z, y: game.height, v: game.speed });
          if (positions.length > 1 && game.height - positions[0]!.y > 3) break;
        }
        return positions;
      });
      await tap("flight");
      await travel("wing");
      const points = await samples;
      expect(points.length).toBeGreaterThan(3);
      expect(Math.min(...points.map((p) => p.v))).toBeGreaterThan(0);
      const start = points[0]!,
        low = points.find((p) => p.y - start.y >= 0.8)!;
      expect(Math.hypot(low.x - start.x, low.z - start.z)).toBeGreaterThan(0.65);
      await tap("bike");
      await travel("jet");
      await send("touchEnd");
      await idle();
      await page.waitForFunction(() => window.game.speed === 0);
    });
    test("a late tap beside the car keeps the walking thumb active for a safe retry", async ({
      page,
    }) => {
      const { send, tap, center, travel, idle } = await hands(page);
      const into = { ...center, x: center.x + 34, y: center.y - 34 };
      const away = { ...center, x: center.x - 34, y: center.y + 34 };
      await send("touchStart", center);
      await send("touchMove", into);
      await page.waitForFunction(() => {
        const g = window.game,
          { x, z, yaw } = g.player;
        return g.touchesCar(x + 0.78 * Math.sin(yaw), z - 0.78 * Math.cos(yaw));
      });
      await tap("bike", into);
      await travel("walk");
      await expect(page.locator("#notice")).toContainText("转向");
      await expect(page.locator("#enter")).toBeVisible();
      await send("touchMove", away);
      await page.waitForFunction(() => {
        const g = window.game,
          { x, z, yaw } = g.player;
        return g.speed > 3 && !g.touchesCar(x + 0.78 * Math.sin(yaw), z - 0.78 * Math.cos(yaw));
      });
      await tap("bike", away);
      await travel("bike");
      await page.waitForFunction(() => window.game.speed > 6);
      await send("touchEnd");
      await idle();
      await page.waitForFunction(() => window.game.speed === 0);
    });

    test("a held boost stops at the parked car and restarts on steering away", async ({ page }) => {
      const { send, point, center, travel, idle } = await hands(page);
      await page.locator("#bike").tap();
      await travel("bike");
      const gas = await point("boost");
      const into = { ...center, x: center.x + 34, y: center.y - 34 };
      const away = { ...center, x: center.x - 34, y: center.y + 34 };
      const from = await page.evaluate(() => ({ ...window.game.player }));
      await send("touchStart", center);
      await send("touchStart", center, gas);
      await send("touchMove", into, gas);
      await page.waitForFunction(
        ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) > 1,
        from,
      );
      await expect(page.locator("#speed")).toHaveText("0");
      await expect(page.locator("#boost")).toHaveClass(/held/);
      const stop = await page.evaluate(() => ({ ...window.game.player }));
      expect(Math.hypot(stop.x - from.x, stop.z - from.z)).toBeLessThan(3);
      const clear = await page.evaluate(async () => {
        const g = window.game;
        // Catch a flickering exhaust between speedometer refreshes.
        for (let i = 0; i < 24; i++) {
          await new Promise(requestAnimationFrame);
          if (g.boosted || Math.round(g.speed * 3.6)) return false;
        }
        const a = g.player.yaw;
        return !g.touchesCar(g.player.x + 0.77 * Math.sin(a), g.player.z - 0.77 * Math.cos(a));
      });
      expect(clear).toBe(true);
      await send("touchMove", away, gas);
      await page.waitForFunction(() => window.game.boosted && window.game.speed > 5);
      expect(await page.evaluate(() => window.game.player.z)).toBeLessThan(stop.z);
      await send("touchEnd");
      await idle();
      await page.waitForFunction(() => window.game.speed === 0);
    });

    test("slide between gas and brake while steering, then cancel both touches", async ({
      page,
    }) => {
      const { send, point, travel, center, idle } = await hands(page);
      await page.locator("#enter").tap();
      await travel("car");
      const gas = await point("gas");
      const brake = await point("boost");
      const gap = { ...gas, x: (gas.x + brake.x) / 2 };
      const steer = { ...center, x: center.x + 5 };
      const pedals = () =>
        page.locator("#actions .held").evaluateAll((nodes) => nodes.map((el) => el.id));
      await send("touchStart", center);
      await send("touchMove", steer);
      await send("touchStart", steer, gas);
      await page.waitForFunction(() => window.game.speed > 2 && window.game.steer > 0);
      await send("touchMove", steer, gap);
      await expect.poll(pedals).toEqual(["gas"]);
      await send("touchMove", steer, brake);
      await expect.poll(pedals).toEqual(["boost"]);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchMove", steer, gas);
      await expect.poll(pedals).toEqual(["gas"]);
      await page.waitForFunction(() => window.game.speed > 2 && window.game.steer > 0);
      await send("touchMove", steer, brake);
      await expect.poll(pedals).toEqual(["boost"]);
      await send("touchEnd", brake);
      await expect.poll(pedals).toEqual([]);
      await expect(page.locator("#stick div")).toHaveAttribute("style", /translate/);
      await send("touchStart", steer, brake);
      await send("touchMove", steer, gas);
      await expect.poll(pedals).toEqual(["gas"]);
      await send("touchCancel");
      await idle();
      await page.waitForFunction(() => window.game.speed === 0);
    });
    test("slide between ascent and descent while the other thumb keeps flying", async ({
      page,
    }) => {
      const { send, point, center, travel, idle } = await hands(page);
      if (viewport.width > viewport.height) await page.locator("#bike").tap();
      await page.locator("#flight").tap();
      await travel(viewport.width > viewport.height ? "wing" : "jet");
      const rise = await point("rise");
      const sink = await point("sink");
      const gap = { ...rise, x: (rise.x + sink.x) / 2, y: (rise.y + sink.y) / 2 };
      const forward = { ...center, x: center.x + 4, y: center.y - 10 };
      const held = () =>
        page.locator("#actions .held").evaluateAll((nodes) => nodes.map((el) => el.id));
      const cue = () =>
        page.locator("#vehicle").evaluate((el) => getComputedStyle(el, "::before").content);
      await send("touchStart", center);
      await send("touchMove", forward);
      await send("touchStart", forward, rise);
      await page.waitForFunction(() => window.game.height > 44 && window.game.speed > 2);
      await send("touchMove", forward, gap);
      await expect.poll(held).toEqual(["rise"]);
      expect(await cue()).toBe('"升"');
      await send("touchMove", forward, sink);
      await expect.poll(held).toEqual(["sink"]);
      expect(await cue()).toBe('"降"');
      expect(rise.x).toBeCloseTo(sink.x, 0);
      expect(rise.y).toBeLessThan(sink.y);
      const height = () => page.evaluate(() => window.game.height);
      const high = await height();
      await expect.poll(height).toBeLessThan(high - 2);
      await send("touchMove", forward, rise);
      await expect.poll(held).toEqual(["rise"]);
      const low = await height();
      await expect.poll(height).toBeGreaterThan(low + 2);
      await send("touchEnd", rise);
      await expect.poll(held).toEqual([]);
      expect(await cue()).toBe("none");
      expect(await page.evaluate(() => window.game.speed)).toBeGreaterThan(2);
      const knob = await point("stick div");
      expect(knob.x).toBeCloseTo(forward.x, 0);
      expect(knob.y).toBeCloseTo(forward.y, 0);
      await send("touchStart", forward, sink);
      await send("touchMove", forward, rise);
      await expect.poll(held).toEqual(["rise"]);
      await send("touchCancel");
      await idle();
      expect(await cue()).toBe("none");
      await page.waitForFunction(() => window.game.speed === 0);
      const hover = await height();
      await page.waitForTimeout(200);
      expect(await height()).toBeCloseTo(hover, 3);
    });
    test("the flight challenge keeps the same controls when the right thumb starts first", async ({
      page,
    }) => {
      const { send, point, center, travel, idle } = await hands(page);
      await page.locator("#flight").tap();
      await travel("jet");
      const rise = await point("rise");
      const sink = await point("sink");
      const view = await point("perspective");
      await page.locator("#pause").tap();
      await page.locator("#trialOpen").tap();
      await page.locator("[data-course=flight]").tap();
      await page.locator("#trialStart").tap();
      await travel("wing");
      await expect(page.locator("#trialAdvice")).toBeVisible();
      expect(await point("rise")).toEqual(rise);
      expect(await point("sink")).toEqual(sink);
      expect(await point("perspective")).toEqual(view);
      expect(await point("stick", 1)).toEqual(center);
      await send("touchStart", rise);
      const forward = { ...center, y: center.y - 12 };
      await send("touchStart", rise, forward);
      await page.waitForFunction(() => window.game.speed > 2);
      await send("touchMove", sink, forward);
      await expect(page.locator("#sink")).toHaveClass(/held/);
      await expect(page.locator("#rise")).not.toHaveClass(/held/);
      await send("touchEnd", forward);
      await expect(page.locator("#sink")).toHaveClass(/held/);
      await send("touchEnd");
      await idle();
      await page.locator("#pause").tap();
      await page.locator("#trialExit").tap();
      await travel("jet");
      await idle();
    });
    test("a held descent ends on the lake even before the thumb lifts", async ({ page }) => {
      const { send, point, center, up, travel, idle } = await hands(page);
      await page.locator("#pause").tap();
      await page.getByRole("button", { name: "传送到芙蓉湖" }).tap();
      await expect(page.locator("#menu")).toBeHidden();
      await send("touchStart", center);
      await send("touchMove", up);
      await page.waitForFunction(() => window.game.boating && window.game.player.x < -549);
      await send("touchEnd");
      await page.locator("#flight").tap();
      await travel("jet");
      await page.waitForFunction(() => window.game.height > 17);
      const sink = await point("sink");
      await send("touchStart", sink);
      await expect(page.locator("#sink")).toHaveClass(/held/);
      await travel("water");
      await idle();
      await send("touchEnd");
      await page.locator("#flight").tap();
      await travel("jet");
      await page.waitForFunction(() => window.game.height > 17);
      await idle();
    });
    test("whole-point touches keep a straight course and stop at neutral after braking", async ({
      page,
    }) => {
      const { send, point, tap, center, travel, idle } = await hands(page);
      const rest = { id: center.id, x: Math.floor(center.x), y: Math.floor(center.y) };
      const forward = { ...rest, y: rest.y - 36 };
      await send("touchStart", rest);
      await send("touchMove", forward);
      await tap("enter", forward);
      await travel("car");
      await page.waitForFunction(() => window.game.speed > 3);
      const straight = await page.evaluate(() => window.game.steer);
      // Small deliberate corrections must still register on both sides.
      await send("touchMove", { ...forward, x: rest.x + 2 });
      await page.waitForFunction(() => window.game.steer > 0.02);
      await send("touchMove", { ...forward, x: rest.x - 2 });
      await page.waitForFunction(() => window.game.steer < -0.02);
      const brake = await point("boost");
      await send("touchStart", forward, brake);
      await send("touchMove", rest, brake);
      await page.waitForFunction(() => window.game.speed === 0);
      const parked = await page.evaluate(() => ({ ...window.game.car }));
      await send("touchEnd", brake);
      await expect(page.locator("#boost")).not.toHaveClass(/held/);
      // Keep the first finger down across multiple physics updates.
      await page.evaluate(async () => {
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      });
      const released = await page.evaluate(() => ({
        v: window.game.speed,
        car: { ...window.game.car },
      }));
      await send("touchEnd");
      await idle();
      expect({ straight, ...released }).toEqual({ straight: 0, v: 0, car: parked });
    });

    test("sprint, pan and rotate without leaving a held input behind", async ({ page }) => {
      const { send, point, up, idle, travel } = await hands(page);
      const boost = await point("boost");
      await send("touchStart", boost);
      await send("touchStart", boost, up);
      await page.waitForFunction(() => window.game.speed > 6);
      await expect(page.locator("#enter")).toBeHidden();
      await send("touchEnd", boost);
      await expect(page.locator("#boost")).not.toHaveClass(/held/);
      await page.waitForFunction(() => window.game.speed < 5 && window.game.speed > 1);
      const before = await page.evaluate(() => window.game.view);
      const pan = { id: 3, x: viewport.width / 2, y: viewport.height / 2 };
      await send("touchStart", up, pan);
      await send("touchMove", up, { ...pan, x: pan.x + 65 });
      await page.waitForFunction((v) => Math.abs(window.game.view - v) > 0.2, before);
      await send("touchEnd", { ...pan, x: pan.x + 65 });
      const sprint = await point("boost");
      await send("touchStart", up, sprint);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await page.setViewportSize({ width: viewport.height, height: viewport.width });
      await idle();
      await send("touchEnd");
      await page.waitForFunction(() => window.game.speed === 0);
      await page.locator("#bike").tap();
      await travel("bike");
    });
    test("a sprint held while boarding cannot brake the car or block a fresh brake", async ({
      page,
    }) => {
      const { send, point, up, center, travel, idle } = await hands(page);
      const sprint = await point("boost");
      const enter = await point("enter", 3);
      await send("touchStart", center, sprint);
      await send("touchStart", center, sprint, enter);
      await send("touchEnd", enter);
      await travel("car");
      await expect(page.locator("#boost")).not.toHaveClass(/held/);
      // Moving the old sprint contact onto a pedal must not give it a new role.
      const retired = await point("gas", sprint.id);
      await send("touchMove", center, retired);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      await expect(page.locator("#gas")).not.toHaveClass(/held/);
      const right = { ...up, x: up.x + 15 };
      await send("touchMove", right, retired);
      await page.waitForFunction(() => window.game.speed > 2 && window.game.steer > 0.1);
      await expect(page.locator("#gas")).not.toHaveClass(/held/);
      const brake = await point("boost", 4);
      await send("touchStart", right, retired, brake);
      await send("touchEnd", retired);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchEnd");
      await idle();
    });
    test("walk into a car without lifting the stick, brake and get out", async ({ page }) => {
      const { send, point, tap, up, center, travel, idle } = await hands(page);
      await send("touchStart", center);
      await send("touchMove", up);
      await page.waitForFunction(() => window.game.speed > 0);
      await tap("enter");
      await travel("car");
      await page.waitForFunction(() => window.game.driving && window.game.speed > 2);
      await tap("enter");
      await expect(page.locator("#notice")).toHaveText("请先刹车停稳");
      await travel("car");
      const brake = await point("boost");
      await send("touchStart", up, brake);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await send("touchMove", center, brake);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchEnd", brake);
      await tap("enter", center);
      await travel("walk");
      await send("touchEnd");
      await idle();
    });
    test("ride, change perspective, fly and change gear on the same thumb", async ({ page }) => {
      const { send, tap, up, travel, idle } = await hands(page);
      await send("touchStart", up);
      await tap("bike");
      await travel("bike");
      await page.waitForFunction(() => window.game.biking && window.game.speed > 6);
      await tap("perspective");
      await expect(page.locator("#perspective")).toHaveText(/第三人称/);
      await tap("perspective");
      await expect(page.locator("#perspective")).toHaveText(/第一人称/);
      await tap("flight");
      await travel("wing");
      await tap("bike");
      await travel("jet");
      await page.waitForFunction(() => window.game.flying && window.game.speed > 5);
      await send("touchCancel");
      await idle();
      await page.waitForFunction(() => window.game.speed === 0);
    });
    test("ignore a drag off a button, accept either finger first and release on pause", async ({
      page,
    }) => {
      const { send, point, up, travel, idle } = await hands(page);
      await send("touchStart", up);
      const bike = await point("bike");
      const off = { ...bike, x: viewport.width / 2, y: viewport.height / 2 };
      await send("touchStart", up, bike);
      await send("touchMove", up, off);
      await send("touchEnd", off);
      await travel("walk");
      await send("touchEnd");
      await send("touchStart", bike);
      await send("touchStart", bike, up);
      await send("touchEnd", up);
      await send("touchEnd");
      await travel("bike");
      await idle();
      await send("touchStart", up);
      await page.waitForFunction(() => window.game.speed > 2);
      const pause = await point("pause");
      await send("touchStart", up, pause);
      await send("touchEnd", pause);
      await expect(page.locator("#menu")).toBeVisible();
      await idle();
      await send("touchEnd");
      await page.locator("#resume").tap();
      await page.waitForFunction(() => window.game.speed === 0);
      await page.locator("#bike").tap();
      await travel("walk");
      await page.locator("#bike").click();
      await travel("bike");
      await page.keyboard.press("b");
      await travel("walk");
    });
  });
}

for (const [width, height] of [
  [390, 844],
  [667, 312],
  [320, 330],
] as const) {
  test.describe("hood view " + width, () => {
    test.use({ isMobile: true, hasTouch: true, viewport: { width, height } });
    test("a moving driver keeps the stick and the brake while changing the view", async ({
      page,
    }) => {
      const { send, point, tap, center, up, travel, idle } = await hands(page);
      const button = page.locator("#perspective");
      await send("touchStart", center);
      await send("touchMove", up);
      await page.waitForFunction(() => window.game.speed > 0);
      await tap("enter");
      await travel("car");
      const pedal = await point("boost");
      await expect(button).toContainText("车头视角");
      await page.waitForFunction(() => window.game.speed > 1);
      await tap("perspective");
      await expect(button).toContainText("跟车视角");
      expect(await point("boost")).toEqual(pedal);
      const pose = await page.evaluate(() => ({ ...window.game.car }));
      const turn = { ...up, x: up.x + 10 };
      await send("touchMove", turn);
      await page.waitForFunction(
        ({ x, yaw }) => window.game.car.x > x + 0.12 && window.game.car.yaw > yaw + 0.006,
        pose,
      );
      await tap("perspective", turn);
      await expect(button).toContainText("车头视角");
      await send("touchMove", up);
      await tap("perspective");
      await expect(button).toContainText("跟车视角");
      await send("touchStart", up, pedal);
      await expect(page.locator("#boost")).toHaveClass(/held/);
      await page.waitForFunction(() => window.game.speed === 0);
      await send("touchMove", center, pedal);
      await send("touchEnd", pedal);
      await tap("enter", center);
      await travel("walk");
      await expect(button).toBeHidden();
      await send("touchEnd");
      await idle();
      await page.locator("#enter").tap();
      await expect(button).toContainText("车头视角");
    });
  });
}
