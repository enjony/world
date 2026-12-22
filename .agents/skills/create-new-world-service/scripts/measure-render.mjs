// Measure an existing local preview in its own Chrome process. No game code changes.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import assert from "node:assert/strict";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    canvas: { type: "string" },
    ready: { type: "string" },
    key: { type: "string", default: "w" },
    "expect-idle": { type: "boolean" },
  },
});
const [service, address] = positionals;
const zhangzhou = service === "world-xmu-zhangzhou";
const url = new URL(address ?? "about:blank");
const sky = url.pathname === "/sky-view";
const simingSky = service === "world-xmu" && sky;
const canvas = values.canvas ?? (zhangzhou ? "#scene" : simingSky ? "#viewer" : "");
const ready =
  values.ready ??
  (zhangzhou ? 'body[data-ready="true"]' : simingSky ? '#viewer[data-stage="ready"]' : "");
if (positionals.length !== 2 || !/^world-[a-z0-9-]+$/.test(service) || !canvas || !ready)
  throw Error(
    "From repo root: node measure-render.mjs world-<name> http://127.0.0.1:<port>/ --canvas '#scene' --ready 'body[data-ready=true]' [--key w] [--expect-idle]",
  );
const expectedModel = url.searchParams.get("mode") === "sandbox" ? "sandbox" : "whitebox";
if (
  url.protocol !== "http:" ||
  !["127.0.0.1", "[::1]"].includes(url.hostname) ||
  url.username ||
  url.password
)
  throw Error("Use a local HTTP preview on 127.0.0.1 or [::1].");
if (zhangzhou || simingSky) {
  url.searchParams.set("inspect", "1");
  url.searchParams.set("prefetch", "0");
}

// Count submissions on the selected main-thread WebGL2 canvas. Group passes by
// rAF timestamp so reflections, shadows and the final render share one frame.
function install(selector) {
  const metrics = { calls: 0, raf: 0, frames: [], outsideRAF: 0, visibilityChanges: 0 };
  let stamp;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      metrics.raf++;
      stamp = time;
      try {
        callback(time);
      } finally {
        stamp = undefined;
      }
    });
  for (const name of [
    "drawArrays",
    "drawElements",
    "drawArraysInstanced",
    "drawElementsInstanced",
  ]) {
    const prototype = WebGL2RenderingContext.prototype;
    const draw = prototype[name];
    prototype[name] = function (...args) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.matches(selector)) {
        metrics.calls++;
        if (stamp === undefined) metrics.outsideRAF++;
        else if (metrics.frames.at(-1) !== stamp) metrics.frames.push(stamp);
      }
      return draw.apply(this, args);
    };
  }
  document.addEventListener("visibilitychange", () => metrics.visibilityChanges++);
  window.__worldRenderSample = () => {
    const element = document.querySelector(selector);
    return {
      ...metrics,
      time: performance.now(),
      visible: document.visibilityState,
      size: [element.width, element.height],
      pose: element.dataset.pose,
    };
  };
}

const manifest = resolve("services", service, "package.json");
if (!existsSync(manifest))
  throw Error("Run from the repository root and select an existing service.");
const require = createRequire(manifest);
const { chromium } = require("@playwright/test");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const viewport = { width: 1512, height: 982 };
const deviceScaleFactor = 2;
const samples = [];
const errors = [];
try {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) => {
    const r = route.request();
    if (new URL(r.url()).origin === url.origin && ["GET", "HEAD"].includes(r.method()))
      return route.continue();
    return route.abort();
  });
  await context.routeWebSocket("**/*", (socket) => {
    const target = new URL(socket.url());
    if (target.protocol === "ws:" && target.host === url.host) socket.connectToServer();
    else socket.close();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await browser.newBrowserCDPSession();
  const cpu = async () => {
    const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
    return new Map(processInfo.map((p) => [p.id, p.cpuTime]));
  };
  const read = () => page.evaluate(() => window.__worldRenderSample());
  const round = (n) => Math.round(n * 10) / 10;
  async function measure(state, duration) {
    const start = await read();
    const before = await cpu();
    const clock = performance.now();
    if (typeof duration === "function") await duration();
    else await page.waitForTimeout(duration);
    const after = await cpu();
    const wallSeconds = (performance.now() - clock) / 1000;
    const end = await read();
    assert(
      start.visible === "visible" &&
        end.visible === "visible" &&
        start.visibilityChanges === end.visibilityChanges,
      "The page became hidden during a foreground measurement.",
    );
    // A process start or exit invalidates the total for this interval.
    const deltas = [...after].map(([id, time]) => time - before.get(id));
    const stable = before.size === after.size && deltas.every((d) => Number.isFinite(d) && d >= 0);
    const frames = end.frames.slice(start.frames.length);
    const intervals = frames
      .slice(1)
      .map((time, i) => time - frames[i])
      .sort((a, b) => a - b);
    const seconds = (end.time - start.time) / 1000;
    samples.push({
      state,
      seconds: round(seconds),
      buffer: end.size,
      calls: end.calls - start.calls,
      outsideRAF: end.outsideRAF - start.outsideRAF,
      rafCallbacks: end.raf - start.raf,
      frames: frames.length,
      fps: round(frames.length / seconds),
      p95Ms: intervals.length ? round(intervals[Math.ceil(intervals.length * 0.95) - 1]) : null,
      cpuPctOfCore: stable ? round((100 * deltas.reduce((a, b) => a + b, 0)) / wallSeconds) : null,
    });
    return end;
  }
  await page.addInitScript(install, canvas);
  const response = await page.goto(url.href, { waitUntil: "domcontentloaded" });
  assert(response?.ok() && new URL(page.url()).origin === url.origin, "Local preview failed.");
  await page.locator(ready).first().waitFor({ state: "visible", timeout: 45000 });
  await page.locator(canvas).waitFor({ state: "visible" });
  await page.waitForTimeout(4500);
  const idle = await measure("idle", 4500);
  assert(idle.calls > 0, "No WebGL2 draws detected. Check the canvas and rendering backend.");
  if (sky) {
    const scene = page.locator(canvas);
    const model = await scene.getAttribute("data-model");
    assert.equal(model === "white" ? "whitebox" : model, expectedModel, "Wrong rendered model");
    const heading = () =>
      page
        .locator("#north")
        .evaluate(
          (el) =>
            getComputedStyle(el).getPropertyValue("--north").trim() ||
            el.querySelector("svg")?.style.transform,
        );
    const initial = await heading();
    assert(initial, "Adapt the compass selector and angle property for this viewer.");
    const point = await scene.evaluate((el) => {
      const r = el.getBoundingClientRect();
      for (const dy of [0, 0.08, -0.08, 0.16]) {
        const x = r.left + 0.45 * r.width,
          y = r.top + (0.5 + dy) * r.height;
        if (document.elementFromPoint(x, y) === el) return { x, y };
      }
      return null;
    });
    assert(point, "Cannot reach the model behind the controls.");
    const drag = async (from, to, steps) => {
      await page.mouse.move(point.x + from, point.y);
      await page.mouse.down();
      await page.mouse.move(point.x + to, point.y, { steps });
      await page.mouse.up();
    };
    await measure("moving", () => drag(0, 230, 120));
    await page.waitForTimeout(900);
    const settled = await measure("stopped", 3200);
    const rotated = await heading();
    assert.notEqual(rotated, initial, "Drag did not turn the camera.");
    assert(samples[1].frames > 1, "Drag did not produce multiple rendered frames.");
    await drag(230, 75, 18);
    await page.waitForTimeout(750);
    assert.notEqual(await heading(), rotated, "Second drag did not change the camera.");
    assert((await read()).calls > settled.calls, "Second drag did not wake the renderer.");
    await measure("afterResume", 2200);
  } else {
    await page.keyboard.down(values.key);
    await page.waitForTimeout(380);
    const moving = await measure("moving", 4200);
    await page.keyboard.up(values.key);
    await page.waitForTimeout(2650);
    await measure("stopped", 3200);
    if (zhangzhou) {
      await page.keyboard.press("m");
      await page.locator("#atlas").waitFor({ state: "visible" });
      await page.waitForTimeout(800);
      await measure("map", 2400);
      await page.keyboard.press("m");
      await page.locator("#game").waitFor({ state: "visible" });
      await page.keyboard.press("h");
      await page.locator("#help").waitFor({ state: "visible" });
      await page.waitForTimeout(500);
      await measure("help", 2000);
      await page.keyboard.press("Escape");
      await page.locator("#help").waitFor({ state: "hidden" });
      await page.waitForTimeout(500);
    }
    const stopped = await read();
    await page.keyboard.down(values.key);
    await page.waitForTimeout(800);
    await page.keyboard.up(values.key);
    const awake = await read();
    assert(
      samples[1].frames > 1 && awake.calls > stopped.calls,
      "Input did not produce animated frames.",
    );
    if (zhangzhou) {
      assert(idle.pose && moving.pose && stopped.pose && awake.pose, "Missing inspection pose.");
      assert(
        idle.pose !== moving.pose && stopped.pose !== awake.pose,
        "Expected actual movement on both key presses.",
      );
    }
  }
  assert.deepEqual(errors, []);
  if (values["expect-idle"]) {
    for (const s of samples)
      if (s.state !== "moving") assert.equal(s.calls, 0, s.state + " kept drawing");
    if (zhangzhou || sky)
      assert.deepEqual(
        samples[2].buffer,
        idle.size,
        "Still resolution did not return after movement.",
      );
  }
} catch (error) {
  errors.push(error.message);
  throw error;
} finally {
  console.log(
    JSON.stringify(
      {
        service,
        chrome: browser.version(),
        viewport,
        deviceScaleFactor,
        canvas,
        ...(sky ? { model: expectedModel, gesture: "orbit" } : { key: values.key }),
        expectIdle: !!values["expect-idle"],
        samples,
        errors,
      },
      null,
      2,
    ),
  );
  await browser.close();
}
