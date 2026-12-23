import { expect, test } from "bun:test";
import { controls } from "../src/controls";
import { cityFrames } from "../src/frames";

test("keys and the joystick wake once, stop at obstacles and resume on a new heading or survey", () => {
  const events = new EventTarget();
  const canvas = { setPointerCapture() {} } as unknown as HTMLCanvasElement;
  const knob = { style: { transform: "" } };
  const stick = {
    querySelector: () => knob,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setPointerCapture() {},
  } as unknown as HTMLElement;
  const globals = {
    window: events,
    addEventListener: events.addEventListener.bind(events),
    document: { querySelector: (id: string) => (id === "#stick" ? stick : {}) },
  };
  const original = new Map(
    Object.keys(globals).map(
      (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    ),
  );
  try {
    for (const [key, value] of Object.entries(globals))
      Object.defineProperty(globalThis, key, { configurable: true, value });

    let now = 0,
      blocked = false;
    let next: FrameRequestCallback | undefined;
    const pose = { x: 0, z: 0, yaw: 0 };
    const frames = cityFrames((_time, dt): boolean => input.tick(dt, () => false), {
      now: () => now,
      request(frame) {
        expect(next).toBeUndefined();
        next = frame;
        return 0;
      },
      cancel: () => {
        next = undefined;
      },
      delay: () => {
        throw Error("no retries expected");
      },
      clear: () => {},
    });
    const input = controls(
      canvas,
      pose,
      { active: () => true, menu() {}, aerial() {} },
      {
        maxRadius: 50,
        look(p, yaw) {
          p.yaw += yaw;
        },
        move(p, forward, side, distance) {
          if (blocked) return;
          p.z -= forward * distance;
          p.x += side * distance;
        },
      },
      frames.wake,
    );
    function advance(ms = 1000 / 60) {
      const frame = next;
      next = undefined;
      now += ms;
      if (!frame) throw Error("expected a frame");
      frame(now);
    }
    const key = (type: string, code: string) =>
      events.dispatchEvent(Object.assign(new Event(type), { code }));
    frames.resume();
    advance();
    expect(next).toBeUndefined();
    now += 60000;
    key("keydown", "KeyW");
    advance(0); // a frame timestamp can precede the input
    advance();
    expect(pose.z).toBeCloseTo(-2.53 / 60, 6);
    blocked = true;
    advance();
    expect(next).toBeUndefined();
    key("keydown", "KeyQ");
    advance();
    expect(pose.yaw).toBeLessThan(0);
    key("keyup", "KeyQ");
    advance();
    expect(next).toBeUndefined();
    blocked = false;
    frames.wake();
    advance();
    expect(pose.z).toBeCloseTo((-2 * 2.53) / 60, 6);
    key("keyup", "KeyW");
    advance();
    expect(next).toBeUndefined();

    const finger = { clientX: 95, clientY: 50, pointerId: 3 } as PointerEvent;
    stick.onpointerdown!(finger);
    advance();
    expect(pose.x).toBeGreaterThan(0);
    stick.onpointerup!(finger);
    advance();
    expect(next).toBeUndefined();
    expect(knob.style.transform).toBe("");

    input.view.aerial = true;
    input.view.radius = 8;
    key("keydown", "KeyW");
    advance();
    expect(next).toBeUndefined();
    input.reset();
    key("keydown", "KeyS");
    advance();
    expect(input.view.radius).toBeGreaterThan(8);
    input.reset();
    advance();
    expect(next).toBeUndefined();
  } finally {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
