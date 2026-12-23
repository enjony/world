// Pass this file to Playwright Extension's browser_run_code_unsafe on a dedicated local test tab.
// The result contains counters only. It does not estimate CPU utilization or temperature.
async (page, options = {}) => {
  const { ms = 4500, canvas = null } = options;
  const local = /^(https?:\/\/(?:127\.0\.0\.1|\[::1\]|localhost)(?::\d+)?)\//.exec(page.url());
  if (!local)
    throw new Error("Use a loopback preview in a separate test tab.");
  if (!Number.isInteger(ms) || ms < 500 || ms > 30000)
    throw new Error("Choose a sample between 500 and 30000 ms.");

  return page.evaluate(async ({ ms, canvas, origin }) => {
    if (location.origin !== origin || document.visibilityState !== "visible")
      throw new Error("A visible local test page is required.");
    const owner = Symbol.for("knowledge-world-performance.sample");
    if (window[owner]) throw new Error("A sample is already active on this page.");
    const select = () => [...document.querySelectorAll(canvas ?? "canvas")];
    const targets = new Set(select());
    if (canvas !== null && (targets.size !== 1 || !([...targets][0] instanceof HTMLCanvasElement)))
      throw new Error("The canvas selector must match one canvas element.");
    const sizes = () => [...targets].map(c => [c.width, c.height]);
    const running = () => document.getAnimations().filter(a => a.playState === "running").length;
    const startBuffers = sizes(), activeAnimationsAtStart = running();
    const round = n => Math.round(n * 10) / 10;
    const undo = [], timestamps = [];
    let active = true, stamp, rafCallbacks = 0, outsideRAF = 0, webgl = 0, canvas2d = 0;
    let domMutations = 0, visibilityChanges = 0, longTasks = null, longestTaskMs = null;
    const visibility = () => visibilityChanges++;
    function wrap(object, key, factory) {
      if (typeof object?.[key] !== "function") return;
      const own = Object.getOwnPropertyDescriptor(object, key);
      const hook = factory(object[key]);
      object[key] = hook;
      undo.push(() => {
        if (object[key] !== hook) return;
        if (own) Object.defineProperty(object, key, own);
        else delete object[key];
      });
    }
    const recordDOM = entries => { domMutations += entries.length; };
    const recordTasks = entries => {
      for (const e of entries) {
        if (e.startTime < start) continue;
        longTasks++;
        longestTaskMs = Math.max(longestTaskMs ?? 0, e.duration);
      }
    };
    const dom = new MutationObserver(recordDOM);
    let tasks, start;
    window[owner] = true;
    try {
      document.addEventListener("visibilitychange", visibility);
      wrap(window, "requestAnimationFrame", original => function (callback) {
        if (!active || typeof callback !== "function") return original.call(this, callback);
        return original.call(this, function (time) {
          if (!active) return callback.call(this, time);
          rafCallbacks++;
          stamp = time;
          try { return callback.call(this, time); }
          finally { stamp = undefined; }
        });
      });
      for (const [ctor, methods, isGL] of [
        [window.WebGLRenderingContext, ["drawArrays", "drawElements"], true],
        [window.WebGL2RenderingContext,
          ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"], true],
        [window.CanvasRenderingContext2D,
          ["clearRect", "fillRect", "strokeRect", "drawImage", "fill", "stroke", "fillText",
           "strokeText", "putImageData"], false],
      ]) {
        if (!targets.size) break;
        for (const method of methods) {
          wrap(ctor?.prototype, method, original => function (...args) {
            if (active && targets.has(this.canvas)) {
              if (isGL) webgl++;
              else canvas2d++;
              if (stamp === undefined) outsideRAF++;
              else if (timestamps.at(-1) !== stamp) timestamps.push(stamp);
            }
            return original.apply(this, args);
          });
        }
      }
      dom.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      start = performance.now();
      if (window.PerformanceObserver?.supportedEntryTypes?.includes("longtask")) {
        tasks = new PerformanceObserver(list => recordTasks(list.getEntries()));
        tasks.observe({ type: "longtask" });
        longTasks = 0;
      }
      // A single timer avoids creating a frame loop in the page under test.
      await new Promise(resolve => setTimeout(resolve, ms));
      const elapsed = performance.now() - start;
      recordDOM(dom.takeRecords());
      if (tasks) recordTasks(tasks.takeRecords());
      if (visibilityChanges || document.visibilityState !== "visible")
        throw new Error("Visibility changed. Repeat the foreground sample.");
      const selection = select();
      if (selection.length !== targets.size || selection.some(c => !targets.has(c)))
        throw new Error("The canvas changed. Wait for the view to settle and repeat.");
      const gaps = timestamps.slice(1).map((t, i) => t - timestamps[i]).sort((a, b) => a - b);
      return {
        elapsedMs: round(elapsed), rafCallbacks, domMutations, longTasks,
        longestTaskMs: longestTaskMs === null ? null : round(longestTaskMs),
        runningAnimations: [activeAnimationsAtStart, running()],
        canvas: targets.size ? {
          count: targets.size, startBuffers, endBuffers: sizes(), webgl, canvas2d, outsideRAF,
          framesInRAF: timestamps.length, fpsInRAF: round(1000 * timestamps.length / elapsed),
          p95GapMs: gaps.length ? round(gaps[Math.ceil(0.95 * gaps.length) - 1]) : null,
          maxGapMs: gaps.length ? round(gaps.at(-1)) : null,
        } : null,
      };
    } finally {
      active = false;
      dom.disconnect();
      tasks?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      for (const restore of undo.reverse()) restore();
      delete window[owner];
    }
  }, { ms, canvas, origin: local[1] });
}
