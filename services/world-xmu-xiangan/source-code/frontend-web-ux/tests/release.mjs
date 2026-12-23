// Use a fresh browser context for each journey. Public checks never write to the API.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const output = process.env.XIANGAN_TEST_OUTPUT || (await mkdtemp(join(tmpdir(), "xiangan-play-")));
await mkdir(output, { recursive: true });
const key = "xmu-xiangan:route:v1";
const failures = [];
const results = {};
let server;
let browser;
let origin = process.env.XIANGAN_BASE_URL;
async function local() {
  const child = spawn("bun", ["--no-env-file", "source-code/backend-service/index.ts"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: "0",
      NODE_ENV: "test",
      WORLD_XMU_DATA_DIRECTORY: join(output, "isolated"),
      WORLD_XMU_XIANGAN_DATA_DIRECTORY: join(output, "xiangan"),
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  server = child;
  const [message] = await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("Preview exited before startup");
    }),
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("Preview did not start")), 15000).unref(),
    ),
  ]);
  return new URL(message.toString().trim().split(" ").at(-1)).origin;
}
const resources = (page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/assets/"))
      .map((r) => ({
        path: new URL(r.name).pathname,
        started: r.startTime,
        ended: r.responseEnd,
        transfer: r.transferSize,
        encoded: r.encodedBodySize,
      })),
  );
const detail = (r) => r.path.endsWith(".webp") && !r.path.includes("-preview-");
const save = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const ready = (page) => page.locator('body[data-ready="true"]').waitFor({ timeout: 90000 });
const mark = (page) =>
  page.evaluate(() => performance.getEntriesByName("campus-ready")[0]?.startTime);
const total = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
async function shot(page, name) {
  await page.screenshot({ path: join(output, name + ".png") });
}
async function open(path, mobile = false, network) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1024, height: 600 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("requestfailed", (r) => failures.push([r.url(), r.failure()?.errorText]));
  page.on("response", (r) => {
    if (r.status() >= 400) failures.push([r.url(), r.status()]);
  });
  page.on("console", (m) => {
    if (m.type() === "error" || /GL_INVALID|CONTEXT_LOST/i.test(m.text()))
      failures.push(m.text().slice(0, 300));
  });
  // Chrome estimates downlink from the current profile. Exercise both
  // branches with a fixed Network Information API fixture, independent of Wi-Fi.
  if (network)
    await page.addInitScript(
      (settings) =>
        Object.defineProperty(navigator, "connection", {
          value: Object.assign(new EventTarget(), settings),
        }),
      network,
    );
  // Capture the first *visible* camera rather than a later settled frame.
  if (path === "/")
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const d = document.body?.dataset;
        if (d?.ready && d.scene === "game" && !d.busy) {
          window.firstWalk = [d.camera, d.actor];
          observer.disconnect();
        }
      });
      observer.observe(document, {
        attributes: true,
        subtree: true,
        attributeFilter: ["data-ready", "data-busy"],
      });
    });
  await page.goto(new URL(path, origin).href);
  await ready(page);
  return page;
}
try {
  origin ||= await local();
  console.log("Playtest", origin, output);
  const flags = ["--enable-unsafe-swiftshader"];
  if (process.env.XIANGAN_RESOLVE) {
    assert.equal(origin, "https://world-xmu-xiangan.leikunx.com");
    assert.match(process.env.XIANGAN_RESOLVE, /^\d+\.\d+\.\d+\.\d+$/);
    flags.push(
      "--host-resolver-rules=MAP world-xmu-xiangan.leikunx.com " + process.env.XIANGAN_RESOLVE,
    );
  }
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: flags,
  });
  results.browser = browser.version();
  const page = await open("/sky_view?mode=sandsandbox&prefetch=0");
  await page.waitForSelector('body[data-scene="sandbox"]');
  await page.waitForTimeout(600);
  assert.equal(await page.locator("#site option").count(), 137);
  const cold = await resources(page);
  const first = await mark(page);
  const mesh = cold.filter((r) => r.path.includes("/campus-"));
  assert(first > 0 && mesh.length >= 2);
  assert.equal(
    new Set(mesh.map((r) => r.path)).size,
    mesh.length,
    "Each campus part transfers once",
  );
  const controls = cold.find((r) => r.path.includes("/atlas-"));
  assert(controls && controls.started < first, "Map controls ready for the first frame");
  assert.equal(
    cold.filter(
      (r) =>
        detail(r) ||
        /\/(game|egret|lanyu|capture|bicycle|cart|foyer|promenade|photos|directions|sound|visitors|joinery)-/.test(
          r.path,
        ),
    ).length,
    0,
    "No optional downloads",
  );
  assert.equal(await save(page), null);
  await shot(page, "overview");
  await page.click("#layers");
  await page.click("#contours");
  assert(await page.locator("#reliefKey").isVisible());
  await page.click("#contours");
  await page.click("#layers");
  await page.click("#tour");
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("路线预览"),
  );
  await page.click("#tour");
  assert.match(await page.locator("#status").innerText(), /已暂停/);
  await page.click("#exitTour");
  await page.selectOption("#site", { label: "德旺图书馆" });
  await page.waitForSelector('body[data-detail="ready"]');
  assert.match(await page.locator("#status").innerText(), /德旺图书馆/);
  const close = await resources(page);
  assert(close.filter(detail).length >= 8);
  assert(close.some((r) => r.path.includes("/joinery-")));
  await shot(page, "library");
  await page.click("#angle");
  await page.click("#whitebox");
  await page.waitForSelector('body[data-scene="whitebox"]');
  assert.equal(new URL(page.url()).pathname, "/sky_view");
  assert.match(await page.innerText("#cardKind"), /机位 2/);
  assert.match(await page.innerText("#cardName"), /德旺图书馆/);
  await shot(page, "white-library");
  await page.click("#sandbox");
  await page.waitForSelector('body[data-scene="sandbox"]');
  assert.equal(new URL(page.url()).searchParams.get("mode"), "sandsandbox");
  await page.click("#visit");
  await page.waitForSelector('body.playing[data-mode="fly"]');
  assert((await resources(page)).some((r) => r.path.includes("/game-")));
  await page.waitForSelector('body[data-camera="third"]');
  await page.keyboard.press("Escape");
  await page.waitForSelector("#start");
  await page.click("#start");
  await page.waitForSelector('body.playing[data-mode="walk"]');
  await page.waitForSelector('body[data-camera="third"][data-actor="egret"]');
  await shot(page, "third");
  await page.keyboard.down("w");
  await page.waitForSelector('body[data-animation="Run"]');
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="first"][data-actor="none"]');
  await page.waitForTimeout(850);
  await page.keyboard.up("w");
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k))?.z < 350, key);
  const moved = await save(page);
  assert.equal(moved.mode, "walk");
  await shot(page, "walk");
  await page.reload();
  await ready(page);
  await page.waitForSelector('body[data-camera="first"][data-mode="walk"]');
  assert.deepEqual(await save(page), moved);
  assert(
    !(await resources(page)).some((r) =>
      /\/(atlas|player|egret|lanyu|cart|bicycle|photos|directions|foyer)-/.test(r.path),
    ),
  );
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="third"][data-actor="egret"]');
  await page.keyboard.press("b");
  await page.waitForSelector('body[data-mode="bike"][data-animation="Bike"]');
  await page.keyboard.down("w");
  await page.waitForFunction(() =>
    / [1-9]\d* km\/h/.test(document.querySelector("#altimeter").textContent),
  );
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="first"][data-mode="bike"]');
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="third"][data-mode="bike"]');
  await page.keyboard.up("w");
  await shot(page, "bike");
  await page.keyboard.press("e");
  await page.waitForSelector('body[data-mode="car"]');
  await page.waitForSelector('body[data-actor="cart"]');
  await page.keyboard.down("w");
  await page.waitForFunction(() =>
    / [1-9]\d* km\/h/.test(document.querySelector("#altimeter").textContent),
  );
  await page.keyboard.down("Space");
  await page.waitForFunction(() =>
    / 0 km\/h/.test(document.querySelector("#altimeter").textContent),
  );
  await page.keyboard.up("w");
  await page.keyboard.up("Space");
  await shot(page, "drive");
  const parked = await save(page);
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="first"][data-mode="car"]');
  await shot(page, "driver");
  assert.deepEqual(await save(page), parked);
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="third"][data-mode="car"]');
  await page.keyboard.press("e");
  await page.waitForSelector('body[data-mode="walk"]');
  await page.keyboard.press("f");
  await page.waitForSelector('body[data-mode="fly"]');
  await page.keyboard.down("d");
  await page.waitForTimeout(500);
  await page.keyboard.up("d");
  await page.keyboard.press("v");
  await page.waitForSelector('body[data-camera="first"][data-mode="fly"]');
  await page.keyboard.down("Space");
  await page.waitForTimeout(420);
  await page.keyboard.up("Space");
  const lifted = await save(page);
  assert(lifted.height > 84);
  await page.keyboard.down("q");
  await page.waitForTimeout(280);
  await page.keyboard.up("q");
  const airborne = await save(page);
  assert(airborne.height < lifted.height);
  assert(airborne.yaw > 0 && airborne.mode === "fly");
  await page.click("#map");
  await page.waitForSelector('body[data-scene="sandbox"]');
  await page.goto(new URL("/sky_view", origin).href);
  await ready(page);
  await page.waitForSelector('body[data-scene="whitebox"]');
  const white = await resources(page);
  assert(
    !white.some((r) =>
      /\/(Sky|game|capture|materials|grove|joinery|egret|lanyu|player|promenade|bicycle|cart|foyer|photos|sound|directions|visitors)-|\.webp$/.test(
        r.path,
      ),
    ),
  );
  await shot(page, "white");
  await page.goto(new URL("/sky_view?mode=sandsandbox&prefetch=0", origin).href);
  await ready(page);
  const repeat = await resources(page);
  assert.deepEqual(await save(page), airborne);
  assert(
    repeat.filter((r) => r.transfer === 0).length >= cold.length - 1,
    "Expected immutable assets to be cached",
  );
  assert.equal(repeat.filter(detail).length, 0);
  await page.click("#resume");
  await page.waitForSelector('body.playing[data-mode="fly"][data-detail="ready"]');
  await page.waitForSelector('body[data-camera="first"][data-mode="fly"]');
  await shot(page, "resumed");
  await page.keyboard.press("f");
  await page.waitForSelector('body[data-mode="walk"]');
  await page.click("#map");
  await page.click("#start");
  await page.waitForSelector('body.playing[data-mode="walk"]');
  await page.click("#map");
  results.desktop = {
    first,
    encoded: total(cold, "encoded"),
    coldTransfer: total(cold, "transfer"),
    repeatTransfer: total(repeat, "transfer"),
    coldRequests: cold.length,
    cacheHits: repeat.filter((r) => !r.transfer).length,
    moved,
    airborne,
  };
  await writeFile(
    join(output, "requests.json"),
    JSON.stringify({ cold, close, white, repeat }, null, 2),
  );
  console.log("Desktop", results.desktop);
  await page.context().close();

  const phone = await open("/", true);
  await phone.waitForSelector('body[data-scene="game"][data-camera="third"]');
  assert.deepEqual(await phone.evaluate(() => window.firstWalk), ["third", "egret"]);
  assert.equal(await save(phone), null);
  await shot(phone, "portrait");
  await phone.tap("#view");
  await phone.waitForSelector('body[data-camera="first"]');
  await phone.waitForSelector('body.playing[data-detail="ready"]');
  const forward = await phone.locator('[data-key="KeyW"]').boundingBox();
  const cdp = await phone.context().newCDPSession(phone);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: forward.x + forward.width / 2, y: forward.y + forward.height / 2 }],
  });
  await phone.waitForTimeout(250);
  const moving = { x: forward.x + forward.width / 2, y: forward.y + forward.height / 2, id: 0 };
  const jump = await phone.locator("#jump").boundingBox();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [moving, { x: 210, y: 340, id: 1 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [moving, { x: 284, y: 321, id: 1 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [moving, { x: 284, y: 321, id: 1 }, { x: jump.x + 12, y: jump.y + 12, id: 2 }],
  });
  await phone.waitForTimeout(210);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [{ x: jump.x + 12, y: jump.y + 12, id: 2 }],
  });
  await phone.waitForTimeout(400);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await phone.waitForFunction((k) => JSON.parse(localStorage.getItem(k))?.z < 350, key);
  assert((await save(phone)).yaw > 0.25);
  await shot(phone, "portrait-walk");
  await phone.tap("#view");
  await phone.waitForSelector('body[data-camera="third"]');
  const mobile = await resources(phone);
  assert(!mobile.some((r) => r.path.includes("_nor_gl")), "Mobile should skip normal maps");
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.tap("#fly");
  await phone.waitForSelector('body[data-mode="fly"]');
  await shot(phone, "landscape-fly");
  await phone.tap("#map");
  // Short landscape phones must keep the two modes and every header action reachable.
  await phone.waitForSelector("body[data-scene=sandbox] #back");
  await phone.setViewportSize({ width: 568, height: 320 });
  const inaccessible = await phone.locator("header button").evaluateAll((nodes) =>
    nodes
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        return (
          rect.top < 0 ||
          rect.right > innerWidth ||
          !node.contains(
            document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2),
          )
        );
      })
      .map((node) => node.id),
  );
  assert.deepEqual(inaccessible, []);
  await shot(phone, "compact-header");
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.selectOption("#site", { label: "爱秋体育馆（综合体育馆）" });
  await shot(phone, "landscape");
  await phone.tap("#visit");
  await phone.waitForSelector('body.playing[data-mode="fly"]');
  results.mobile = {
    ground: await phone.innerText("#altimeter"),
    textures: mobile.filter(detail).length,
  };
  await phone.context().close();
  const warm = await open("/campus?mode=sandbox", false, {
    downlink: 10,
    saveData: false,
    effectiveType: "4g",
  });
  await warm.waitForFunction(
    () =>
      performance
        .getEntriesByType("resource")
        .filter((r) => r.name.endsWith(".webp") && !r.name.includes("-preview-")).length >= 2,
  );
  const idle = (await resources(warm)).filter(detail);
  assert.equal(idle.length, 2);
  assert(
    idle[0].started >= (await mark(warm)) && idle[1].started >= idle[0].ended,
    "Warm only after the first frame, one at a time",
  );
  await warm.click("#start");
  await warm.waitForSelector('body.playing[data-detail="ready"]');
  const loaded = await resources(warm);
  for (const r of idle) assert.equal(loaded.filter((other) => other.path === r.path).length, 1);
  results.prefetch = idle;
  await warm.context().close();
  for (const network of [
    { saveData: true, effectiveType: "4g", downlink: 10 },
    { saveData: false, effectiveType: "3g", downlink: 0.5 },
  ]) {
    const saver = await open("/campus", false, network);
    await saver.waitForTimeout(750);
    assert.equal((await resources(saver)).filter(detail).length, 0);
    await saver.context().close();
  }
  for (const [path, scene] of [
    ["/sky-view", "whitebox"],
    ["/sky-view?mode=whitebox", "whitebox"],
    ["/sky-view?mode=sandbox", "sandbox"],
    ["/sky_view?mode=sandsandbox", "sandbox"],
  ]) {
    const check = await open(path, true);
    assert.equal(await check.getAttribute("body", "data-scene"), scene);
    assert.equal(await save(check), null);
    await check.context().close();
  }
  // A bad local save must never strand the player. The next real movement
  // rewrites only the position in this disposable browser profile.
  const recovery = await open("/sky_view");
  await recovery.evaluate((k) => {
    localStorage.setItem(k, "{");
    localStorage.setItem("xiangan:progress-v1", '{"stamps":["bad"]}');
    localStorage.setItem("xiangan:view", '"unsupported"');
  }, key);
  await recovery.goto(new URL("/", origin).href);
  await ready(recovery);
  await recovery.waitForSelector('body[data-camera="third"][data-mode="walk"]');
  assert.equal(await recovery.innerText("#count"), "0 / 15");
  await recovery.keyboard.down("w");
  await recovery.waitForTimeout(500);
  await recovery.keyboard.up("w");
  const repaired = await save(recovery);
  // Do not interrupt the cold, repaired visit's four detail workers when
  // preparing the independent distant-save case on a slower public link.
  await recovery.waitForSelector('body[data-detail="ready"]');
  assert(repaired.x === -50 && repaired.z < 350 && repaired.z > 338);
  // A distant first-person save does not need the south-gate props or a suit.
  await recovery.evaluate((k) => {
    localStorage.setItem(k, JSON.stringify({ x: 50, z: -95, yaw: 0, mode: "walk" }));
    localStorage.setItem("xiangan:view", '"first"');
  }, key);
  await recovery.reload();
  await ready(recovery);
  await recovery.waitForSelector('body[data-camera="first"][data-detail="ready"]');
  const distant = await resources(recovery);
  assert(
    !distant.some((r) =>
      /\/(bench|egret|lanyu|player|atlas|promenade|foyer|photos|bicycle|cart|sound)-/.test(r.path),
    ),
  );
  assert.deepEqual(await save(recovery), { x: 50, z: -95, yaw: 0, mode: "walk" });
  await shot(recovery, "bridge");
  results.recovery = { repaired, distant: await save(recovery) };
  await recovery.goto(new URL("/?place=east&view=first", origin).href);
  await ready(recovery);
  await recovery.waitForSelector('body[data-detail="ready"]');
  assert(
    !(await resources(recovery)).some((r) =>
      /\/(joinery|foyer|bench|promenade|egret|lanyu)-/.test(r.path),
    ),
  );
  await recovery.context().close();
  assert.deepEqual(failures, []);
  console.log("PASS", JSON.stringify(results));
} finally {
  if (browser) await browser.close();
  if (server && server.exitCode === null) server.kill();
  await writeFile(
    join(output, "playtest.json"),
    JSON.stringify({ origin, results, failures }, null, 2),
  );
  if (failures.length) console.log("Browser errors", failures);
}
