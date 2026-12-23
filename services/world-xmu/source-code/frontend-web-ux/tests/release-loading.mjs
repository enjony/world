// Exercise the packed build, including failures which the Vite GLB routes
// cannot simulate. Use a disposable profile and an isolated local save store.
import { transitChecks } from "./release-transit.mjs";
import { albumChecks } from "./release-album.mjs";
import { arrivalChecks } from "./release-travel.mjs";
import { walkingChecks } from "./release-walking.mjs";
import { landmarkChecks } from "./release-landmarks.mjs";
import { monumentChecks } from "./release-monuments.mjs";
import { campusPauseTests } from "./campus-pause.mjs";
import { priorityChecks } from "./release-priority.mjs";
import { buildingParts, detailFile, modelParts } from "./release-parts.mjs";
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:5298/");
if (!["127.0.0.1", "localhost"].includes(origin.hostname)) throw Error("Use a local test server");
const browser = await chromium.launch({ channel: "chrome" });

// Each scenario gets fresh storage and a cold cache. Close the previous WebGL
// context before loading the next game on memory-constrained machines.
async function isolated(check, desktop = false) {
  const page = await browser.newPage({
    viewport: desktop ? { width: 1024, height: 640 } : { width: 390, height: 844 },
    hasTouch: !desktop,
    isMobile: !desktop,
  });
  const errors = [],
    requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  try {
    await check(page, requests);
    assert.deepEqual(errors, []);
  } finally {
    await page.context().close();
  }
}

// The failure has to be recoverable even when none of the module's code ran.
async function unavailableEntry(page, requests) {
  for (const [path, file, mark] of [
    ["/", "main", "xmu-playable"],
    ["/", "App", "xmu-playable"],
    ["/campus?mode=sandbox", "three", "xmu-campus-interactive"],
  ]) {
    const missing = new RegExp("/assets/" + file + "-[\\w-]+\\.js$");
    await page.route(missing, (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(new URL(path, origin).href);
    const refresh = page.locator("#startup, #status").getByRole("button", { name: "刷新" });
    await refresh.waitFor();
    assert.equal(await page.evaluate((key) => performance.getEntriesByName(key).length, mark), 0);
    // A browser can request a failed preload again as a static import.
    // The page itself must never loop or touch a save before recovery.
    assert.ok(requests.some((url) => missing.test(url)));
    assert.equal(requests.filter((url) => url === new URL(path, origin).pathname).length, 1);
    assert.ok(!requests.includes("/api/save"));
    await page.unroute(missing);
    await Promise.all([page.waitForEvent("load"), refresh.tap()]);
    await page.waitForFunction((key) => performance.getEntriesByName(key).length === 1, mark);
    assert.equal(page.url(), new URL(path, origin).href);
    requests.length = 0;
  }
}

async function playable(page) {
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length === 1);
}

function modelCount(requests, file, firstAttempts, firstOnly = false) {
  const all = modelParts(file);
  const expected = firstOnly ? all.slice(0, 1) : all;
  for (const [index, url] of expected.entries()) {
    assert.equal(
      requests.filter((path) => path === url).length,
      index === 0 ? firstAttempts : 1,
      file + " downloads for " + url,
    );
  }
}

function suitRequests(requests, ...suits) {
  const files = requests.filter((file) => /^\/assets\/(egret|hero)(-.*)?\.(bin|glb)$/.test(file));
  assert.deepEqual(files.sort(), suits.flatMap(modelParts).sort(), "Unexpected avatar downloads");
}

async function atGate(page, requests) {
  // These scenarios intercept the automatic district download. A 3G
  // connection skips it by design, as checked separately in parkedDataSaver.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
  });
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  const world = page.locator("#world");
  assert.equal(await world.getAttribute("data-buildings"), "gate");
  // The entrance survey replaced 256 baked parts in these gate batches
  // with terrain-fitted steps and doorways built with the district.
  assert.equal(await world.getAttribute("data-building-parts"), "16041");
  await page.waitForFunction(() => document.querySelector("#world").dataset.buildings === "gate");
  await expect.poll(() => requests.some((path) => detailFile.test(path))).toBe(true);
  suitRequests(requests, "egret");
  modelCount(requests, "siming-gate", 1);
  modelCount(requests, "siming-detail", 1, true);
  assert.ok(!requests.some((path) => /luxun|chen-jiageng|watersports|\.glb$/.test(path)));
}

async function fullCampus(page, requests, attempts) {
  const world = page.locator('#world[data-buildings="ready"]');
  await world.waitFor();
  assert.equal(await world.getAttribute("data-building-parts"), String(buildingParts));
  suitRequests(requests, "egret");
  modelCount(requests, "siming-gate", 1);
  modelCount(requests, "siming-detail", attempts);
  assert.ok(!requests.some((path) => path.endsWith(".glb")));
}

async function retiredSuit(page, requests) {
  const missing = modelParts("egret")[0];
  await page.route(new URL(missing, origin).href, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  // Let a transient retry interval elapse. A retired hash must stay retired
  // even when the player reselects the suit.
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 16000;
  });
  for (const name of ["海盐橙", "极光蓝", "落日红", "落日红"]) {
    await page.locator("#pause").tap();
    await page.locator("#appearance").tap();
    await expect(world).toHaveAttribute("data-outfit", name);
  }
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect(world).toHaveAttribute("data-outfit", "落日红");
  suitRequests(requests, "egret", "hero");
}

async function savedWardrobe(page, requests) {
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  const preloads = () =>
    page
      .locator('link[rel="preload"][as="fetch"]')
      .evaluateAll((links) => links.map((link) => new URL(link.href).pathname).sort());
  const gate = modelParts("siming-gate");
  assert.deepEqual(await preloads(), [...gate, ...modelParts("egret")].sort());
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  suitRequests(requests, "egret");
  // Cycle through both rigs twice. Only the first change needs a download.
  for (const name of ["海盐橙", "极光蓝", "落日红", "白鹭机甲", "海盐橙"]) {
    await page.locator("#pause").tap();
    await page.locator("#appearance").tap();
    await expect(world).toHaveAttribute("data-outfit", name);
    suitRequests(requests, "egret", "hero");
  }
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem("world-xmu:save:v1")).state.outfit),
    0,
  );
  requests.length = 0;
  await page.reload();
  await playable(page);
  assert.deepEqual(await preloads(), [...gate].sort());
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  suitRequests(requests, "hero");
  modelCount(requests, "siming-gate", 1);
}

async function driveAndRestore(page, requests) {
  const detail = Promise.withResolvers();
  await page.route(
    detailFile,
    async (route) => {
      await detail.promise;
      await route.fulfill({ body: "truncated" });
    },
    { times: 1 },
  );
  try {
    await atGate(page, requests);
    await page.locator("#enter").tap();
    await page.locator("#gas").waitFor();
  } finally {
    detail.resolve();
  }
  await fullCampus(page, requests, 2);
  assert.equal(await page.locator("#world").getAttribute("data-travel"), "car");
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  await page.waitForFunction(() =>
    document.querySelector("#saveStatus").textContent.includes("已保存"),
  );
  assert.ok(!requests.includes("/api/save"));
  requests.length = 0;
  await page.reload();
  await page.waitForFunction(() =>
    document.querySelector("#saveStatus").textContent.includes("已读取"),
  );
  await page.locator('#world[data-travel="car"]').waitFor();
  suitRequests(requests, "egret");
}

async function changedRelease(page, requests) {
  const detail = Promise.withResolvers();
  await page.route(
    detailFile,
    async (route) => {
      await detail.promise;
      await route.fulfill({ status: 404, body: "" });
    },
    { times: 1 },
  );
  try {
    await atGate(page, requests);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
  } finally {
    detail.resolve();
  }
  const reload = page.locator("#mapHint").getByRole("button", { name: "刷新", exact: true });
  await reload.waitFor();
  modelCount(requests, "siming-detail", 1, true);
  // Reload only on explicit user action. A page with new module URLs can
  // then recover the save and load a consistent pair of building layers.
  await Promise.all([page.waitForEvent("load"), reload.tap()]);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  modelCount(requests, "siming-detail", 2, true);
}

async function staleScenery(page, requests) {
  const scenery = /\/assets\/scenery-[\w-]+\.js$/;
  await page.route(scenery, (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  await page.locator('#world[data-buildings="error"]').waitFor();
  // The early gate remains usable even if a later release retired a chunk.
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  await page.locator("#collegeTour").tap();
  const reload = page.locator("#mapHint").getByRole("button", { name: "刷新", exact: true });
  await reload.waitFor();
  assert.ok(requests.some((file) => scenery.test(file)));
  assert.equal(requests.filter((path) => path === "/").length, 1);
  await page.unroute(scenery);
  await Promise.all([page.waitForEvent("load"), reload.tap()]);
  await playable(page);
  await page.locator('#world[data-travel="car"][data-buildings="ready"]').waitFor();
  assert.ok(!requests.includes("/api/save"));
}

async function staleSavedDistrict(page, requests) {
  const state = {
    version: 1,
    player: { x: -539, z: -244, yaw: -1.17 },
    car: { x: -759.92, z: -514.71, yaw: 1.972 },
    driving: false,
    view: -1.17,
    pitch: -0.069,
    visited: [0, 1],
  };
  const key = "world-xmu:save:v1";
  const save = JSON.stringify({ revision: 4, state });
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    },
    { key, save },
  );
  await page.route(detailFile, (route) => route.fulfill({ status: 404, body: "" }), { times: 1 });
  await page.goto(origin.href, { waitUntil: "commit" });
  const refresh = page.locator("#status").getByRole("button", { name: "刷新", exact: true });
  await refresh.waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), key), save);
  assert.ok(!requests.includes("/api/save"));
  modelCount(requests, "siming-detail", 1, true);
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await playable(page);
  await page.waitForFunction(() =>
    document.querySelector("#saveStatus").textContent.includes("已读取"),
  );
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.includes("/api/save"));
  modelCount(requests, "siming-detail", 2, true);
}

async function distantLettering(page) {
  // The library's 1440-pixel texture contains individually labelled books.
  // Observe real paint calls without exposing any game state in the release.
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const draw = proto.fillText;
    window.spinePaints = 0;
    proto.fillText = function (text, ...args) {
      if (text === "B84-0") window.spinePaints++;
      return draw.call(this, text, ...args);
    };
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.equal(await page.evaluate(() => window.spinePaints), 0);
  await page.goto(new URL("/?place=海韵学生公寓图书馆&angle=4", origin).href);
  await playable(page);
  assert.equal(await page.evaluate(() => window.spinePaints), 1);
  await page.goto(new URL("/?place=艺术学院&angle=1", origin).href);
  await playable(page);
  await page.waitForFunction(() =>
    [...document.fonts].some(
      (face) => face.family === "ArtsInscription" && face.status === "loaded",
    ),
  );
}

// A sports photo samples the height grid as the guide module is evaluated.
// Check the rendered camera, since an underground photo still has a valid title.
async function sportsCamera(page, name, x, z) {
  await page.addInitScript(
    ([cx, cz]) => {
      const gl = WebGL2RenderingContext.prototype;
      const set = gl.uniform3f;
      gl.uniform3f = function (location, x, y, z) {
        if (Math.abs(x - cx) < 0.01 && Math.abs(z - cz) < 0.01) window.sportsCameraY = y;
        return set.call(this, location, x, y, z);
      };
    },
    [x, z],
  );
  await page.goto(new URL("/?place=" + encodeURIComponent(name), origin).href);
  await playable(page);
  return page.evaluate(() => window.sportsCameraY);
}

async function directGolfPhoto(page) {
  const height = await sportsCamera(page, "高尔夫球场", -82.8, -680.8);
  await expect(page.locator("#sceneName")).toHaveText("高尔夫教学练习场");
  // The first camera is at eye level above the 52 m practice gallery.
  assert.ok(height > 53 && height < 55, "Golf camera elevation: " + height);
}

async function directHaiyunPhoto(page) {
  const height = await sportsCamera(page, "棒垒球场", 1209.529, -697.187);
  await expect(page.locator("#caption")).toContainText("1 / 5");
  // The field tour starts 1.72 m above the north terrace, after grading.
  assert.ok(Math.abs(height - 19.119) < 0.02, "Haiyun camera elevation: " + height);
}

async function sportsDirectory(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { saveData: true } });
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#pause").tap();
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
  const directory = /\/bird-view-[\w-]+\.js$/;
  assert.ok(!requests.some((path) => directory.test(path) || detailFile.test(path)));
  // The atlas stays open underneath the directory. It should show the
  // full elevation bands as soon as the district joins the scene.
  const atlas = () => page.locator("#atlas").evaluate((canvas) => canvas.toDataURL());
  const gate = await atlas();
  await page.locator("#sportsTour").tap();
  await expect(page.locator("#birdFilter")).toHaveValue("运动", { timeout: 15000 });
  assert.ok((await atlas()) !== gate, "Open atlas still uses the gate terrain");
  await page.locator("#birdSearch").fill("高尔夫球场");
  await page.locator("#birdList [data-key=b390057]").tap();
  await page.locator("#birdWalk").tap();
  await expect(page.locator("#location")).toHaveText("高尔夫教学练习场");
  assert.equal(requests.filter((path) => directory.test(path)).length, 1);
  modelCount(requests, "siming-detail", 1);
}

async function guidedView(page, requests) {
  const detail = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await detail.promise;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(detailFile),
      page.goto(new URL("/?college=law", origin).href, { waitUntil: "commit" }),
    ]);
    assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
  } finally {
    detail.resolve();
  }
  await playable(page);
  await fullCampus(page, requests, 1);
  await page.locator("#sceneName").filter({ hasText: "法学院" }).waitFor();
}

const districtShaders = /\/district-shaders-[\w-]+\.js$/;

async function slowShaderImport(page, requests) {
  const held = Promise.withResolvers();
  await page.route(districtShaders, async (route) => {
    await held.promise;
    await route.continue();
  });
  try {
    await page.goto(origin.href, { waitUntil: "commit" });
    await playable(page);
    await fullCampus(page, requests, 1);
    assert.equal(requests.filter((path) => districtShaders.test(path)).length, 1);
  } finally {
    held.resolve();
  }
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
}

async function trainingDock(page, requests) {
  // Direct links must start the dock transfer before the district finishes.
  const detail = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await detail.promise;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(/\/watersports-[a-f0-9]{16}\.bin$/),
      page.goto(new URL("/?place=情人谷水上训练基地&angle=3", origin).href, {
        waitUntil: "commit",
      }),
    ]);
  } finally {
    detail.resolve();
  }
  await playable(page);
  await fullCampus(page, requests, 1);
  assert.equal(await page.locator("#world").getAttribute("data-watersports"), "ready");
  assert.ok(!requests.some((path) => districtShaders.test(path)));
  modelCount(requests, "watersports", 1);
  assert.match(await page.locator("#caption").textContent(), /3 \/ 4\s+情人谷水上训练基地/);
  await page.getByRole("button", { name: "从浮桥出发" }).tap();
  await page.locator("#viewfinder").waitFor({ state: "hidden" });
  await page.locator("#hud").waitFor();
  await page.locator('#world[data-travel="walk"]').waitFor();
}

async function offlineOverview(page) {
  const home = new URL("/campus", origin).href;
  const ready = page.locator('#viewer[data-stage="ready"]');
  const [white] = await Promise.all([
    page.waitForResponse(/\/campus-white-[a-f0-9]{16}\.bin$/),
    page.goto(home),
  ]);
  await ready.waitFor();
  // Keep the real HTTP cache active. Playwright routing disables it.
  await page.addInitScript(() => {
    const mode = sessionStorage.getItem("connection");
    if (!mode) return;
    Object.defineProperty(navigator, "onLine", { value: false });
    const read = window.fetch;
    window.fetch = (file, options) => {
      if (
        String(file).includes("/campus-overview-") ||
        (mode === "empty" && String(file).includes("/campus-white"))
      )
        return Promise.reject(new TypeError("Offline"));
      return read(file, options);
    };
  });
  await page.evaluate(() => sessionStorage.setItem("connection", "cached"));
  await page.reload();
  await ready.waitFor({ timeout: 5000 });
  assert.equal(await page.locator("#status").isHidden(), true);
  if (white.headers()["cache-control"]?.includes("immutable")) {
    const transfer = await page.evaluate(
      (url) => performance.getEntriesByName(url).at(-1)?.transferSize,
      white.url(),
    );
    assert.equal(transfer, 0);
  }
  await page.evaluate(() => sessionStorage.setItem("connection", "empty"));
  await page.reload();
  const refresh = page.locator("#status").getByRole("button", { name: "刷新" });
  await refresh.waitFor({ timeout: 5000 });
  await page.evaluate(() => sessionStorage.removeItem("connection"));
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await ready.waitFor();
}

async function suspendedFrames(page) {
  // Background tabs can load assets while all frame callbacks are frozen.
  await page.addInitScript(() => {
    Object.defineProperty(document, "hidden", { value: true });
    window.requestAnimationFrame = () => 0;
  });
  for (const [path, dependency] of [
    ["/?place=情人谷水上训练基地&angle=3", /\/scene-guide-[\w-]+\.js$/],
    ["/campus?mode=sandbox", /\/campus-site-[a-f0-9]{16}\.bin$/],
  ]) {
    await Promise.all([
      page.waitForRequest(dependency, { timeout: 10000 }),
      page.goto(new URL(path, origin).href),
    ]);
  }
}

async function pauseTerrain(page, requests) {
  const part = /\/campus-site-[a-f0-9]{16}\.bin$/;
  const resume = Promise.withResolvers();
  await page.route(part, async (route) => {
    await resume.promise;
    await route.continue();
  });
  let count;
  try {
    await Promise.all([
      page.waitForRequest(part),
      page.goto(new URL("/campus?mode=sandbox", origin).href),
    ]);
    await page.locator("#white").tap();
    await page.locator('#viewer[data-stage="ready"]').waitFor();
    count = requests.filter((path) => part.test(path)).length;
    assert.ok(count > 0 && count <= 8);
  } finally {
    resume.resolve();
  }
  await page.waitForFunction(
    (n) =>
      performance.getEntriesByType("resource").filter((e) => e.name.includes("/campus-site-"))
        .length >= n,
    count,
  );
  // Let the buffered responses finish their integrity checks in white mode.
  await page.locator("#plus").tap();
  await page.locator("#minus").tap();
  assert.equal(requests.filter((path) => part.test(path)).length, count);
  await page.locator("#color").tap();
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
  assert.equal(requests.filter((path) => part.test(path)).length, modelParts("campus-site").length);
}

async function staleTerrain(page, requests) {
  const part = /\/campus-site-[a-f0-9]{16}\.bin$/;
  let missing;
  await page.route(
    part,
    (route) => {
      missing = new URL(route.request().url()).pathname;
      return route.fulfill({ status: 404, body: "" });
    },
    { times: 1 },
  );
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  await page.locator('#viewer[data-stage="error"]').waitFor();
  assert.ok(missing);
  await refreshTerrain(page, requests, missing);
}

async function staleTerrainDecoder(page, requests) {
  // Only the fallback needs this module. Simulate worker rejection and a
  // release between interactive overview and the final terrain decode.
  const decoder = /\/site-transfer-[\w-]+\.js$/;
  await page.context().route(/\/model-worker-[\w-]+\.js$/, (route) => route.abort("failed"));
  await page.route(decoder, (route) => route.fulfill({ status: 404, body: "" }), { times: 1 });
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  await page.locator('#viewer[data-stage="error"]').waitFor();
  const missing = requests.find((path) => decoder.test(path));
  assert.ok(missing);
  assert.equal(
    requests.filter((path) => path.includes("/campus-site-")).length,
    modelParts("campus-site").length,
  );
  await refreshTerrain(page, requests, missing);
}

async function refreshTerrain(page, requests, missing) {
  const pieces = () => requests.filter((path) => path.includes("/campus-site-")).length;
  const received = pieces();
  assert.equal(requests.filter((path) => path === missing).length, 1);
  const zoom = await page.locator("#scale").getAttribute("style");
  await page.locator("#plus").tap();
  await page.waitForFunction(
    (old) => document.querySelector("#scale").getAttribute("style") !== old,
    zoom,
  );
  // Switching layers must not restart an obsolete 70 MB manifest.
  await page.locator("#white").tap();
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  await page.locator("#color").tap();
  assert.equal(await page.locator("#viewer").getAttribute("data-stage"), "error");
  assert.equal(requests.filter((path) => path === missing).length, 1);
  assert.equal(pieces(), received);
  // The overview stays usable until the visitor explicitly reloads.
  const reload = page.locator("#stream").getByRole("button", { name: "刷新", exact: true });
  await Promise.all([page.waitForEvent("load"), reload.tap()]);
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.equal(requests.filter((path) => path === missing).length, 2);
  assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
}

async function sandbox(page, requests) {
  let failed,
    blocked = 0;
  const pieces = new Map();
  await page.route(/\/campus-site-[a-f0-9]{16}\.bin$/, async (route) => {
    const url = route.request().url();
    pieces.set(url, (pieces.get(url) ?? 0) + 1);
    if (!failed) {
      failed = url;
      return route.abort("connectionreset");
    }
    await route.continue();
  });
  // Fail the actual worker script before it can take ownership of the buffer.
  await page.context().route(/\/model-worker-[\w-]+\.js$/, (route) => {
    if (!pieces.size) return route.continue();
    blocked++;
    return route.abort("connectionreset");
  });
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  const viewer = page.locator("#viewer");
  const initial = await page.locator("#scale").getAttribute("style");
  await page.locator("#plus").tap();
  await page.waitForFunction(
    (old) => document.querySelector("#scale").getAttribute("style") !== old,
    initial,
  );
  const zoom = await page.locator("#scale").getAttribute("style");
  await page.locator('#viewer[data-stage="ready"],#viewer[data-stage="error"]').waitFor();
  assert.equal(await viewer.getAttribute("data-stage"), "ready");
  assert.equal(await page.locator("#scale").getAttribute("style"), zoom);
  assert.equal(await viewer.getAttribute("data-tree-instances"), "5202");
  assert.equal(blocked, 1);
  assert.equal(pieces.size, modelParts("campus-site").length);
  for (const [url, count] of pieces) assert.equal(count, url === failed ? 2 : 1, url);
  assert.ok(!requests.includes("/assets/campus-site.glb"));
  await page.locator("#white").tap();
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  modelCount(requests, "campus-white", 1);
  await page.locator("#color").tap();
  assert.equal(await viewer.getAttribute("data-stage"), "ready");
}

async function travelPreparation(page, requests) {
  const optional = /\/(viewpoints|scene-guide|slope-map|desktop|monuments|images)-[\w-]+\.js$/;
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.some((path) => optional.test(path)));
  const early = await page.evaluate(() => {
    const ready = performance.getEntriesByName("xmu-playable")[0].startTime;
    return performance
      .getEntriesByType("resource")
      .filter((entry) => entry.startTime < ready)
      .map((entry) => new URL(entry.name).pathname);
  });
  assert.ok(
    !early.some((path) =>
      /\/(siming-detail|ground|terrain\d+|scenery|districts|east|gardens|colleges|model-worker)-/.test(
        path,
      ),
    ),
  );
  await page.locator("#pause").tap();
  await expect.poll(() => requests.filter((file) => optional.test(file)).length).toBe(3);
  await expect
    .poll(() => requests.filter((file) => /\/slope-map-[\w-]+\.css$/.test(file)).length)
    .toBe(1);
  // Preparation must neither display the tools nor evaluate the slope survey.
  assert.equal(await page.locator("#slopeMap").count(), 0);
  assert.ok(await page.locator("#viewfinder").isHidden());
  await page.locator("#collegeTour").tap();
  await page.locator("#viewfinder").waitFor();
  assert.equal(requests.filter((file) => optional.test(file)).length, 3);
  assert.equal(requests.filter((file) => file === "/api/save").length, 0);
}

async function approach(page, requests, conserve) {
  const dock = modelParts("watersports");
  const starts = [];
  await page.addInitScript((conserve) => {
    const state = {
      version: 1,
      player: { x: -650, z: -514, yaw: 1.972 },
      car: { x: -759.92, z: -514.71, yaw: 1.972 },
      driving: false,
      view: 1.972,
      pitch: -0.069,
      visited: [0, 1],
    };
    localStorage.setItem("world-xmu:save:v1", JSON.stringify({ revision: 4, state }));
    Object.defineProperty(navigator, "connection", {
      value: { saveData: conserve, effectiveType: "4g" },
    });
    const original = window.fetch;
    window.dockReads = [];
    window.fetch = (file, options) => {
      if (String(file).includes("/watersports-"))
        window.dockReads.push({
          ready: performance.getEntriesByName("xmu-playable").length,
          priority: options?.priority,
        });
      return original(file, options);
    };
  }, conserve);
  // Route interception disables HTTP caching. Reusing a speculative request
  // must also work when the user travels before the last response arrives.
  const pending = Promise.withResolvers();
  await page.route(/\/watersports-[a-f0-9]{16}\.bin$/, async (route) => {
    starts.push(new URL(route.request().url()).pathname);
    await pending.promise;
    await route.continue();
  });
  try {
    await page.goto(origin.href);
    await playable(page);
    await expect(page.locator("#saveStatus")).toContainText("已读取");
    if (!conserve) await expect.poll(() => starts.length).toBe(dock.length);
    await page.locator("#pause").tap();
    assert.equal(starts.length, conserve ? 0 : dock.length);
    assert.equal(await page.locator("#world").getAttribute("data-watersports"), null);
    await page.getByRole("button", { name: "传送到水上运动中心", exact: true }).tap();
    await page.locator('#world[data-watersports="loading"]').waitFor();
  } finally {
    pending.resolve();
  }
  await page.locator('#world[data-watersports="ready"]').waitFor();
  modelCount(requests, "watersports", 1);
  const reads = await page.evaluate(() => window.dockReads);
  assert.deepEqual(
    reads,
    dock.map(() => ({ ready: 1, priority: conserve ? "high" : "low" })),
  );
}
const warmDock = (page, requests) => approach(page, requests, false);
const conserveData = (page, requests) => approach(page, requests, true);

async function referenceImages(page, requests) {
  await page.goto(new URL("/campus", origin).href);
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.ok(!requests.some((url) => /\/(projection-|seedream-|images-)/.test(url)));
  await page.locator("#places").selectOption("songen");
  await page.locator("#sheet").click();
  const image = page.locator("#picture");
  await image.waitFor();
  const projection = await image.getAttribute("src");
  assert.ok(projection.startsWith("blob:"));
  assert.ok(await image.evaluate((i) => i.complete && i.naturalWidth > 0));
  await page.locator("#seedream").click();
  await expect.poll(() => image.getAttribute("src")).not.toBe(projection);
  await image.waitFor();
  assert.ok(await image.evaluate((i) => i.complete && i.naturalWidth > 0));
  assert.ok(requests.some((url) => /\/seedream-songen-[a-f0-9]{16}\.part$/.test(url)));
  await page.locator("#blender").click();
  await image.waitFor();
  assert.ok(await image.evaluate((i) => i.complete && i.naturalWidth > 0));
  await page.keyboard.press("Escape");
  await expect.poll(() => image.getAttribute("src")).toBeNull();
}

// A connection lost at the gate may stay offline well beyond all ordinary
// retry delays. A successful sibling is retained throughout the wait.
async function reconnectAtGate(page) {
  await page.addInitScript(() => {
    let online = true;
    Object.defineProperty(navigator, "onLine", { get: () => online });
    window.resumeNetwork = () => {
      online = true;
      window.dispatchEvent(new Event("online"));
    };
    const original = window.fetch;
    window.gateCalls = [];
    window.fetch = (path, options) => {
      if (/\/(egret|hero|siming-gate)-/.test(path)) {
        window.gateCalls.push(path);
        if (
          path.includes("/siming-gate-") &&
          window.gateCalls.filter((x) => x === path).length === 1
        ) {
          online = false;
          return Promise.reject(new TypeError("offline"));
        }
      }
      return original(path, options);
    };
  });
  await page.goto(origin.href);
  await page.waitForFunction(() => navigator.onLine === false && window.gateCalls.length >= 2);
  // The original backoffs are 250 and 500 ms. No retry should fire offline.
  await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => window.gateCalls.length), 2);
  await page.evaluate(() => window.resumeNetwork());
  await playable(page);
  const calls = await page.evaluate(() => window.gateCalls);
  suitRequests(calls, "egret");
  modelCount(calls, "siming-gate", 2);
}

// Open the menu between installing input handlers and drawing the first
// frame. Resume after the last response, while the district is assembling.
async function earlyDesktopMenu(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
    const observer = new MutationObserver(() => {
      if (document.getElementById("hud")?.hidden !== false) return;
      observer.disconnect();
      document.getElementById("world").addEventListener(
        "districtdownload",
        () => {
          performance.mark("test-download");
          document.getElementById("resume").click();
        },
        { once: true },
      );
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape" }));
      document.getElementById("bike").dispatchEvent(new PointerEvent("pointerenter"));
      document.getElementById("flight").dispatchEvent(new FocusEvent("focus"));
      document.getElementById("busOpen").click();
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  });
  await page.goto(origin.href, { waitUntil: "commit" });
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 15000 });
  await fullCampus(page, requests, 1);
  const [download, play, first] = await page.evaluate(() => [
    performance.getEntriesByName("test-download")[0].startTime,
    performance.getEntriesByName("xmu-playable")[0].startTime,
    performance
      .getEntriesByType("resource")
      .find((r) => /\/materials\/(surfaces|relief)-/.test(r.name)).startTime,
  ]);
  assert.ok(download <= play && play <= first);
  // The early navigation is intentional. Pointer hints must wait for play.
  const gear = /\/(?:moto|flight-kit)-[\w-]+\.js$/;
  assert.ok(!requests.some((file) => gear.test(file)));
  await page.locator("#bike").dispatchEvent("pointerenter");
  await page.locator("#flight").dispatchEvent("focus");
  await expect.poll(() => new Set(requests.filter((file) => gear.test(file))).size).toBe(2);
  await expect(page.locator("#busMap")).not.toBeVisible();
}

// The last district response releases the network for textures. A slow
// model worker must not delay those downloads or block the entrance.
async function desktopAtlasOrder(page, requests) {
  const texture = /\/materials\/(surfaces|relief)-/;
  const district = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await district.promise;
    await route.continue();
  });
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (model, ...args) {
      if (model?.encoding !== "siming") return send.call(this, model, ...args);
      window.finishDistrict = () => send.call(this, model, ...args);
    };
  });
  try {
    await atGate(page, requests);
    const others = modelParts("siming-detail").slice(1);
    await page.waitForFunction(
      (list) =>
        list.every((path) => performance.getEntriesByName(new URL(path, location).href).length),
      others,
    );
    assert.ok(!requests.some((path) => texture.test(path)));
  } finally {
    district.resolve();
  }
  await page.waitForFunction(() => !!window.finishDistrict);
  try {
    await expect.poll(() => requests.some((path) => texture.test(path))).toBe(true);
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
    await page.keyboard.press("e");
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  } finally {
    await page.evaluate(() => window.finishDistrict());
  }
  await fullCampus(page, requests, 1);
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 15000,
  });
  const files = requests.filter((path) => texture.test(path));
  assert.equal(files.length, new Set(files).size);
}

async function desktopDataSaver(page, requests) {
  await page.addInitScript(() => {
    const network = Object.assign(new EventTarget(), { saveData: true, effectiveType: "4g" });
    Object.defineProperty(navigator, "connection", { value: network });
    window.changeNetwork = (saveData, effectiveType) => {
      Object.assign(network, { saveData, effectiveType });
      network.dispatchEvent(new Event("change"));
    };
  });
  await page.goto(origin.href);
  await playable(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  const background = () =>
    requests.filter((path) =>
      /\/(ground|terrain\d+|scenery|siming-detail|images)-|\/materials\//.test(path),
    );
  await page.waitForTimeout(350);
  assert.deepEqual(background(), []);
  await page.evaluate(() => window.changeNetwork(false, "3g"));
  await page.waitForTimeout(350);
  assert.deepEqual(background(), []);
  await expect(world).toHaveAttribute("data-buildings", "gate");
  // Neither a reload nor a user action is needed on a better connection.
  await page.evaluate(() => window.changeNetwork(false, "4g"));
  await fullCampus(page, requests, 1);
  await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 15000 });
  assert.ok(background().some((file) => file.includes("/materials/")));
  assert.equal(background().filter((file) => file.includes("/ground-")).length, 1);
}

async function stationaryDataSaver(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true, effectiveType: "4g" },
    });
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#pause").tap();
  await page.locator("#menu").waitFor();
  await page.waitForTimeout(650);
  assert.ok(
    !requests.some((path) =>
      /\/(scenery|terrain[0-9]+|siming-detail|slope-map|viewpoints|scene-guide|bird-view|aerial-forest)-/.test(
        path,
      ),
    ),
  );
  assert.ok(!requests.some((path) => districtShaders.test(path)));
  // A real request for another location must still work on a metered link.
  await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
  await fullCampus(page, requests, 1);
  await page.locator("#menu").waitFor({ state: "hidden" });
}

async function aerialMap(page, requests) {
  const aerial = /\/bird-view-[\w-]+\.js$/;
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.some((file) => aerial.test(file) || /\/aerial-forest-/.test(file)));
  await page.locator("#pause").tap();
  await page.locator("#birdOpen").focus();
  await expect.poll(() => requests.filter((file) => aerial.test(file)).length).toBe(1);
  await expect
    .poll(() => requests.filter((file) => /\/bird-view-[\w-]+\.css$/.test(file)).length)
    .toBe(1);
  assert.equal(await page.locator("#bird").count(), 0);
  await page.locator("#birdOpen").tap();
  await page.locator("#bird").waitFor();
  await page.locator("#world[data-grove]").waitFor();
  assert.equal(requests.filter((file) => aerial.test(file)).length, 1);
  assert.equal(requests.filter((file) => /\/bird-view-[\w-]+\.css$/.test(file)).length, 1);
  assert.ok(!requests.some((file) => /\/(watersports|luxun|chen-jiageng)-/.test(file)));
}

async function travelGear(page, requests) {
  const vehicle = /\/moto-[\w-]+\.js$/;
  const flight = /\/flight-kit-[\w-]+\.js$/;
  const surf = /\/surf-[\w-]+\.js$/;
  const ready = Promise.withResolvers();
  await page.route(vehicle, async (route) => {
    await ready.promise;
    await route.continue();
  });
  const world = page.locator("#world");
  try {
    await page.goto(origin.href);
    await playable(page);
    await page.locator('#world[data-buildings="ready"]').waitFor();
    assert.ok(!requests.some((path) => vehicle.test(path) || flight.test(path) || surf.test(path)));
    await Promise.all([page.waitForRequest(vehicle), page.keyboard.press("b")]);
    await expect(world).toHaveAttribute("data-travel", "bike");
    await expect(world).toHaveAttribute("data-motorcycle", "chassis");
    await expect(world).toHaveAttribute("data-pose", "Bike");
    // A slow equipment fetch must not trap a player who dismounts.
    await page.keyboard.press("b");
    await expect(world).toHaveAttribute("data-travel", "walk");
  } finally {
    ready.resolve();
  }
  await expect(world).toHaveAttribute("data-pose", "Idle");
  await page.keyboard.press("b");
  await expect(world).toHaveAttribute("data-pose", "Bike");
  await expect(world).toHaveAttribute("data-motorcycle", "ready");
  assert.equal(requests.filter((path) => vehicle.test(path)).length, 1);
  assert.ok(!requests.some((path) => flight.test(path) || surf.test(path)));
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  const resume = Promise.withResolvers();
  await page.unroute(vehicle);
  await page.route(vehicle, async (route) => {
    await resume.promise;
    await route.continue();
  });
  try {
    await Promise.all([page.waitForRequest(vehicle), page.reload({ waitUntil: "commit" })]);
    await playable(page);
    assert.equal(await world.getAttribute("data-pose"), "Bike");
    await expect(world).toHaveAttribute("data-motorcycle", "chassis");
  } finally {
    resume.resolve();
  }
  await expect(world).toHaveAttribute("data-motorcycle", "ready");
  assert.equal(requests.filter((path) => vehicle.test(path)).length, 2);
  await page.keyboard.press("f");
  await expect.poll(() => requests.filter((path) => flight.test(path)).length).toBe(1);
  assert.ok(!requests.some((path) => surf.test(path)));
  assert.ok(!requests.includes("/api/save"));
}

async function shorePreparation(page, requests) {
  const surf = /\/surf-[\w-]+\.js$/;
  await page.goto(origin.href);
  await playable(page);
  await page.locator('#world[data-buildings="ready"]').waitFor();
  assert.ok(!requests.some((path) => surf.test(path)));
  await page.locator("#pause").tap();
  await page.getByRole("button", { name: "传送到芙蓉湖", exact: true }).tap();
  await page.locator("#menu").waitFor({ state: "hidden" });
  await expect.poll(() => requests.filter((path) => surf.test(path)).length).toBe(1);
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await page.keyboard.down("w");
  try {
    await page.locator('#world[data-pose="Surf"]').waitFor({ timeout: 8000 });
  } finally {
    await page.keyboard.up("w");
  }
  assert.equal(requests.filter((path) => surf.test(path)).length, 1);
  assert.ok(!requests.some((path) => /\/(moto|flight-kit)-/.test(path)));
}

async function directAerial(page, requests) {
  const response = Promise.withResolvers();
  const file = /\/bird-view-[\w-]+\.js$/;
  await page.route(file, async (route) => {
    await response.promise;
    await route.continue();
  });
  try {
    await page.goto(new URL("/?place=思明鸟瞰&site=s389684", origin).href, { waitUntil: "commit" });
    await page.locator('#world[data-buildings="ready"]').waitFor();
    await expect.poll(() => requests.some((path) => file.test(path))).toBe(true);
    assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
  } finally {
    response.resolve();
  }
  await playable(page);
  await expect(page.locator("#birdName")).toContainText("陈嘉庚");
  await page.locator('#world[data-monuments="ready"]').waitFor();
  // The camera stands above Lu Xun. Its ground focus is Chen Jiageng.
  assert.ok(!requests.some((path) => path.includes("/luxun-")));
  modelCount(requests, "chen-jiageng", 1);
  await page.locator("#birdExit").tap();
  await page.locator("#pause").tap();
  await page.getByRole("button", { name: "传送到建南大会堂", exact: true }).tap();
  await page.locator('#world[data-luxun="ready"]').waitFor();
  await page.locator("#pause").tap();
  await page.getByRole("button", { name: "传送到群贤楼群", exact: true }).tap();
  await expect(page.locator("#location")).toContainText("群贤楼群");
  modelCount(requests, "chen-jiageng", 1);
  modelCount(requests, "luxun", 1);
}

async function pairedDock(page, requests) {
  // The five comparison views share the dock while retaining their own angles.
  const gate = Promise.withResolvers();
  await page.route(detailFile, async (route) => {
    await gate.promise;
    await route.continue();
  });
  try {
    await Promise.all([
      page.waitForRequest(/\/watersports-[a-f0-9]{16}\.bin$/),
      page.goto(new URL("/?place=思源谷 · 水上训练基地&angle=4", origin).href, {
        waitUntil: "commit",
      }),
    ]);
  } finally {
    gate.resolve();
  }
  await playable(page);
  assert.equal(await page.locator("#world").getAttribute("data-watersports"), "ready");
  modelCount(requests, "watersports", 1);
  assert.match(await page.locator("#caption").textContent(), /4 \/ 5\s+思源谷 · 水上训练基地/);
}

async function retiredDock(page, requests) {
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  const saved = () => page.evaluate(() => localStorage.getItem("world-xmu:save:v1"));
  const first = await saved();
  assert.equal(JSON.parse(first).state.driving, true);
  const part = modelParts("watersports")[0];
  await page.route("**" + part, (route) => route.fulfill({ status: 404, body: "" }), { times: 1 });
  await page.goto(new URL("/?place=水上运动中心&angle=3", origin).href, { waitUntil: "commit" });
  const refresh = page.locator("#status").getByRole("button", { name: "刷新", exact: true });
  await refresh.waitFor();
  assert.equal(await page.evaluate(() => performance.getEntriesByName("xmu-playable").length), 0);
  assert.equal(requests.filter((file) => file === part).length, 1);
  assert.equal(await saved(), first);
  await Promise.all([page.waitForEvent("load"), refresh.tap()]);
  await playable(page);
  assert.equal(await page.locator("#world").getAttribute("data-watersports"), "ready");
  assert.equal(requests.filter((file) => file === part).length, 2);
  assert.ok(!requests.includes("/api/save"));
}

async function parkedDataSaver(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", { value: { effectiveType: "3g" } });
  });
  await page.goto(origin.href);
  await playable(page);
  await page.locator("#enter").tap();
  await page.locator("#gas").waitFor();
  await page.locator("#pause").tap();
  await page.locator("#save").tap();
  await page.reload();
  await playable(page);
  await page.locator('#world[data-travel="car"]').waitFor();
  await page.waitForTimeout(550);
  assert.ok(!requests.some((file) => detailFile.test(file)));
  await page.keyboard.down("w");
  try {
    await page.locator('#world[data-buildings="ready"]').waitFor();
    modelCount(requests, "siming-detail", 1);
  } finally {
    await page.keyboard.up("w");
  }
}

async function workerAfterStartup(page, requests) {
  // A decoder can fail even after accepting the buffer. No response can
  // come from the HTTP cache here because routing is active.
  let crash = 0;
  await page.context().route(/\/model-worker-[\w-]+\.js$/, async (route) => {
    if (!requests.some((file) => file.includes("/campus-site-"))) return route.continue();
    crash++;
    return route.fulfill({
      contentType: "text/javascript",
      body: 'onmessage = () => postMessage(new ArrayBuffer(0)); postMessage("ready")',
    });
  });
  await page.goto(new URL("/campus?mode=sandbox", origin).href);
  await page.locator('#viewer[data-stage="ready"]').waitFor();
  assert.equal(await page.locator("#viewer").getAttribute("data-tree-instances"), "5202");
  assert.equal(crash, 1);
  modelCount(requests, "campus-site", 1);
}

try {
  for (const check of [
    ...albumChecks(origin, playable, modelCount),
    ...transitChecks(origin, playable, modelCount),
    ...walkingChecks(origin, playable, modelCount),
    earlyDesktopMenu,
    desktopAtlasOrder,
    desktopDataSaver,
    ...arrivalChecks(origin, playable, modelCount, suitRequests),
    ...campusPauseTests(origin),
    ...priorityChecks(origin, playable, modelCount),
    travelGear,
    shorePreparation,
    directAerial,
    ...landmarkChecks(origin, playable, modelCount),
    ...monumentChecks(origin, playable, modelCount),
    pairedDock,
    retiredDock,
    parkedDataSaver,
    reconnectAtGate,
    stationaryDataSaver,
    slowShaderImport,
    aerialMap,
    workerAfterStartup,
    travelPreparation,
    warmDock,
    conserveData,
    referenceImages,
    unavailableEntry,
    savedWardrobe,
    retiredSuit,
    driveAndRestore,
    changedRelease,
    staleScenery,
    staleSavedDistrict,
    directGolfPhoto,
    directHaiyunPhoto,
    sportsDirectory,
    guidedView,
    distantLettering,
    trainingDock,
    offlineOverview,
    suspendedFrames,
    pauseTerrain,
    staleTerrain,
    staleTerrainDecoder,
    sandbox,
  ]) {
    await isolated(check, [desktopDataSaver, desktopAtlasOrder, earlyDesktopMenu].includes(check));
    console.log("Verified", check.name);
  }
} finally {
  await browser.close();
}
