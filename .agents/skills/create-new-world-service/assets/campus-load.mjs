// Copy to the service's source-code/frontend-web-ux/tests/campus-load.mjs.
// Match these selectors, readiness mark and optional assets to the local viewer.
// The compass must update from the rendered camera, including during a drag.
// Use --routes for the URL checks or --zoom for an independent first zoom.
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const viewer = {
  ready: "campus-interactive",
  canvas: "#world",
  boot: "#boot",
  compass: "#north",
  angle: "--north",
  controls: { whitebox: "#white", sandbox: "#color" },
  viewpoint: "#angle",
  zoom: "#plus",
  scale: "#scale",
};
// A public mode is distinct from the renderer's local data-model value.
const modeName = (value) => (value === "white" ? "whitebox" : value);
const cold = [
  ["/sky-view", "whitebox"],
  ["/sky-view?mode=sandbox", "sandbox"],
];
// Example chunk names. Here .bin is reserved for optional drawing sheets.
const optional = /\/(album|guided|panels|white)-[\w-]{8}\.js$|\.bin$/;
const [address, command, ...extra] = process.argv.slice(2);
assert.ok(
  address && !extra.length && [undefined, "--routes", "--zoom"].includes(command),
  "node campus-load.mjs http://127.0.0.1:<port>/ [--routes|--zoom]",
);
const base = new URL(address);
assert.ok(
  base.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname) &&
    !base.username &&
    !base.password,
  "Use a local release build",
);

async function openViewer(page, path) {
  if (path) await page.goto(new URL(path, base).href, { waitUntil: "commit" });
  else await page.reload({ waitUntil: "commit" });
  await page.waitForFunction(
    (ui) =>
      performance.getEntriesByName(ui.ready, "mark").length > 0 && !document.querySelector(ui.boot),
    viewer,
  );
}

// Adapt landmark IDs, topics and legacy defaults to the shipped service.
// Exercise leaf links on their real server, independently of the cold samples.
async function checkRoutes() {
  const cases = [
    ...cold,
    ["/sky-view?mode=whitebox", "whitebox"],
    ["/sky-view?gate=south", "whitebox", "south"],
    ["/sky-view?topic=axis", "whitebox", "clock"],
    ["/sky-view?mode=sandbox&place=library&angle=2", "sandbox", "library", 2],
    ["/campus", "whitebox"],
    ["/campus?mode=sandbox", "sandbox"],
    ["/campus?topic=axis", "sandbox", "clock"],
    ["/campus?mode=sandbox&place=library&angle=2", "sandbox", "library", 2],
    ["/campus?gate=south", "sandbox", "south"],
    ["/campus?mode=white&gate=south", "whitebox", "south"],
  ];
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ locale: "zh-CN" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/save") errors.push("save " + r.method());
    });
    async function verify([path, expected, place, angle], reload) {
      await openViewer(page, reload ? undefined : path);
      const actual = await page.evaluate((ui) => {
        const world = document.querySelector(ui.canvas);
        return {
          active: world.dataset.model,
          place: world.dataset.place,
          angle: document.querySelector(ui.viewpoint)?.textContent,
          selected: Object.keys(ui.controls).filter(
            (mode) =>
              document.querySelector(ui.controls[mode])?.getAttribute("aria-pressed") === "true",
          ),
        };
      }, viewer);
      assert.equal(modeName(actual.active), expected, path);
      assert.deepEqual(actual.selected, [expected], path);
      if (place) assert.equal(actual.place, place, path);
      if (angle) assert.equal(Number(actual.angle?.match(/\d+/)?.[0]), angle, path);
      const url = new URL(page.url());
      assert.equal(url.origin, base.origin, path);
      if (path.startsWith("/sky-view")) {
        assert.equal(url.pathname, "/sky-view", path);
        if (path.includes("mode=")) assert.equal(url.searchParams.get("mode"), expected, path);
      }
      assert.deepEqual(errors, [], path);
      console.log(reload ? "reload" : "open", path, "→", actual.active, actual.place || "");
    }
    for (const route of cases) {
      await verify(route, false);
      await verify(route, true);
    }
  } finally {
    await browser.close();
  }
}

if (command === "--routes") {
  await checkRoutes();
  process.exit(0);
}

async function firstZoom(page, phone) {
  const point = await page.evaluate((ui) => {
    const world = document.querySelector(ui.canvas);
    const button = document.querySelector(ui.zoom);
    const rect = button.getBoundingClientRect();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    const width = document.querySelector(ui.scale).getBoundingClientRect().width;
    if (
      !width ||
      !button.contains(document.elementFromPoint(x, y)) ||
      devicePixelRatio !== 2 ||
      world.dataset.model !== "sandbox" ||
      document.querySelector(ui.controls.sandbox)?.getAttribute("aria-pressed") !== "true"
    )
      throw Error("Check the sandbox, DPR, scale and zoom control");
    const ready = performance.getEntriesByName(ui.ready, "mark")[0].startTime;
    const encoded = ["navigation", "resource"]
      .flatMap((type) => performance.getEntriesByType(type))
      .filter((r) => new URL(r.name).origin === location.origin && r.responseEnd <= ready)
      .reduce((total, r) => total + r.encodedBodySize, 0);
    return { x, y, width, encoded, ready: Math.round(ready) };
  }, viewer);
  if (phone) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
  await page.waitForFunction(
    ({ selector, before }) => {
      const width = document.querySelector(selector)?.getBoundingClientRect().width;
      return width > 0 && width !== before;
    },
    { selector: viewer.scale, before: point.width },
    { timeout: 4500 },
  );
  const zoom = await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return Math.round(performance.now());
  });
  return { zoom, encoded: point.encoded, ready: point.ready };
}

const reports = [];
const zoomOnly = command === "--zoom";
for (const phone of [false, true]) {
  for (const [path, mode] of cold) {
    if (zoomOnly && mode !== "sandbox") continue;
    const browser = await chromium.launch({ channel: "chrome" });
    try {
      const page = await browser.newPage({
        viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        deviceScaleFactor: phone || zoomOnly ? 2 : 1,
        isMobile: phone,
        hasTouch: phone,
        locale: "zh-CN",
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 100,
        downloadThroughput: 500000,
        uploadThroughput: 125000,
        connectionType: "cellular4g",
      });
      const errors = [],
        saves = [],
        requests = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (e) => {
        if (e.type() === "error") errors.push(e.text());
      });
      page.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (path === "/api/save") saves.push(r.method());
        if (path.startsWith("/assets/")) requests.push(path);
      });
      await openViewer(page, path);
      if (zoomOnly) {
        const metrics = await firstZoom(page, phone);
        const unrelated = requests.filter((url) => optional.test(url));
        const unexpected = unrelated.length + errors.length + saves.length;
        if (unexpected) console.error({ errors, saves, unrelated });
        reports.push({ device: phone ? "touch" : "desktop", path, ...metrics, unexpected });
        continue;
      }
      const start = await page.evaluate((ui) => {
        const world = document.querySelector(ui.canvas);
        const compass = document.querySelector(ui.compass);
        const ready = performance.getEntriesByName(ui.ready, "mark")[0].startTime;
        const video = world.getBoundingClientRect();
        const first = performance
          .getEntriesByType("resource")
          .concat(performance.getEntriesByType("navigation"))
          .filter((r) => new URL(r.name).origin === location.origin && r.responseEnd <= ready);
        let x = Math.round(video.x + video.width * 0.5),
          y = Math.round(video.y + video.height * 0.52);
        for (let i = 0; i < 20 && document.elementFromPoint(x, y) !== world; i++) y += 5;
        if (document.elementFromPoint(x, y) !== world) throw new Error("Cannot reach model");
        const read = () => getComputedStyle(compass).getPropertyValue(ui.angle);
        window.trial = { read, initial: read(), times: [], entered: 0, stop: false };
        function pulse(t) {
          const trial = window.trial;
          if (trial.entered || trial.initial !== read()) {
            if (!trial.entered) trial.entered = performance.now();
            trial.times.push(t);
          }
          if (!trial.stop) requestAnimationFrame(pulse);
        }
        requestAnimationFrame(pulse);
        return {
          x,
          y,
          ready: Math.round(ready),
          initial: first.reduce((a, r) => a + r.transferSize, 0),
          active: world.dataset.model || "unknown",
          visible: world.width > 250 && world.height > 250,
        };
      }, viewer);
      const { x, y } = start;
      const touch = async (type, x) =>
        cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
        });
      if (phone) await touch("touchStart", x);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
      }
      for (let i = 1; i <= 92; i++) {
        const pos = x + Math.round(Math.sin(i / 13) * Math.min(140, x * 0.66));
        if (phone) await touch("touchMove", pos);
        else await page.mouse.move(pos, y);
        if (i === 2)
          await page.waitForFunction(() => window.trial.entered > 0, null, { timeout: 4500 });
      }
      if (phone) await touch("touchEnd", 0);
      else await page.mouse.up();
      const metrics = await page.evaluate(() => {
        const trial = window.trial;
        trial.stop = true;
        const times = trial.times,
          intervals = times
            .slice(1)
            .map((t, i) => t - times[i])
            .sort((a, b) => a - b);
        const resources = performance.getEntriesByType("resource");
        return {
          entered: Math.round(trial.entered),
          frames: times.length,
          p95: +(intervals[Math.ceil(intervals.length * 0.95) - 1] || 0).toFixed(2),
          max: +(intervals.at(-1) || 0).toFixed(2),
          bytes: resources.reduce((s, r) => s + r.transferSize, 0),
          changed: trial.read() !== trial.initial,
        };
      });
      const unrelated = requests.filter((path) => optional.test(path));
      reports.push({
        device: phone ? "touch" : "desktop",
        path,
        mode,
        active: start.active,
        ready: start.ready,
        entered: metrics.entered,
        initial: start.initial,
        p95: metrics.p95,
        max: metrics.max,
        frames: metrics.frames,
        bytes: metrics.bytes,
        gesture: metrics.changed && start.visible,
        unexpected: unrelated.length + saves.length + errors.length,
      });
      if (errors.length || saves.length || unrelated.length)
        console.error({ errors, saves, unrelated });
    } finally {
      await browser.close();
    }
  }
}
console.log(JSON.stringify(reports));
for (const r of reports) {
  if (zoomOnly) {
    assert.ok(
      !r.unexpected && r.encoded > 0 && r.zoom < 2000,
      "First zoom failed: " + JSON.stringify(r),
    );
    continue;
  }
  assert.ok(
    modeName(r.active) === r.mode && r.gesture && r.frames >= 45 && !r.unexpected,
    "Interaction failed: " + JSON.stringify(r),
  );
  assert.ok(
    r.ready < 2000 && r.entered < 2400 && r.p95 < 40 && r.initial < 610000 && r.bytes < 1900000,
    "Cold load or motion budget missed: " + JSON.stringify(r),
  );
}
