import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { detailFile, modelParts } from "./release-parts.mjs";

export function arrivalChecks(origin, playable, modelCount, suitRequests) {
  const dock = modelParts("watersports");
  const key = "world-xmu:save:v1";
  const spot = "水上运动中心";
  const gate = "大南校门";
  const jump = (page, place) =>
    page.getByRole("button", { name: "传送到" + place, exact: true }).tap();
  const save = (page) => page.evaluate((key) => localStorage.getItem(key), key);

  async function start(page) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        value: { saveData: true, effectiveType: "4g" },
      });
    });
    await page.goto(origin.href);
    await playable(page);
    await page.locator("#pause").tap();
  }

  async function localJumps(page, requests) {
    await start(page);
    await jump(page, gate);
    await expect(page.locator("#menu")).toBeHidden();
    await page.locator("#pause").tap();
    await page.locator("#parked").tap();
    await expect(page.locator("#enter")).toBeVisible();
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
    assert.ok(
      !requests.some((path) =>
        /\/(siming-detail|scenery|ground|terrain[0-9]+|watersports)-/.test(path),
      ),
    );
  }

  // A nearby porch can be inside the gate model's bounds yet require the
  // fitted district surfaces. Neither this pose nor an upper dining floor
  // may become controllable at street height, even with prefetch disabled.
  function stairSave(name, player, walkLevel, label) {
    return async function savedStairs(page, requests) {
      const state = {
        version: 1,
        player,
        walkLevel,
        car: { x: -759.92, z: -514.71, yaw: 1.972 },
        driving: false,
        view: player.yaw,
        pitch: 0.025,
        visited: [0, 1],
      };
      const original = JSON.stringify({ revision: 7, state });
      await page.addInitScript(
        ({ key, original }) => {
          localStorage.setItem(key, original);
          Object.defineProperty(navigator, "connection", {
            value: { saveData: true, effectiveType: "3g" },
          });
        },
        { key, original },
      );
      const hold = Promise.withResolvers();
      await page.route(detailFile, async (route) => {
        await hold.promise;
        await route.continue();
      });
      try {
        await page.goto(origin.href, { waitUntil: "commit" });
        await expect.poll(() => requests.some((path) => detailFile.test(path))).toBe(true);
        await expect(page.locator("#hud")).toBeHidden();
        assert.equal(await save(page), original);
      } finally {
        hold.resolve();
      }
      await playable(page);
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");
      if (name) await expect(page.locator("#location")).toHaveText(name);
      await expect(page.locator("#english")).toContainText(label);
      await page.locator("#pause").tap();
      await page.locator("#save").tap();
      const resumed = JSON.parse(await save(page)).state;
      assert.deepEqual(resumed.player, player);
      assert.equal(resumed.walkLevel, walkLevel);
      modelCount(requests, "siming-detail", 1);
      assert.equal(requests.filter((p) => p.startsWith("/assets/building-access-")).length, 1);
      assert.ok(!requests.includes("/api/save"));
    };
  }

  async function dockArrival(page, requests) {
    // Prove overlap and the landing barrier independently. A save must
    // never record a move to a pontoon which has not loaded.
    const detail = Promise.withResolvers();
    const deck = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await detail.promise;
      await route.continue();
    });
    await page.route(
      (u) => dock.includes(u.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    await start(page);
    const previous = await save(page);
    try {
      await jump(page, spot);
      await expect.poll(() => requests.some((path) => detailFile.test(path))).toBe(true);
      await expect
        .poll(() => requests.filter((path) => dock.includes(path)).length)
        .toBe(dock.length);
      detail.resolve();
      await page.locator('#world[data-buildings="ready"]').waitFor();
      await expect(page.locator("#menu")).toBeVisible();
      await expect(page.locator("#location")).toHaveText(gate);
      assert.equal(await save(page), previous);
    } finally {
      detail.resolve();
      deck.resolve();
    }
    await expect(page.locator("#location")).toHaveText(spot);
    await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
    await expect.poll(() => save(page)).not.toBe(previous);
    modelCount(requests, "watersports", 1);
    modelCount(requests, "siming-detail", 1);

    const restore = Promise.withResolvers();
    await page.route(
      (u) => dock.includes(u.pathname),
      async (route) => {
        await restore.promise;
        await route.continue();
      },
    );
    try {
      await page.reload({ waitUntil: "commit" });
      await page.locator('#world[data-buildings="ready"]').waitFor();
      await expect(page.locator("#world")).toHaveAttribute("data-watersports", "loading");
      assert.equal(
        await page.evaluate(() => performance.getEntriesByName("xmu-playable").length),
        0,
      );
    } finally {
      restore.resolve();
    }
    await playable(page);
    await expect(page.locator("#location")).toHaveText(spot);
    await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
    assert.ok(!requests.includes("/api/save"));
  }

  async function reservoirLanding(page, requests) {
    const deck = Promise.withResolvers();
    await page.route(
      (url) => dock.includes(url.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    await start(page);
    const previous = await save(page);
    try {
      // This point in the reservoir snaps to the tip of the floating
      // pier. Use the atlas's subpixel release coordinates on touch.
      await page.locator("#atlas").evaluate((canvas) => {
        const { left, top, width, height } = canvas.getBoundingClientRect();
        const clientX =
          left + canvas.clientLeft + ((width - 2 * canvas.clientLeft) * 373) / canvas.width;
        const clientY =
          top + canvas.clientTop + ((height - 2 * canvas.clientTop) * 226) / canvas.height;
        canvas.dispatchEvent(
          new PointerEvent("pointerup", { clientX, clientY, pointerType: "touch" }),
        );
        canvas.click();
      });
      await page.locator('#world[data-buildings="ready"][data-watersports="loading"]').waitFor();
      await expect(page.locator("#menu")).toBeVisible();
      await expect(page.locator("#location")).toHaveText(gate);
      assert.equal(await save(page), previous);
    } finally {
      deck.resolve();
    }
    await expect(page.locator("#location")).toHaveText(spot);
    await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
    await expect.poll(() => save(page)).not.toBe(previous);
    const player = JSON.parse(await save(page)).state.player;
    assert.ok(Math.hypot(player.x - 78.279, player.z + 327.626) < 0.01);
    modelCount(requests, "watersports", 1);
    modelCount(requests, "siming-detail", 1);
  }

  async function canceledDock(page, requests) {
    const deck = Promise.withResolvers();
    await page.route(
      (u) => dock.includes(u.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    await start(page);
    try {
      await jump(page, spot);
      await page.locator('#world[data-buildings="ready"][data-watersports="loading"]').waitFor();
      await page.keyboard.press("Escape");
      await expect(page.locator("#menu")).toBeHidden();
    } finally {
      deck.resolve();
    }
    await page.locator('#world[data-watersports="ready"]').waitFor();
    await expect(page.locator("#location")).toHaveText(gate);
    await page.locator("#pause").tap();
    await jump(page, spot);
    await expect(page.locator("#location")).toHaveText(spot);
    modelCount(requests, "watersports", 1);
  }

  async function seedDock(page, photo, tip) {
    const previous = JSON.stringify({
      revision: 4,
      state: {
        version: 1,
        // dockPoint(-5.4, 11) is on the last metre of the floating arm,
        // outside the rectangular margin used for the shore buildings.
        player: tip
          ? { x: 77.28298184089405, z: -328.0073097435675, yaw: -1.6580627893946132 }
          : { x: 83.69332458508606, z: -339.6231397139995, yaw: -1.6580627893946132 },
        car: { x: -759.92, z: -514.71, yaw: 1.972 },
        driving: false,
        outfit: photo ? 1 : 2,
        view: -1.6580627893946132,
        pitch: 0.35,
        visited: [19],
      },
    });
    await page.addInitScript(
      ({ key, previous }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, previous);
      },
      { key, previous },
    );
    return previous;
  }

  // A stationary pedestrian saved by the Water Sports jump. The full
  // district is ready before the separate pontoon model arrives.
  async function savedDockTour(page, requests, photo, tip = false) {
    const previous = await seedDock(page, photo, tip);
    const deck = Promise.withResolvers();
    await page.route(
      (url) => dock.includes(url.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    const world = page.locator("#world");
    const nextFrames = () =>
      page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
    try {
      const path = tip ? "/" : photo ? "/?gate=danan" : "/?place=unknown-pontoon-view";
      await page.goto(new URL(path, origin).href, { waitUntil: "commit" });
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      if (photo) {
        await playable(page);
        await expect(page.locator("#viewfinder")).toBeVisible();
        await expect(page.locator("#caption")).toContainText(gate);
        await nextFrames();
        assert.ok(!requests.some((file) => dock.includes(file)));
        assert.equal(await save(page), previous);
        await page.keyboard.press("Escape");
      }
      await expect(world).toHaveAttribute("data-watersports", "loading");
      await expect
        .poll(() => requests.filter((file) => dock.includes(file)).length)
        .toBe(dock.length);
      await nextFrames();
      // An unrelated photo is playable. A missing photo instead restores
      // the walker directly, so its first playable frame must wait too.
      assert.equal(
        await page.evaluate(() => performance.getEntriesByName("xmu-playable").length),
        photo ? 1 : 0,
      );
      assert.equal(await world.getAttribute("data-pose"), null, "walker shown without the deck");
      assert.equal(await save(page), previous);
    } finally {
      deck.resolve();
    }
    await playable(page);
    await expect(world).toHaveAttribute("data-watersports", "ready");
    await expect(world).toHaveAttribute("data-pose", "Idle");
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect(world).toHaveAttribute("data-outfit", photo ? "极光蓝" : "落日红");
    suitRequests(requests, "hero");
    await expect(page.locator("#viewfinder")).toBeHidden();
    await expect(page.locator("#status")).toBeHidden();
    await expect(page.locator("#location")).toHaveText(spot);
    assert.equal(await save(page), previous);
    modelCount(requests, "watersports", 1);
    assert.ok(!requests.includes("/api/save"));
  }

  async function savedDockPhoto(page, requests) {
    await savedDockTour(page, requests, true);
  }

  async function savedDockFallback(page, requests) {
    await savedDockTour(page, requests, false);
  }
  async function savedDockTip(page, requests) {
    await savedDockTour(page, requests, false, true);
  }

  async function retiredSavedDock(page, requests) {
    const previous = await seedDock(page, false, true);
    const part = dock[0];
    await page.route("**" + part, (route) => route.fulfill({ status: 404, body: "" }), {
      times: 1,
    });
    await page.goto(origin.href, { waitUntil: "commit" });
    const refresh = page.locator("#status").getByRole("button", { name: "刷新", exact: true });
    await refresh.waitFor();
    assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
    assert.equal(await save(page), previous);
    assert.equal(requests.filter((file) => file === part).length, 1);
    await Promise.all([page.waitForEvent("load"), refresh.tap()]);
    await playable(page);
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-watersports", "ready");
    await expect(world).toHaveAttribute("data-outfit", "落日红");
    await expect(page.locator("#location")).toHaveText(spot);
    await expect(page.locator("#saveStatus")).toContainText("已读取");
    assert.equal(await save(page), previous);
    assert.equal(requests.filter((file) => file === part).length, 2);
    assert.ok(!requests.includes("/api/save"));
  }

  async function meteredDistantDock(page, requests) {
    await page.addInitScript((key) => {
      const state = {
        version: 1,
        player: { x: -539, z: -244, yaw: 1.72 },
        car: { x: -759.92, z: -514.71, yaw: 1.972 },
        driving: false,
        view: -1.17,
        pitch: -0.069,
        visited: [0, 1],
      };
      localStorage.setItem(key, JSON.stringify({ revision: 4, state }));
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    }, key);
    await page.goto(origin.href);
    await playable(page);
    const world = page.locator("#world");
    await expect(page.locator("#saveStatus")).toContainText("已读取");
    await expect(world).toHaveAttribute("data-buildings", "ready");
    await page.evaluate(async () => {
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
    });
    assert.ok(!requests.some((path) => dock.includes(path)), "distant dock behind the player");
    // The saved player faces the dock. Recenter the camera to bring it into view.
    await page.keyboard.press("c");
    await expect(world).toHaveAttribute("data-watersports", "ready", { timeout: 15000 });
    modelCount(requests, "watersports", 1);
    assert.ok(!requests.includes("/api/save"));
  }

  return [
    localJumps,
    // Middle tread of the porch 81 m north of the gate, beyond the
    // staging radius. The level landing above it has no stair label.
    stairSave(undefined, { x: -737.013, z: -594.486, yaw: 0.389 }, undefined, "楼梯"),
    stairSave("芙蓉餐厅", { x: -269.79, z: -139.03, yaw: -0.346 }, 3, "3 楼"),
    stairSave("南光餐厅", { x: -544.97, z: -74.25, yaw: -1.78 }, 2, "2 楼"),
    dockArrival,
    reservoirLanding,
    canceledDock,
    savedDockPhoto,
    savedDockFallback,
    savedDockTip,
    retiredSavedDock,
    meteredDistantDock,
  ];
}
