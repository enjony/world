// The compass must update from the rendered camera, including during a drag.
import assert from "node:assert/strict";
import { base, probe } from "./load-probe.mjs";
const viewer = {
  ready: "campus-interactive",
  canvas: "#scene",
  boot: "#loading:not([hidden])",
  compass: "#north",
  angle: "--north",
};
// Both views share the walking geometry kit and terrain. Heavy fixed-angle artwork,
// walking scenes and texture assets are only for explicit follow-up actions.
const optional =
  /\/(cover|finishes|chart|walk|lotus|recreation|polished-stone|bicycle|contact|exhibits|relief|routes)-|\.webp$/;
// The reference campus uses a separate DPR 2 run for a first click/tap.
// Never reuse the already running orbit profile or its cache for this check.
async function firstZoom(phone) {
  const { zoom, encoded, requests, faults } = await probe(phone, 2, async (page) => {
    await page.goto(new URL("/sky-view?mode=sandbox", base).href, { waitUntil: "commit" });
    await page.waitForFunction(
      () =>
        document.querySelector("#scene").dataset.model === "sandbox" &&
        document.querySelector("#color").getAttribute("aria-pressed") === "true" &&
        document.body.dataset.ready === "true",
    );
    const point = await page.evaluate(() => {
      const plus = document.querySelector('[data-action="zoomIn"]');
      const r = plus.getBoundingClientRect();
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2;
      if (!plus.contains(document.elementFromPoint(x, y)) || devicePixelRatio !== 2)
        throw Error("Zoom control is blocked or wrong DPR");
      return { x, y, width: document.querySelector("#scale").getBoundingClientRect().width };
    });
    if (phone) await page.touchscreen.tap(point.x, point.y);
    else await page.mouse.click(point.x, point.y);
    await page.waitForFunction(
      (before) => document.querySelector("#scale").getBoundingClientRect().width !== before,
      point.width,
    );
    return page.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const zoom = Math.round(performance.now());
      const ready = performance.getEntriesByName("campus-interactive")[0].startTime;
      const encoded = performance
        .getEntriesByType("navigation")
        .concat(performance.getEntriesByType("resource"))
        .filter((r) => r.name.startsWith(location.origin) && r.responseEnd <= ready)
        .reduce((n, r) => n + r.encodedBodySize, 0);
      return { zoom, encoded };
    });
  });
  return { zoom, encoded, issues: faults + requests.filter((path) => optional.test(path)).length };
}
const reports = [];
for (const phone of [false, true]) {
  for (const mode of ["whitebox", "sandbox"]) {
    const { start, metrics, requests, faults } = await probe(
      phone,
      phone ? 2 : 1,
      async (page, cdp) => {
        await page.goto(new URL("/sky-view?mode=" + mode, base).href, {
          waitUntil: "commit",
        });
        await page.waitForFunction(
          (ui) =>
            performance.getEntriesByName(ui.ready, "mark").length > 0 &&
            !document.querySelector(ui.boot),
          viewer,
        );
        const start = await page.evaluate((ui) => {
          const world = document.querySelector(ui.canvas);
          const compass = document.querySelector(ui.compass);
          const ready = performance.getEntriesByName(ui.ready, "mark")[0].startTime;
          const video = world.getBoundingClientRect();
          const first = performance
            .getEntriesByType("resource")
            .concat(performance.getEntriesByType("navigation"))
            .filter((r) => r.name.startsWith(location.origin) && r.responseEnd <= ready);
          let x = Math.round(video.x + video.width * 0.5),
            y = Math.round(video.y + video.height * 0.52);
          for (let i = 0; i < 20 && document.elementFromPoint(x, y) !== world; i++) y += 5;
          if (document.elementFromPoint(x, y) !== world) throw new Error("Cannot reach model");
          const read = () => getComputedStyle(compass).getPropertyValue(ui.angle);
          window.trial = { read, initial: read(), times: [], draws: [], entered: 0, stop: false };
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
          const drawn = trial.draws
            .slice(1)
            .map((t, i) => t - trial.draws[i])
            .sort((a, b) => a - b);
          const resources = performance.getEntriesByType("resource");
          return {
            entered: Math.round(trial.entered),
            frames: times.length,
            rendered: trial.draws.length,
            renderP95: +(drawn[Math.ceil(drawn.length * 0.95) - 1] || 0).toFixed(2),
            p95: +(intervals[Math.ceil(intervals.length * 0.95) - 1] || 0).toFixed(2),
            max: +(intervals.at(-1) || 0).toFixed(2),
            bytes: resources.reduce((s, r) => s + r.transferSize, 0),
            changed: trial.read() !== trial.initial,
          };
        });

        return { start, metrics };
      },
    );
    const zoom = mode === "sandbox" ? await firstZoom(phone) : undefined;
    const unrelated = requests.filter((path) => optional.test(path));
    reports.push({
      device: phone ? "touch" : "desktop",
      mode,
      active: start.active,
      ready: start.ready,
      entered: metrics.entered,
      initial: start.initial,
      p95: metrics.p95,
      max: metrics.max,
      frames: metrics.frames,
      draws: metrics.rendered,
      drawP95: metrics.renderP95,
      bytes: metrics.bytes,
      gesture: metrics.changed && start.visible,
      unexpected: unrelated.length + faults + (zoom?.issues ?? 0),
      ...(zoom && { zoom: zoom.zoom, encoded: zoom.encoded }),
    });

    if (unrelated.length) console.error({ unrelated });
  }
}
console.log(JSON.stringify(reports));
for (const r of reports) {
  assert.ok(
    r.active === r.mode && r.gesture && r.frames >= 45 && r.draws >= 30 && !r.unexpected,
    "Interaction failed: " + JSON.stringify(r),
  );
  assert.ok(
    r.ready < 2000 &&
      r.entered < 2400 &&
      r.p95 < 40 &&
      r.drawP95 < 40 &&
      (r.mode !== "sandbox" || (r.zoom < 2000 && r.encoded > 0)) &&
      r.initial < 610000 &&
      r.bytes < 1900000,
    "Cold load or motion budget missed: " + JSON.stringify(r),
  );
}
