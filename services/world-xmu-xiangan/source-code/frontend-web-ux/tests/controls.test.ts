import { expect, test } from "bun:test";
import { BoxGeometry, Mesh, PerspectiveCamera } from "three";
import { setupPlay } from "../play";
import { SceneFrames } from "../scene-frames";
import { TourClock } from "../tour-clock";

function withControls(check: (controls: ReturnType<typeof harness>) => void) {
  const previous = new Map<string, PropertyDescriptor | undefined>();
  function install(name: string, value: unknown) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  try {
    check(harness(install));
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

function harness(install: (name: string, value: unknown) => void) {
  const win = new EventTarget();
  const canvas = Object.assign(new EventTarget(), { setPointerCapture() {} });
  const button = (id: string, key?: string) => ({
    id,
    dataset: { key },
    setPointerCapture() {},
    onclick() {},
    onpointerdown(_event: { pointerId: number }) {},
    onlostpointercapture(_event: { pointerId: number }) {},
  });
  const forward = button("forward", "KeyW"),
    car = button("car"),
    fly = button("fly");
  const start = button("start"),
    resume = button("resume");
  let writes = 0;
  const meter = {
    value: "",
    get textContent() {
      return this.value;
    },
    set textContent(text) {
      this.value = text;
      writes++;
    },
  };
  const panel = {
    querySelectorAll: () => [forward, car, fly],
    querySelector: (id: string) => (id === "#car" ? car : fly),
  };
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    body: { dataset: {}, classList: { add() {}, remove() {} } },
    querySelector: (id: string) =>
      id === "#play" ? panel : id === "#start" ? start : id === "#altimeter" ? meter : resume,
  });
  const storage = new Map<string, string>();
  let frame: FrameRequestCallback | undefined;
  let time = 0;
  install("performance", { now: () => time });
  install("window", win);
  install("document", doc);
  install("localStorage", {
    getItem: storage.get.bind(storage),
    setItem: storage.set.bind(storage),
  });
  install("requestAnimationFrame", (fn: FrameRequestCallback) => {
    expect(frame).toBeUndefined();
    frame = fn;
    return 1;
  });
  install("cancelAnimationFrame", () => {
    frame = undefined;
  });
  const camera = new PerspectiveCamera();
  const ground = new Mesh(new BoxGeometry(1000, 1, 1000));
  ground.position.y = -0.5;
  const noop = () => {};
  let draws = 0;
  const frames = new SceneFrames(() => draws++);
  const exit = setupPlay(ground, camera, {}, canvas, frames, noop, noop, {});
  start.onclick();
  return {
    ground,
    load: (mode: unknown, x = 10, z = 20) => {
      exit();
      storage.set("xmu-xiangan:route:v1", JSON.stringify({ x, z, mode, yaw: 0 }));
      resume.onclick();
    },
    forward,
    car,
    fly,
    win,
    doc,
    camera,
    exit,
    resume,
    saved: () => JSON.parse(storage.get("xmu-xiangan:route:v1") ?? "null"),
    frames,
    writes: () => writes,
    draws: () => draws,
    pending: () => frame !== undefined,
    tick: (elapsed = 50) => {
      const callback = frame;
      frame = undefined;
      time += elapsed;
      callback?.(time);
    },
    pointer: (type: string, pointerId: number, clientX: number) =>
      canvas.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY: 100 })),
  };
}

test("overview changes share one paint, including the last high-rate drag event", () => {
  withControls(({ frames, tick, draws, pending }) => {
    for (let i = 0; i < 8; i++) frames.request();
    tick();
    expect(draws()).toBe(2);
    frames.request();
    tick(8);
    frames.request();
    tick(8);
    tick(8);
    expect(draws()).toBe(2);
    tick(10);
    expect(draws()).toBe(3);
    expect(pending()).toBe(false);
    frames.request();
    frames.draw();
    expect(draws()).toBe(4);
    expect(pending()).toBe(false);
  });
});

test("walking covers five metres per second at 30, 60 and 120 Hz", () => {
  for (const hz of [30, 60, 120]) {
    withControls(({ forward, camera, tick, draws, pending }) => {
      const start = camera.position.z;
      forward.onpointerdown({ pointerId: 1 });
      for (let i = 0; i < hz; i++) tick(1000 / hz);
      // At key release the last displayed frame can be a fraction of
      // one presentation interval behind the end of the input.
      expect(Math.abs(start - camera.position.z - 5)).toBeLessThan(5 / 60);
      expect(draws() - 1).toBe(Math.min(hz, 60));
      forward.onlostpointercapture({ pointerId: 1 });
      tick();
      expect(pending()).toBe(false);
    });
  }
});

test("the 42 second tour reaches the endpoint within one presentation interval", () => {
  for (const hz of [30, 60, 120]) {
    withControls(({ frames, tick, draws, pending }) => {
      const clock = new TourClock();
      clock.resume(0);
      let ended = 0;
      function advance(now: number) {
        if (clock.advance(now) < 1) frames.animate(advance, 30);
        else ended = now;
        frames.draw();
      }
      advance(0);
      for (let i = 0; i < hz * 42 + hz / 30; i++) tick(1000 / hz);
      expect(ended).toBeGreaterThanOrEqual(42000);
      expect(ended).toBeLessThan(42034);
      expect(Math.abs(draws() - 2 - 42 * 30)).toBeLessThanOrEqual(1);
      expect(pending()).toBe(false);
    });
  }
});

test("late detail and player motion share one draw and the meter only changes by metre", () => {
  withControls(({ frames, forward, tick, draws, ground, writes }) => {
    ground.userData.elevation = () => 0;
    forward.onpointerdown({ pointerId: 1 });
    frames.request();
    tick();
    expect(draws()).toBe(2);
    tick();
    tick();
    expect(writes()).toBe(1);
  });
});

test("blocked movement sleeps and the next turn starts it again", () => {
  withControls(({ forward, ground, tick, camera, win, pending, draws }) => {
    ground.material.name = "51baba";
    forward.onpointerdown({ pointerId: 1 });
    tick(0);
    expect(pending()).toBe(true);
    tick();
    expect(draws()).toBe(1);
    expect(pending()).toBe(false);
    ground.material.name = "";
    win.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyD" }));
    tick();
    expect(camera.position.z).toBeLessThan(350);
    expect(draws()).toBe(2);
  });
});

test("hiding cancels flight easing and a pending texture repaint until return", () => {
  withControls(({ fly, frames, doc, win, tick, camera, pending, draws }) => {
    fly.onclick();
    tick();
    const height = camera.position.y;
    const before = draws();
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    win.dispatchEvent(new Event("pagehide"));
    frames.request();
    expect(pending()).toBe(false);
    tick(10000);
    expect(camera.position.y).toBe(height);
    expect(draws()).toBe(before);
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(pending()).toBe(false);
    win.dispatchEvent(new Event("pageshow"));
    tick(10);
    expect(camera.position.y).toBeCloseTo(height + (84 - height) * (1 - Math.exp(-0.05)));
    for (let i = 0; i < 60; i++) tick();
    expect(camera.position.y).toBe(84);
    expect(pending()).toBe(false);
  });
});

test("only the first canvas finger controls yaw while moving", () => {
  withControls(({ forward, pointer, tick, camera }) => {
    forward.onpointerdown({ pointerId: 1 });
    pointer("pointerdown", 2, 120);
    pointer("pointerdown", 3, 310);
    pointer("pointermove", 3, 270);
    pointer("lostpointercapture", 3, 270);
    pointer("pointermove", 2, 180);
    tick();
    expect(camera.rotation.y).toBeCloseTo(-0.3);
    expect(camera.position.z).toBeLessThan(350);
    forward.onlostpointercapture({ pointerId: 1 });
    const stopped = camera.position.clone();
    tick();
    expect(camera.position.x).toBe(stopped.x);
    expect(camera.position.z).toBe(stopped.z);
    expect(camera.position.y).toBeCloseTo(stopped.y, 10);
  });
});

test("releasing one finger keeps the other active until the page is hidden", () => {
  withControls(({ forward, doc, tick, camera, saved, pointer }) => {
    forward.onpointerdown({ pointerId: 1 });
    forward.onpointerdown({ pointerId: 2 });
    forward.onlostpointercapture({ pointerId: 1 });
    pointer("pointerdown", 3, 100);
    tick();
    const z = camera.position.z;
    expect(z).toBeLessThan(350);
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(saved().z).toBe(z);
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    pointer("pointermove", 3, 220);
    tick();
    expect(camera.position.z).toBe(z);
    expect(Math.abs(camera.rotation.y)).toBe(0);
  });
});

test("touch release preserves keyboard input and blur stops movement", () => {
  withControls(({ forward, win, tick, camera, saved }) => {
    win.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyW" }));
    forward.onpointerdown({ pointerId: 1 });
    forward.onlostpointercapture({ pointerId: 1 });
    tick();
    const z = camera.position.z;
    expect(z).toBeLessThan(350);
    win.dispatchEvent(new Event("blur"));
    tick();
    expect(camera.position.z).toBe(z);
    expect(saved().z).toBe(z);
  });
});

test("mode buttons save immediately and restored driving starts at driver height", () => {
  withControls(({ car, fly, saved, exit, resume, camera }) => {
    fly.onclick();
    expect(saved().mode).toBe("fly");
    fly.onclick();
    expect(saved().mode).toBe("walk");
    car.onclick();
    expect(saved().mode).toBe("car");
    exit();
    resume.onclick();
    expect(camera.position.y).toBeCloseTo(1.55);
  });
});

test("invalid modes and positions outside movement bounds fall back to the south gate", () => {
  withControls(({ load, camera }) => {
    load("fly", -1000, -900);
    expect(camera.position.x).toBe(-1000);
    load(["fly"]);
    expect(camera.position.x).toBe(-50);
    for (const [x, z] of [
      [-1231, 0],
      [806, 0],
      [10, 511],
      [10, -1280],
    ]) {
      load("fly", x, z);
      expect(camera.position.toArray()).toEqual([-50, 1.9, 350]);
    }
  });
});

test("over water only flight can resume, and rejected landings keep the flight active", () => {
  withControls(({ load, ground, camera, fly, car, tick }) => {
    ground.material.name = "51baba";
    load("walk");
    expect(camera.position.x).toBe(-50);
    load("fly");
    fly.onclick();
    car.onclick();
    tick();
    expect(camera.position.toArray()).toEqual([10, 84, 20]);
  });
});

test("library roof allows walking but rejects driving on landing and resume", () => {
  withControls(({ load, ground, camera, fly, car, saved, tick }) => {
    ground.name = "XA02_Library";
    ground.position.y = 40.5;
    ground.updateMatrixWorld();
    load("car");
    expect(camera.position.x).toBe(-50);
    load("fly");
    car.onclick();
    tick();
    expect(camera.position.y).toBe(84);
    fly.onclick();
    expect(saved().mode).toBe("walk");
    load("walk");
    expect(camera.position.toArray()).toEqual([10, 42.9, 20]);
  });
});

test("idle frames skip drawing but quick look gestures and altitude transitions render", () => {
  withControls(({ draws, tick, pointer, fly, camera }) => {
    expect(draws()).toBe(1);
    tick();
    expect(draws()).toBe(1);
    pointer("pointerdown", 1, 100);
    pointer("pointermove", 1, 130);
    pointer("lostpointercapture", 1, 130);
    tick();
    expect(draws()).toBe(2);
    tick();
    expect(draws()).toBe(2);
    fly.onclick();
    for (let i = 0; i < 60; i++) tick();
    expect(camera.position.y).toBe(84);
    const settled = draws();
    tick();
    expect(draws()).toBe(settled);
  });
});

test("opposing keys sleep until release and exit cancels pending movement", () => {
  withControls(({ win, pending, tick, camera, exit }) => {
    const key = (type: string, code: string) =>
      win.dispatchEvent(Object.assign(new Event(type), { code }));
    expect(pending()).toBe(false);
    key("keydown", "KeyW");
    key("keydown", "KeyS");
    tick();
    expect(pending()).toBe(false);
    key("keyup", "KeyS");
    expect(pending()).toBe(true);
    tick();
    expect(camera.position.z).toBeLessThan(350);
    expect(pending()).toBe(true);
    exit();
    expect(pending()).toBe(false);
  });
});

test("turning and flight skip terrain queries until a landing is requested", () => {
  withControls(({ ground, win, forward, camera, fly, tick, load }) => {
    const raycast = ground.raycast.bind(ground);
    let queries = 0;
    ground.raycast = (ray, hits) => {
      queries++;
      raycast(ray, hits);
    };
    win.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyD" }));
    tick();
    expect(camera.rotation.y).toBeLessThan(0);
    expect(queries).toBe(0);
    load("fly");
    forward.onpointerdown({ pointerId: 1 });
    tick();
    forward.onlostpointercapture({ pointerId: 1 });
    expect(camera.position.z).toBeLessThan(20);
    expect(queries).toBe(0);
    ground.position.y = 0.5;
    ground.updateMatrixWorld();
    fly.onclick();
    for (let i = 0; i < 60; i++) tick();
    expect(queries).toBe(1);
    expect(camera.position.y).toBeCloseTo(2.9);
    forward.onpointerdown({ pointerId: 2 });
    tick();
    expect(queries).toBe(2);
  });
});
