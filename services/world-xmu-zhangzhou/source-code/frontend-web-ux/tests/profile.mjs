// Measure browser frame intervals separately from JavaScript submission and
// GPU execution. Disjoint or unsupported GPU samples are never treated as zero.
export async function profile(page, poses, small) {
  const ids = [
    "gate",
    "mirror",
    "library",
    "arcade",
    "lotus",
    "lake",
    "science",
    "arts",
    "sports",
    "dorms",
    "activity",
    "teachers",
  ];
  const viewport = small ? { width: 844, height: 390 } : { width: 1512, height: 982 };
  await page.setViewportSize(viewport);
  return page.evaluate(
    async ({ ids, poses, small }) => {
      const { draw, renderer, resize, info } = window.tourWorld;
      const canvas = renderer.getContext();
      const timer = canvas.getExtension("EXT_disjoint_timer_query_webgl2");
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      const stats = (values) => {
        if (!values.length) return null;
        const sorted = values.slice().sort((a, b) => a - b);
        const rank = (p) => Number(sorted[Math.floor(p * sorted.length)].toFixed(3));
        return { samples: sorted.length, median: rank(0.5), p95: rank(0.95) };
      };
      const records = [];
      resize(innerWidth, innerHeight, 2);
      info.autoReset = false;
      for (const id of ids) {
        const initial = poses[id];
        const eye = { ...initial };
        const cpu = [],
          gpu = [],
          interval = [],
          calls = [],
          triangles = [],
          pending = [];
        let unstable = false;
        draw(eye, 0.001, 0);
        let last = await frame();
        for (let i = 0; i < 101; i++) {
          const t = await frame();
          eye.yaw = initial.yaw + Math.sin(i * 0.092) * 0.122;
          const query = timer && i >= 5 && i % 8 === 2 ? canvas.createQuery() : null;
          info.reset();
          if (query) {
            canvas.beginQuery(timer.TIME_ELAPSED_EXT, query);
            pending.push(query);
          }
          const start = performance.now();
          draw(eye, (i + 1) / 60, 0);
          const ms = performance.now() - start;
          if (query) canvas.endQuery(timer.TIME_ELAPSED_EXT);
          if (i >= 5) {
            interval.push(t - last);
            cpu.push(ms);
            calls.push(info.render.calls);
            triangles.push(info.render.triangles);
          }
          last = t;
        }
        for (const q of pending) {
          if (canvas.getParameter(timer.GPU_DISJOINT_EXT)) unstable = true;
          if (canvas.getQueryParameter(q, canvas.QUERY_RESULT_AVAILABLE)) {
            gpu.push(canvas.getQueryParameter(q, canvas.QUERY_RESULT) / 1e6);
          }
          canvas.deleteQuery(q);
        }
        if (canvas.isContextLost() || Math.min(...triangles) < 1000)
          throw Error("Lost geometry at " + id);
        records.push({
          id,
          intervalMs: stats(interval),
          cpuMs: stats(cpu),
          gpuMs: unstable ? null : stats(gpu),
          calls: stats(calls),
          triangles: stats(triangles),
        });
      }
      return {
        small,
        viewport: [innerWidth, innerHeight],
        dpr: 2,
        drawingBuffer: [canvas.drawingBufferWidth, canvas.drawingBufferHeight],
        records,
      };
    },
    { ids, poses, small },
  );
}
