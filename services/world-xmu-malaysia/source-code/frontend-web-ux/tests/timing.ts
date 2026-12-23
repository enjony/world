import type { createWorld, Eye } from "../src/world";
import { findPlace } from "../src/places";
import { bridgePoint, support } from "../src/landform";
import { canteens, gallery, local } from "../src/survey";

type Game = Awaited<ReturnType<typeof createWorld>>;

function sample(values: number[]) {
  const sorted = values.slice().sort((a, b) => a - b);
  const percentile = (p: number) =>
    Math.round((sorted[Math.ceil(sorted.length * p) - 1] ?? 0) * 100) / 100;
  return { n: values.length, median: percentile(0.5), p95: percentile(0.95), max: percentile(1) };
}

// Replay a measured dolly at fixed world times. Use rAF for cadence and
// disjoint-safe GPU queries for elapsed draw time, never GPU readbacks in-frame.
export async function measureRun(game: Game, code: string) {
  const gl = game.renderer.getContext() as WebGL2RenderingContext;
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const waits = new Map<WebGLQuery, number>();
  const gpu: number[] = [],
    cpu: number[] = [],
    frames: number[] = [],
    calls: number[] = [],
    triangles: number[] = [];
  const hitches: { frame: number; submit: number; newPrograms: number; newMeshes: number }[] = [];
  const start = findPlace(
    code === "foyer" || code === "gallery"
      ? "A3"
      : code === "letters"
        ? "LY3"
        : code === "flight"
          ? "gate"
          : code,
  )!.spawn;
  const dining = canteens.find((site) => site.code === code);
  const pose = (i: number): Eye => {
    const t = i / 120;
    if (code === "field") {
      return {
        x: start.x + 16.8 * t,
        y: 1.69,
        z: start.z + 5.7 * t,
        pitch: -0.04 - 0.63 * t,
        yaw: start.yaw + 0.46 * t,
      };
    }
    if (code === "courts") {
      const p = local(start, 2.76 * Math.sin(Math.PI * t), -10.4 * t);
      return {
        ...p,
        y: 1.69,
        pitch: -0.2 - 0.44 * t,
        yaw: start.yaw + 0.29 * Math.sin(Math.PI * t),
      };
    }
    if (dining) {
      const p = local(dining.base, 0, dining.front + 16 - 15 * t);
      return { ...p, y: support(p.x, p.z) + 1.69, yaw: dining.base.yaw, pitch: 0.062 };
    }
    if (code === "gallery") {
      // Head towards the end light at eye height. The view includes
      // the floor mirror, glazed seats, a moving pillar and the arcade.
      return {
        x: 3.1 + 9.6 * t,
        y: 1.69,
        z: gallery.axis,
        pitch: -0.08,
        yaw: -Math.PI / 2 + 0.22 * Math.sin(2 * Math.PI * t),
        door: 1,
      };
    }
    if (code === "foyer") {
      const slide = Math.min(1, t * 2.7);
      return {
        x: 0.27,
        y: 1.69,
        z: 1.24 - 8 * t,
        pitch: -0.08,
        yaw: 0.12 * Math.cos(Math.PI * t),
        door: slide * slide * (3 - 2 * slide),
      };
    }
    if (code === "flight") {
      return {
        x: 76 + 87 * t,
        y: 91 + 14 * t,
        z: 66 - 102 * t,
        pitch: -0.52,
        yaw: 0.53 + 0.42 * t,
      };
    }
    if (code === "letters") {
      const x = -28 + 21 * t,
        z = -254.8 + 0.88 * t;
      return { x, z, y: support(x, z) + 1.69, yaw: -0.36 - 0.9 * t, pitch: -0.077 };
    }
    if (code === "D2") {
      const x = start.x + 1.2 * t,
        z = start.z - 21 * t;
      return {
        x,
        z,
        y: support(x, z) + 1.69,
        yaw: start.yaw + 0.36 * t,
        pitch: start.pitch - 0.19 * t,
      };
    }
    const p =
      code === "bridge" ? bridgePoint(15 * t - 7.5) : { x: 4.9 - 0.44 * t, z: 115 - 15 * t };
    return {
      ...p,
      y: support(p.x, p.z) + 1.69,
      pitch: start.pitch + 0.025 * t,
      yaw: start.yaw + 0.16 * Math.sin(Math.PI * t),
    };
  };
  function drain() {
    if (!timer) return;
    const discard = gl.getParameter(timer.GPU_DISJOINT_EXT);
    for (const [query, index] of waits) {
      if (!discard && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break;
      if (!discard) gpu[index] = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query);
      waits.delete(query);
    }
  }
  const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
  await game.prepareWalk(pose(0));
  let previous = 0;
  for (let i = -30; i < 120; i++) {
    const now = await raf();
    if (i >= 0) frames.push(now - previous);
    previous = now;
    drain();
    const q = timer && i >= 0 ? gl.createQuery() : null;
    if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
    game.renderer.info.reset();
    const before = game.renderer.info.programs?.length ?? 0;
    const size = game.renderer.info.memory.geometries;
    const begin = performance.now();
    game.render(pose(Math.max(0, i)), null, (i + 30) / 60, 0);
    const cost = performance.now() - begin;
    if (q) {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      waits.set(q, i);
    }
    if (i >= 0) {
      if (cost > 8)
        hitches.push({
          frame: i,
          submit: cost,
          newPrograms: (game.renderer.info.programs?.length ?? 0) - before,
          newMeshes: game.renderer.info.memory.geometries - size,
        });
      cpu.push(cost);
      calls.push(game.renderer.info.render.calls);
      triangles.push(game.renderer.info.render.triangles);
    }
  }
  for (let i = 0; i < 30 && waits.size; i++) {
    await raf();
    drain();
  }
  for (const query of waits.keys()) gl.deleteQuery(query);
  return {
    code,
    hitches,
    frameMs: sample(frames),
    gpuMs: sample(gpu.filter(Number.isFinite)),
    cpuSubmitMs: sample(cpu),
    calls: sample(calls),
    triangles: sample(triangles),
    drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    gpuTimer: !!timer,
  };
}
