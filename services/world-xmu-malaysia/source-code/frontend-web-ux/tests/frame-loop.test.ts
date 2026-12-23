import { expect, test } from "bun:test";
import { FrameLoop } from "../src/frame-loop";

function clock(install: (name: string, value: unknown) => void) {
  let now = 0;
  let alarm: { at: number; callback: () => void } | undefined;
  let frame: FrameRequestCallback | undefined;
  const win = Object.assign(new EventTarget(), {
    setTimeout(callback: () => void, delay: number) {
      expect(alarm).toBeUndefined();
      alarm = { at: now + delay, callback };
      return 1;
    },
    clearTimeout() {
      alarm = undefined;
    },
  });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  install("window", win);
  install("document", doc);
  install("performance", { now: () => now });
  install("requestAnimationFrame", (callback: FrameRequestCallback) => {
    expect(frame).toBeUndefined();
    frame = callback;
    return 1;
  });
  install("cancelAnimationFrame", () => {
    frame = undefined;
  });
  const updates: { dt: number; water: boolean }[] = [];
  let motion: "water" | "still" | "active" = "water";
  const loop = new FrameLoop((_, dt, water) => {
    updates.push({ dt, water });
    return motion;
  });
  loop.bind();
  loop.start();
  return {
    win,
    doc,
    updates,
    wake: loop.wake,
    set(next: typeof motion) {
      motion = next;
    },
    waiting: () => !!alarm,
    pending: () => !!frame,
    advance(ms: number, repaint = true) {
      now += ms;
      if (alarm && alarm.at <= now) {
        const timer = alarm;
        alarm = undefined;
        timer.callback();
      }
      const draw = frame;
      if (repaint && draw) {
        frame = undefined;
        draw(now);
        return 1;
      }
      return 0;
    },
  };
}

function withClock(check: (time: ReturnType<typeof clock>) => void) {
  const original = new Map<string, PropertyDescriptor | undefined>();
  try {
    check(
      clock((name, value) => {
        original.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
        Object.defineProperty(globalThis, name, { value, configurable: true });
      }),
    );
  } finally {
    for (const [name, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}

test("a stationary lake finishes its ripple frames then sleeps on any refresh rate", () => {
  for (const hz of [60, 120]) {
    withClock(({ advance, updates, pending, waiting, wake }) => {
      let callbacks = 0;
      for (let i = 0; i < hz; i++) callbacks += advance(1000 / hz);
      expect(callbacks).toBe(16);
      expect(updates.filter((frame) => frame.water)).toHaveLength(16);
      expect(updates.reduce((time, frame) => time + frame.dt, 0)).toBeCloseTo(0.8);
      expect(waiting()).toBe(false);
      expect(pending()).toBe(false);
      expect(advance(60000)).toBe(0);
      wake();
      advance(10);
      expect(updates.at(-1)).toEqual({ dt: 0.01, water: false });
      expect(waiting()).toBe(true);
    });
  }
});

test("input interrupts the water timer or a queued ripple, then the final frame rests", () => {
  for (const elapsed of [20, 44]) {
    withClock(({ advance, set, wake, updates, pending, waiting }) => {
      advance(elapsed, false);
      set("active");
      wake();
      wake();
      expect(pending()).toBe(true);
      expect(waiting()).toBe(false);
      advance(5);
      expect(updates.at(-1)).toEqual({ dt: (elapsed + 5) * 0.001, water: false });
      set("still");
      advance(16);
      expect(pending()).toBe(false);
      expect(advance(1000)).toBe(0);
    });
  }
});

test("holding movement on high refresh displays stays at 60 updates per second", () => {
  for (const hz of [60, 90, 120, 144]) {
    withClock(({ advance, set, wake, updates, pending }) => {
      set("active");
      wake();
      for (let i = 0; i < hz; i++) advance(1000 / hz);
      const moving = updates.slice(1);
      expect(moving.length).toBe(60);
      const elapsed = moving.reduce((sum, { dt }) => sum + dt, 0);
      expect(elapsed).toBeGreaterThan(0.982);
      expect(elapsed).toBeLessThanOrEqual(1.001);
      set("still");
      advance(17);
      expect(pending()).toBe(false);
    });
  }
});

test("camera drags on each refresh keep the wave clock moving", () => {
  withClock(({ advance, updates, wake }) => {
    for (let i = 0; i < 20; i++) {
      advance(16, false);
      wake();
      advance(0);
    }
    expect(updates.reduce((time, frame) => time + frame.dt, 0)).toBeCloseTo(0.32);
  });
});

test("visibility and page lifecycle cancel both kinds of work and reset the clock", () => {
  withClock(({ advance, set, wake, win, doc, pending, waiting, updates }) => {
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    wake();
    expect(waiting()).toBe(false);
    expect(advance(60000)).toBe(0);
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    advance(10);
    expect(updates.at(-1)).toEqual({ dt: 0.01, water: false });
    advance(44, false);
    expect(pending()).toBe(true);
    win.dispatchEvent(new Event("pagehide"));
    wake();
    expect(advance(60000)).toBe(0);
    set("still");
    win.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    advance(10);
    expect(updates.at(-1)).toEqual({ dt: 0.01, water: false });
    expect(pending()).toBe(false);
    expect(waiting()).toBe(false);
  });
});
