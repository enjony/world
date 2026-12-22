// Reuse the owning service's Playwright installation. This file has no game imports.
import assert from "node:assert/strict";
const network = {
  offline: false,
  latency: 100,
  downloadThroughput: 500_000,
  uploadThroughput: 125_000,
  connectionType: "cellular4g",
};

// The harness runs only inside a fresh benchmark page. Count the start of
// each visible colour pass, excluding shadow maps and reflected views.
// Browser animation callbacks may keep firing while the game skips frames.
export function watchGame() {
  const probe = (window.cityProbe = { draws: [] });
  const observer = new MutationObserver(() => {
    if (
      !document.querySelector("#city[data-ready=true]") ||
      !document.querySelector("#waiting")?.hidden
    )
      return;
    probe.ready = performance.now();
    observer.disconnect();
  });
  observer.observe(document, { subtree: true, attributeFilter: ["data-ready", "hidden"] });

  const gl = WebGL2RenderingContext.prototype;
  const bind = gl.bindFramebuffer,
    clear = gl.clear;
  const offscreen = new WeakSet();
  gl.bindFramebuffer = function (target, buffer) {
    if (target === this.DRAW_FRAMEBUFFER || target === this.FRAMEBUFFER) {
      if (buffer) offscreen.add(this);
      else offscreen.delete(this);
    }
    return bind.call(this, target, buffer);
  };
  gl.clear = function (mask) {
    if (this.canvas.id === "city" && mask & this.COLOR_BUFFER_BIT && !offscreen.has(this))
      probe.draws.push(performance.now());
    return clear.call(this, mask);
  };
}

// Run inside the page and observe the rendered pose, never the internal player.
// data-pose updates roughly every 100 ms, so first movement is an upper bound.
function observe({ touch, city }) {
  const canvas = document.querySelector("#city");
  const pose = () => {
    const { x, z } = JSON.parse(canvas.dataset.pose);
    return [x, z];
  };
  const distance = ([x, z], [u, v]) => Math.hypot(x - u, z - v);
  const round = (n) => Math.round(n * 10) / 10;
  const { ready, draws } = window.cityProbe;
  const firstRender = performance.getEntriesByName(city + "-playable")[0].startTime;
  const locationName = document.querySelector("#location").textContent;
  const before = pose();
  let pressed, entered, midpoint;
  function tick() {
    const now = performance.now();
    const current = pose();
    if (!entered && distance(current, before) > 0.01) entered = now;
    if (entered) {
      if (!midpoint && now - entered >= 2000) midpoint = current;
    }
    if (entered ? now - entered < 4000 : now - pressed < 4000) return requestAnimationFrame(tick);

    const requests = [
      ...performance.getEntriesByType("navigation"),
      ...performance.getEntriesByType("resource"),
    ].filter((e) => new URL(e.name).origin === location.origin);
    // Include every request started before play, even if it finished later.
    const initial = requests.filter((e) => e.startTime < ready);
    // Separate network delays from the work still outstanding after the
    // last engine, district or data response. Icons need not block play.
    const required = initial.filter((e) => /\.(js|css|bin|glb)$/.test(e.name));
    const lastResponse = required.sort((a, b) => b.responseEnd - a.responseEnd)[0];
    const bytes = (items) => items.reduce((sum, r) => sum + r.transferSize, 0);
    const visible = draws.filter((t) => t >= entered && t <= now);
    const frames = visible
      .slice(1)
      .map((t, i) => t - visible[i])
      .sort((a, b) => a - b);
    window.walkResult = {
      firstRender: round(firstRender),
      ready: round(ready),
      locationName,
      timings: {
        html: round(performance.getEntriesByType("navigation")[0].responseEnd),
        lastResponse: lastResponse && round(lastResponse.responseEnd),
        lastResource: lastResponse?.name.split("/").at(-1),
        afterResponse: lastResponse && round(ready - lastResponse.responseEnd),
      },
      pressed: round(pressed),
      entered: entered ? round(entered) : null,
      inputToMoveMs: entered ? round(entered - pressed) : null,
      before,
      midpoint,
      after: current,
      metres: round(distance(before, current)),
      secondHalfMetres: midpoint ? round(distance(midpoint, current)) : 0,
      durationMs: entered ? round(now - entered) : 0,
      frames: frames.length,
      p95: round(frames[Math.ceil(0.95 * frames.length) - 1]),
      max: round(frames.at(-1)),
      over100: frames.filter((v) => v > 100).length,
      initialRequests: initial.length,
      initial: bytes(initial),
      requests: requests.length,
      bytes: bytes(requests),
      craft: canvas.dataset.craft,
      tea: canvas.dataset.tea,
      buildings: canvas.dataset.buildings,
    };
  }
  window.addEventListener(
    touch ? "pointerdown" : "keydown",
    (event) => {
      if (!event.isTrusted || pressed) return;
      if (
        touch
          ? event.pointerType !== "touch" || !event.target.closest("#stick")
          : event.code !== "KeyW"
      )
        return;
      pressed = performance.now();
      requestAnimationFrame(tick);
    },
    { capture: true },
  );
  return { ready: round(ready), before, locationName };
}

export async function coldLoad(chromium, { city, port, places, checkDetails }) {
  const url = new URL(process.argv[2] ?? `http://127.0.0.1:${port}/`);
  const trials = Number(process.argv[3] ?? 1);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password ||
    !Number.isInteger(trials) ||
    trials < 1 ||
    trials > 99
  )
    throw Error(`Expected a local ${city} game URL and 1–99 trials`);

  const requested = url.searchParams.get("place") ?? Object.keys(places)[0];
  const landing = Object.keys(places).find((key) => key === requested || places[key] === requested);
  if (!landing) throw Error("Unknown benchmark landing: " + requested);
  async function run(trial, touch) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
    const errors = [],
      saves = [];
    const row = { trial, device: touch ? "touch" : "desktop", viewport, errors, saves };
    let browser;
    try {
      browser = await chromium.launch({ channel: "chrome" });
      row.chrome = browser.version();
      const page = await browser.newPage({
        viewport,
        deviceScaleFactor: touch ? 2 : 1,
        isMobile: touch,
        hasTouch: touch,
      });
      page.setDefaultTimeout(15_000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 240));
      });
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") saves.push(r.method());
      });
      page.on("requestfailed", (r) =>
        errors.push(r.failure()?.errorText + " " + new URL(r.url()).pathname),
      );
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + " " + new URL(r.url()).pathname);
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", network);
      await page.addInitScript(watchGame);
      await page.goto(url.href, { waitUntil: "commit" });
      await page.waitForFunction(
        () =>
          document.querySelector("#city[data-ready=true][data-pose]") &&
          document.querySelector("#waiting").hidden,
      );
      Object.assign(row, await page.evaluate(observe, { touch, city }));
      if (row.locationName !== places[landing]) errors.push("Wrong landing: " + row.locationName);
      if (touch) {
        const stick = await page.locator("#stick").boundingBox();
        if (!stick) throw Error("Missing walking joystick");
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x: stick.x + stick.width / 2, y: stick.y + stick.height * 0.12 }],
        });
      } else await page.keyboard.down("w");
      try {
        await page.waitForFunction(() => !!window.walkResult);
        Object.assign(row, await page.evaluate(() => window.walkResult));
      } finally {
        if (touch)
          await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        else await page.keyboard.up("w");
      }
      await page.goto("about:blank"); // Exercise real pagehide saving too.
      if (!(row.firstRender <= row.ready && row.ready <= row.pressed && row.ready < 2000))
        errors.push("Missing, early or late unlock (target < 2000 ms)");
      if (!(row.entered >= row.pressed && row.entered < 2400))
        errors.push("No observed movement before 2400 ms");
      if (!(row.metres > 2 && row.secondHalfMetres > 1))
        errors.push("Walker did not sustain movement");
      if (!(row.frames > 0 && Number.isFinite(row.p95) && row.p95 < 40))
        errors.push("Missing renders or P95 >= 40 ms");
      if (!(row.initial > 0 && row.initial < 610000 && row.bytes < 1900000))
        errors.push("Transfer budget");
      checkDetails(row, landing);
      if (saves.length) errors.push("Unexpected /api/save");
    } catch (error) {
      errors.push(error.message);
    } finally {
      await browser?.close();
    }
    return row;
  }

  const samples = [];
  for (let trial = 1; trial <= trials; trial++) {
    for (const touch of [false, true]) samples.push(await run(trial, touch));
  }
  // Keep all failed measurements. The top-level worst values also let the
  // repository's create-new-world-service bench.ts consume this as a cold probe.
  const worst = (key) => Math.max(...samples.map((row) => row[key]));
  console.log(
    JSON.stringify({
      network,
      samples,
      ready: worst("ready"),
      entered: worst("entered"),
      initial: worst("initial"),
      p95: worst("p95"),
      max: worst("max"),
      bytes: worst("bytes"),
      saves: samples.flatMap((row) => row.saves),
    }),
  );
  const failures = samples
    .filter((r) => r.errors.length)
    .map((r) => r.device + " " + r.trial + " " + r.errors.join(", "))
    .join(" | ");
  if (samples.some((r) => !Number.isFinite(r.entered)))
    throw Error(failures || "Missing movement sample");
  assert.ok(!failures, failures);
}
