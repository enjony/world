type Menu = { menu(): void; aerial(): void; active(): boolean };
type Navigation<Pose> = {
  maxRadius: number;
  move(p: Pose, forward: number, side: number, distance: number): void;
  look(p: Pose, yaw: number, pitch: number): void;
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function controls<Pose extends { x: number; z: number }>(
  canvas: HTMLCanvasElement,
  p: Pose,
  { menu, aerial, active }: Menu,
  { move, look, maxRadius }: Navigation<Pose>,
  wake: () => void,
) {
  const keys = new Set<string>();
  const actions: Record<string, string> = {
    KeyB: "bike",
    KeyF: "flight",
    KeyC: "center",
    KeyP: "pause",
    KeyN: "hour",
  };
  let eDown = 0;
  const stick = document.querySelector<HTMLElement>("#stick")!,
    knob = stick.querySelector("i")!;
  const jog = document.querySelector<HTMLButtonElement>("#fast")!;
  let x = 0,
    y = 0,
    run = false,
    joystick: number | undefined;
  const touches = new Map<number, [number, number]>();
  const view = { aerial: false, yaw: 0, tilt: 0.67, radius: 39 };
  const zoom = (v: number) => {
    view.radius = clamp(v, 8, maxRadius);
  };
  const reset = () => {
    keys.clear();
    eDown = 0;
    touches.clear();
    x = y = 0;
    joystick = undefined;
    knob.style.transform = "";
  };
  function key(e: KeyboardEvent) {
    if (!active() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.repeat && (e.code === "Enter" || e.code === "Space")) {
      e.preventDefault();
      return;
    }
    const action = actions[e.code];
    if (action) {
      e.preventDefault();
      if (!e.repeat) document.getElementById(action)?.click();
      return;
    }
    if (e.code === "KeyM") {
      if (!e.repeat) menu();
      return;
    }
    if (e.code === "KeyV") {
      if (!e.repeat) aerial();
      return;
    }
    if (e.code === "Escape") {
      e.preventDefault();
      if (e.repeat) return;
      if (view.aerial) aerial();
      else document.getElementById("pause")?.click();
      return;
    }
    if (!/^(Key[WASDQE]|Shift(Left|Right)|Arrow(Up|Down|Right|Left))$/.test(e.code)) return;
    e.preventDefault();
    if (e.code === "KeyE" && !keys.has("KeyE")) eDown = performance.now();
    if (keys.has(e.code)) return;
    keys.add(e.code);
    wake();
  }
  addEventListener("keydown", key);
  window.addEventListener("keyup", (e) => {
    const wasDown = keys.delete(e.code);
    if (wasDown) wake();
    // A tap uses the car shortcut from Siming. Holding E preserves the
    // two cities' original Q/E keyboard look controls, including offline.
    if (e.code === "KeyE" && wasDown && active() && !view.aerial && performance.now() - eDown < 165)
      document.getElementById("car")?.click();
  });
  function interval() {
    const a = Array.from(touches.values());
    return a.length === 2 ? Math.hypot(a[0]![0] - a[1]![0], a[0]![1] - a[1]![1]) : 0;
  }
  canvas.onpointerdown = (e) => {
    if (!active() || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = (e) => {
    const a = touches.get(e.pointerId);
    if (!active() || !a) return;
    const dx = e.clientX - a[0],
      dy = e.clientY - a[1],
      before = interval();
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (view.aerial) {
      if (before > 2 && interval() > 2) zoom((view.radius * before) / interval());
      else {
        view.yaw -= dx * 0.006;
        view.tilt = clamp(view.tilt + dy * 0.006, 0.18, 1.545);
      }
    } else look(p, -dx * 0.0044, dy * 0.0044);
    wake();
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => {
        touches.delete((e as PointerEvent).pointerId);
      };
  canvas.onwheel = (e) => {
    if (view.aerial && active()) {
      e.preventDefault();
      const radius = view.radius;
      zoom(view.radius * Math.exp(e.deltaY * 0.0012));
      if (radius !== view.radius) wake();
    }
  };
  function drag(e: PointerEvent) {
    const r = stick.getBoundingClientRect();
    const a = e.clientX - r.left - r.width / 2,
      b = e.clientY - r.top - r.height / 2;
    const m = Math.max(Math.hypot(a, b), r.width * 0.32);
    x = a / m;
    y = -b / m;
    knob.style.transform = "translate(" + x * 31 + "px," + -y * 31 + "px)";
    wake();
  }
  stick.onpointerdown = (e) => {
    if (joystick !== undefined || !active()) return;
    stick.setPointerCapture(e.pointerId);
    joystick = e.pointerId;
    drag(e);
  };
  stick.onpointermove = (e) => {
    if (e.pointerId === joystick) drag(e);
  };
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if ((e as PointerEvent).pointerId === joystick) {
          x = y = 0;
          joystick = undefined;
          knob.style.transform = "";
          wake();
        }
      };
  jog.onclick = () => {
    run = !run;
    jog.setAttribute("aria-pressed", String(run));
  };
  const held = (a: string, b?: string) => Number(keys.has(a) || (b !== undefined && keys.has(b)));
  function tick(
    dt: number,
    drive: (dt: number, forward: number, side: number, boost: boolean) => boolean,
  ) {
    const forward = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown") + y;
    const side = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + x;
    const waiting = keys.has("KeyE") && performance.now() - eDown < 165;
    const turn = (waiting ? 0 : held("KeyE")) - held("KeyQ");
    if (view.aerial) {
      view.yaw += dt * (side + turn);
      zoom(view.radius * Math.exp(-forward * dt));
      return (
        waiting ||
        !!(side + turn) ||
        (forward > 0 && view.radius > 8) ||
        (forward < 0 && view.radius < maxRadius)
      );
    }
    const boost = run || !!held("ShiftRight", "ShiftLeft");
    const beforeX = p.x,
      beforeZ = p.z;
    const driving = drive(dt, forward, side + turn, boost);
    if (!driving) {
      if (turn) look(p, turn * dt * 1.8, 0);
      if (forward || side) move(p, forward, side, dt * (boost ? 5.5 : 2.53));
    }
    // A stationary wall needs no more collision checks. Movement can resume
    // when the heading changes or the missing district arrives. A first frame
    // with a zero delta has not attempted a step yet.
    const turning = driving ? side + turn : turn;
    const walking = driving ? forward : forward || side;
    return waiting || !!turning || (!!walking && (!dt || p.x !== beforeX || p.z !== beforeZ));
  }
  return { reset, tick, view, zoom };
}
