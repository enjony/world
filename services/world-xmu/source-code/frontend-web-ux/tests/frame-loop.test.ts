import { expect, test } from "bun:test";
import { PerspectiveCamera } from "three";
import { playFrames } from "../src/pages/home/frame-loop";
import { standby } from "../src/pages/home/standby";
import { Game } from "../src/pages/home/game";
import { Crowd } from "../src/pages/home/crowd";
import { routes } from "../src/pages/home/walking-routes";
import { terrainHeight } from "../src/pages/home/relief";
import { Fleet, type Bus } from "../src/pages/home/transit-fleet";

function display(hz: number, active = false) {
  const times: { now: number; dt: number; settled: boolean; input: number; refresh: boolean }[] =
    [];
  let now = 0;
  let frame: FrameRequestCallback | undefined;
  let timer: { time: number; run: () => void } | undefined;
  let callbacks = 0;
  const loop = playFrames(
    (now, dt, settled, input, refresh) => {
      times.push({ now, dt, settled, input, refresh });
      return active;
    },
    {
      performance: { now: () => now },
      requestAnimationFrame(callback) {
        if (frame) throw Error("duplicate animation frame");
        frame = callback;
        return 0;
      },
      cancelAnimationFrame() {
        frame = undefined;
      },
      setTimeout(run, delay) {
        if (timer) throw Error("duplicate timer");
        timer = { time: now + delay, run };
        return 0;
      },
      clearTimeout() {
        timer = undefined;
      },
    },
  );
  function advance(frames: number) {
    for (let i = 0; i < frames; i++) {
      now += 1000 / hz;
      if (timer && timer.time <= now) {
        const { run } = timer;
        timer = undefined;
        run();
      }
      if (frame) {
        const render = frame;
        frame = undefined;
        callbacks++;
        render(now);
      }
    }
  }
  return {
    ...loop,
    times,
    advance,
    callbacks: () => callbacks,
    waiting: () => !!timer,
    pending: () => !!timer || !!frame,
    moving: (moving: boolean) => {
      active = moving;
    },
  };
}

test("ambient traffic uses a timer, input preempts it once and release settles again", () => {
  const s = display(120);
  s.play(true);
  s.advance(120);
  const first = s.times.length;
  const calls = s.callbacks();
  s.advance(240);
  expect(s.times.length - first).toBeCloseTo(24, 0);
  expect(s.callbacks() - calls).toBe(24);
  expect(s.times.at(-1)!.settled).toBe(true);
  for (let i = 0; i < 12 && !s.waiting(); i++) s.advance(1);
  s.advance(4);
  expect(s.waiting()).toBe(true);
  const previous = s.times.length;
  s.moving(true);
  s.wake();
  s.wake();
  s.advance(1);
  expect(s.times.length).toBe(previous + 1);
  expect(s.times.at(-1)!.input).toBeCloseTo(1000 / 60);
  expect(s.times.at(-1)!.dt).toBeGreaterThan(30);
  expect(s.times.at(-1)!.settled).toBe(false);
  s.advance(120);
  expect(s.times.length - previous).toBe(61);
  s.moving(false);
  s.advance(120);
  expect(s.times.at(-1)!.settled).toBe(true);
});

test("pausing cancels both kinds of pending work and resume discards elapsed time", () => {
  const s = display(60);
  for (const active of [true, false, true, false]) {
    s.moving(active);
    s.play(true);
    s.play(true);
    s.advance(1);
    expect(s.times.at(-1)!.dt).toBe(0);
    s.advance(60);
    if (!active) {
      for (let i = 0; i < 6 && !s.waiting(); i++) s.advance(1);
      expect(s.waiting()).toBe(true);
    }
    expect(s.pending()).toBe(true);
    s.play(false);
    s.play(false);
    s.wake();
    expect(s.pending()).toBe(false);
    const count = s.callbacks();
    s.advance(1200);
    expect(s.callbacks()).toBe(count);
  }
});

test("a stream of texture and status updates cannot promote idle traffic to active play", () => {
  const s = display(120);
  s.play(true);
  s.advance(240);
  const start = s.times.length;
  for (let i = 0; i < 240; i++) {
    s.invalidate();
    s.invalidate();
    s.advance(1);
  }
  const paced = s.times.slice(start);
  expect(paced.length).toBeGreaterThanOrEqual(23);
  expect(paced.length).toBeLessThanOrEqual(25);
  expect(paced.every((f) => f.settled && f.refresh)).toBe(true);
  s.advance(22);
  expect(s.times.at(-1)!.refresh).toBe(false);
  s.wake();
  s.advance(1);
  expect(s.times.at(-1)!.settled).toBe(false);
});

test("active travel uses elapsed time at both 60 and 120 Hz", () => {
  const distances = [60, 120].map((hz) => {
    const game = new Game();
    Object.assign(game.player, { x: -734, z: 116 });
    game.view = 0;
    const s = display(hz, true);
    s.play(true);
    s.advance(hz * 2 + 1);
    for (const { input } of s.times) {
      for (let dt = input / 1000; dt > 1e-8; dt -= 1 / 60)
        game.tick(Math.min(dt, 1 / 60), 0, 1, false, false);
    }
    expect(s.times).toHaveLength(121);
    expect(game.speed).toBe(4.35);
    return 116 - game.player.z;
  });
  expect(distances[0]).toBeGreaterThan(8);
  expect(distances[0]).toBeCloseTo(distances[1]!, 6);
});

test("out-of-view actors allow rest while moving people, buses and camera changes refresh", () => {
  const game = new Game();
  const crowd = (game.crowd = new Crowd([{ ...routes[0]!, count: 1 }]));
  const walker = crowd.people[0]!;
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000);
  const y = terrainHeight(walker.x, walker.z) + 1;
  camera.position.set(walker.x, y, walker.z - 16);
  const check = standby(camera, game, true);
  const rest = (photo = false) => check(true, photo, 800);
  expect(rest()).toBe(false);
  expect(rest()).toBe(true);
  camera.rotateY(Math.PI);
  expect(rest()).toBe(false);
  expect(rest()).toBe(false);
  expect(rest(true)).toBe(false);
  expect(rest(true)).toBe(true);
  const bus = { pose: { x: walker.x, y, z: walker.z }, speed: 3, s: 1, previous: 0 } as Bus;
  crowd.fleet = new Fleet([]);
  crowd.fleet.buses.push(bus);
  expect(rest(true)).toBe(false);
  bus.away = 10;
  expect(rest(true)).toBe(false);
  expect(rest(true)).toBe(true);
  expect(check(false, true, 800)).toBe(false);
});

test("stationary flight remains active until the automatic climb and landing finish", () => {
  const g = new Game();
  expect(g.inMotion).toBe(false);
  g.toggleFlight();
  expect(g.inMotion).toBe(true);
  for (let i = 0; i < 300; i++) g.tick(1 / 60, 0, 0, false, false);
  expect(g.flying).toBe(true);
  expect(g.inMotion).toBe(false);
  g.toggleFlight();
  expect(g.inMotion).toBe(true);
  for (let i = 0; i < 600; i++) g.tick(1 / 60, 0, 0, false, false);
  expect(g.flying).toBe(false);
  expect(g.inMotion).toBe(false);
});

test("only a traffic simulation step samples collision footprints", () => {
  const fleet = new Fleet([]);
  let samples = 0;
  const obstacles = () => {
    samples++;
    return [];
  };
  for (let i = 0; i < 5; i++) fleet.advance(0.016, obstacles);
  expect(samples).toBe(0);
  fleet.advance(0.021, obstacles);
  expect(samples).toBe(1);
  fleet.advance(0.036, obstacles);
  expect(samples).toBe(1);
  expect(fleet.fraction).toBeCloseTo(0.37);
});
