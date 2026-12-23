import { expect, test } from "bun:test";
import { cityFrames, viewChanged } from "../src/frames";

function clock() {
  let now = 0,
    next = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, { at: number; callback: () => void }>();
  function advance(ms: number) {
    now += ms;
    for (const [id, { at, callback }] of [...timers]) {
      if (now < at) continue;
      timers.delete(id);
      callback();
    }
    for (const [id, frame] of [...frames]) {
      frames.delete(id);
      frame(now);
    }
  }
  return {
    frames,
    timers,
    advance,
    now: () => now,
    request(callback: FrameRequestCallback) {
      frames.set(next, callback);
      return next++;
    },
    cancel: (id: number) => frames.delete(id),
    delay(callback: () => void, ms: number) {
      timers.set(next, { at: now + ms, callback });
      return next++;
    },
    clear: (id: number) => timers.delete(id),
  };
}

test("a static city has no animation callbacks or timers and coalesces input and model arrivals", () => {
  const time = clock();
  const elapsed: number[] = [];
  const frames = cityFrames((_now, dt) => {
    elapsed.push(dt);
    frames.wake(); // a district was installed synchronously before the draw
    return false;
  }, time);
  frames.wake();
  expect(time.frames.size).toBe(0);
  frames.resume();
  frames.resume();
  frames.wake();
  expect(time.frames.size).toBe(1);
  time.advance(16);
  expect(time.frames.size).toBe(0);
  expect(time.timers.size).toBe(0);
  time.advance(60000);
  frames.wake();
  frames.wake();
  time.advance(8);
  expect(elapsed).toEqual([0.016, 0.008]);
  expect(time.frames.size).toBe(0);
});

test("held input and coasting keep their timing across refresh rates and sleep after release", () => {
  for (const hz of [30, 60, 90, 120, 144]) {
    const time = clock();
    let held = true,
      coast = 3,
      count = 0,
      distance = 0,
      last = 0;
    const frames = cityFrames((now, dt) => {
      if (held) {
        distance += dt * 2.53;
        last = now;
        count++;
      }
      return held || --coast > 0;
    }, time);
    frames.resume();
    for (let i = 0; i < hz; i++) time.advance(1000 / hz);
    expect(count).toBe(Math.min(hz, 60));
    expect(last).toBeGreaterThan(1000 - 1000 / 60 - 1);
    expect(distance).toBeCloseTo((2.53 * last) / 1000, 8);
    held = false;
    for (let i = 0; i < hz && time.frames.size; i++) {
      expect(time.frames.size).toBe(1);
      time.advance(1000 / hz);
    }
    expect(coast).toBe(0);
    expect(time.frames.size).toBe(0);
  }
});

test("a dialog or page hide cancels motion and retries, then skips background time", () => {
  const time = clock();
  const elapsed: number[] = [];
  let moving = true;
  const frames = cityFrames((_now, dt) => {
    elapsed.push(dt);
    return moving;
  }, time);
  frames.resume();
  time.advance(16);
  time.advance(300);
  frames.retryAt(500);
  frames.pause();
  frames.wake();
  frames.retryAt(800);
  expect(time.frames.size).toBe(0);
  expect(time.timers.size).toBe(0);
  time.advance(70000);
  moving = false;
  frames.resume();
  frames.resume();
  time.advance(12);
  expect(elapsed).toEqual([0.016, 0.1, 0.012]);
  expect(time.frames.size).toBe(0);
  expect(time.timers.size).toBe(0);
});

test("independent retry deadlines wake a sleeping scene only when due", () => {
  const time = clock();
  const checks: number[] = [];
  const frames = cityFrames((now) => {
    checks.push(now);
    return false;
  }, time);
  frames.resume();
  time.advance(10);
  frames.retryAt(4500);
  frames.retryAt(700);
  frames.retryAt(700);
  expect(time.timers.size).toBe(1);
  time.advance(689);
  expect(checks).toEqual([10]);
  time.advance(1);
  frames.pause();
  time.advance(100);
  frames.resume();
  time.advance(10);
  expect(time.timers.size).toBe(1);
  time.advance(3690);
  expect(checks).toEqual([10, 700, 810, 4500]);
  expect(time.timers.size).toBe(0);
  expect(time.frames.size).toBe(0);
});

test("camera, crossing layer and player changes are visible even on adjacent frames", () => {
  const p = { x: 0, z: 0, yaw: 0, pitch: 0, under: undefined as true | undefined };
  const view = { aerial: false, yaw: 0, tilt: 0.68, radius: 42 };
  const changed = viewChanged(p, view);
  expect(changed()).toBe(false);
  for (const key of ["x", "z", "pitch", "yaw"] as const) {
    p[key]++;
    expect(changed()).toBe(true);
    expect(changed()).toBe(false);
  }
  p.under = true;
  expect(changed()).toBe(true);
  p.under = undefined;
  expect(changed()).toBe(true);
  view.aerial = true;
  expect(changed()).toBe(true);
  for (const key of ["yaw", "tilt", "radius"] as const) {
    view[key]++;
    expect(changed()).toBe(true);
    expect(changed()).toBe(false);
  }
});
