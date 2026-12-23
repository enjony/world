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
  const page = await open("/campus?mode=sandbox&prefetch=0");
  await page.waitForTimeout(600);
  assert.equal(await page.locator("#site option").count(), 137);
  const cold = await resources(page);
  const first = await mark(page);
  assert(first > 0 && cold.filter((r) => r.path.includes("/campus-")).length >= 2);
  assert.equal(
    cold.filter((r) => detail(r) || /\/(play|capture)-/.test(r.path)).length,
    0,
    "No optional downloads",
  );
  assert.equal(await save(page), null);
  await shot(page, "overview");
  await page.click("#contours");
  assert(await page.locator("#reliefKey").isVisible());
  await page.click("#contours");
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
  await shot(page, "library");
  await page.click("#visit");
  await page.waitForSelector('body.playing[data-mode="fly"]');
  assert((await resources(page)).some((r) => r.path.includes("/play-")));
  await page.keyboard.press("Escape");
  await page.waitForSelector("#start");
  await page.click("#start");
  await page.waitForSelector('body.playing[data-mode="walk"]');
  await page.keyboard.down("w");
  await page.waitForTimeout(850);
  await page.keyboard.up("w");
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k))?.z < 350, key);
  const moved = await save(page);
  assert.equal(moved.mode, "walk");
  await shot(page, "walk");
  await page.keyboard.press("e");
  await page.waitForSelector('body[data-mode="car"]');
  await page.keyboard.press("f");
  await page.waitForSelector('body[data-mode="fly"]');
  await page.keyboard.down("d");
  await page.waitForTimeout(500);
  await page.keyboard.up("d");
  const airborne = await save(page);
  assert(airborne.yaw > 0 && airborne.mode === "fly");
  await page.click("#map");
  await page.goto(new URL("/sky-view?prefetch=0", origin).href);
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
  await shot(page, "resumed");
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
  await writeFile(join(output, "requests.json"), JSON.stringify({ cold, close, repeat }, null, 2));
  console.log("Desktop", results.desktop);
  await page.context().close();

  const phone = await open("/?prefetch=0", true);
  await shot(phone, "portrait");
  await phone.tap("#start");
  await phone.waitForSelector('body.playing[data-detail="ready"]');
  const forward = await phone.locator('[data-key="KeyW"]').boundingBox();
  const cdp = await phone.context().newCDPSession(phone);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: forward.x + forward.width / 2, y: forward.y + forward.height / 2 }],
  });
  await phone.waitForTimeout(850);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await phone.waitForFunction((k) => JSON.parse(localStorage.getItem(k))?.z < 350, key);
  await shot(phone, "portrait-walk");
  const mobile = await resources(phone);
  assert(!mobile.some((r) => r.path.includes("_nor_gl")), "Mobile should skip normal maps");
  await phone.setViewportSize({ width: 844, height: 390 });
  await phone.tap("#fly");
  await phone.waitForSelector('body[data-mode="fly"]');
  await shot(phone, "landscape-fly");
  await phone.tap("#map");
  await phone.selectOption("#site", { label: "爱秋体育馆（综合体育馆）" });
  await shot(phone, "landscape");
  await phone.tap("#visit");
  await phone.waitForSelector('body.playing[data-mode="fly"]');
  results.mobile = {
    ground: await phone.innerText("#altimeter"),
    textures: mobile.filter(detail).length,
  };
  await phone.context().close();
  const warm = await open("/", false, { downlink: 10, saveData: false, effectiveType: "4g" });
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
