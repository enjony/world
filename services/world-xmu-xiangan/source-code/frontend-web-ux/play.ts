import { fixture } from "./obstacles";
import { onStairs } from "./south-axis";
import type { SceneFrames } from "./scene-frames";
import * as T from "three";
import { surface } from "./ground";
import {
  approach,
  bearing,
  distance,
  getSaved,
  inside,
  modes as labels,
  saveKey as key,
  spawn,
  type Mode,
  type Place,
  type Point,
  type Pose,
} from "./places";
import { hallFloor, indoors, atDoor, foyerFloor } from "./entrance-floor";
export { surface };

export type Motion = {
  pose: Pose;
  eye: number;
  pitch: number;
  heading: number;
  jump: number;
  speed: number;
  step: number;
  steering: number;
  dt: number;
  time: number;
  doors: number;
  interior: boolean;
  grounded: boolean;
};
export type Interface = {
  frame: (motion: Motion) => boolean;
  action: (code: string) => void;
  aim: (pose: Pose, manual: boolean) => { target?: Point; cruise?: number } | undefined;
  alert: (text: string) => void;
  rate: () => 30 | 60;
  paused: (value: boolean) => void;
  passenger: () => boolean;
};
const bindings: Record<string, string> = {
  ArrowRight: "KeyD",
  ArrowLeft: "KeyA",
  ArrowUp: "KeyW",
  ArrowDown: "KeyS",
};
const directions = ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "Space", "KeyQ"];
export function setupPlay(
  model: T.Object3D,
  camera: T.PerspectiveCamera,
  controls: { enabled?: boolean },
  canvas: HTMLCanvasElement,
  frames: SceneFrames,
  stop: () => void,
  focus: (n: number) => void,
  status: HTMLElement,
  ui?: Interface,
) {
  const base: (x: number, z: number) => number = model.userData.elevation ?? (() => 0);
  let sample: ReturnType<typeof surface> | undefined;
  const mesh = () => (sample ??= surface(model));
  // The shallow courtyard pool still has a measured surface for rendering,
  // but its rim is the limit of a walk, ride, or flight landing.
  const pool = model.getObjectByName("XA02_Dewang")?.position;
  const ground = (x: number, z: number) => (pool && fixture(x, z, pool) ? null : mesh()(x, z));
  const panel = document.querySelector<HTMLElement>("#play")!;
  const meter = document.querySelector<HTMLElement>("#altimeter")!;
  const start = document.querySelector<HTMLButtonElement>("#start")!,
    resume = document.querySelector<HTMLButtonElement>("#resume")!;
  let arrived = false;
  const keys = new Set<string>(),
    pointers = new Map<number, string>();
  let drag: PointerEvent | null = null,
    stick: number | undefined,
    turnAxis = 0,
    pushAxis = 0,
    dragged = false;
  let p: Pose = { ...spawn },
    active = false,
    paused = false,
    dirty = false,
    needsDraw = false,
    altitude = 0,
    pitch = 0,
    heading = 0,
    last = 0;
  let groundHeight: number | null = null,
    velocity = 0,
    jump = 0,
    vertical = 0,
    doors = 0,
    open = false,
    interior = false;
  const rate = () => ui?.rate() ?? 60;
  function alert(text: string) {
    if (ui) ui.alert(text);
    else status.textContent = text;
  }
  function pressed(code: string) {
    if (keys.has(code)) return true;
    for (const v of pointers.values()) if (v === code) return true;
    return false;
  }
  function save() {
    if (!active || !dirty) return;
    try {
      localStorage.setItem(key, JSON.stringify({ ...p, pitch }));
      resume.hidden = false;
      dirty = false;
    } catch {
      alert("浏览器未允许保存位置");
    }
  }
  function wake() {
    if (!active || paused || !frames.visible || frames.animating) return;
    last = performance.now();
    frames.animate(tick, rate());
  }
  function redraw() {
    needsDraw = true;
    wake();
  }
  function resetInput() {
    arrived = false;
    keys.clear();
    pointers.clear();
    drag = null;
    stick = undefined;
    turnAxis = pushAxis = velocity = 0;
    if (ui) document.getElementById("stick")!.style.transform = "";
    save();
  }
  function roof(x: number, z: number) {
    const ray = new T.Raycaster(new T.Vector3(x, 140, z), new T.Vector3(0, -1, 0));
    const name = ray.intersectObject(model, true)[0]?.object.name || "";
    return /^(Building|XA02|XA04|XA0[6-9]|XA1[0126]|Xuewu|Wenxuan|Kunluan)/.test(name);
  }
  function canLand(mode: Mode, x: number, z: number, h: number | null) {
    if (mode === "fly") return true;
    if ((mode === "car" || mode === "bike") && onStairs(x, z)) return false;
    return h != null && (h <= base(x, z) + 1.6 || (mode === "walk" && roof(x, z)));
  }
  function walkable(x: number, z: number) {
    const h = ground(x, z);
    return h != null && Math.abs(h - base(x, z)) < 1.6;
  }
  function read() {
    const s = getSaved();
    if (
      s?.mode === "walk" &&
      hallFloor(s.x, s.z, true) === foyerFloor &&
      indoors(s) &&
      model.getObjectByName("XA02_Dewang")
    )
      return s;
    if (s && canLand(s.mode, s.x, s.z, s.mode === "fly" ? null : ground(s.x, s.z))) return s;
  }
  resume.hidden = !read();
  function exit() {
    if (!active) return;
    resetInput();
    active = false;
    paused = false;
    frames.cancel();
    panel.hidden = true;
    document.body.classList.remove("playing");
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    camera.fov = 44;
  }
  function show() {
    document.body.dataset.mode = p.mode;
    if (!ui) {
      status.textContent = labels[p.mode];
      panel.querySelector("#car")!.textContent = p.mode === "car" ? "下车 E" : "驾驶 E";
      panel.querySelector("#fly")!.textContent = p.mode === "fly" ? "降落 F" : "飞行 F";
    } else ui.action("mode");
  }
  function change(mode: Mode) {
    if (interior || (atDoor(p) && mode === "fly") || jump > 0) {
      alert("请先走到门外的空地");
      return;
    }
    const height = mode === "fly" ? null : ground(p.x, p.z);
    if (!canLand(mode, p.x, p.z, height)) {
      alert(mode === "walk" ? "这里无法降落，请移到楼顶或空地" : "请先移到平坦的陆地上");
      return;
    }
    groundHeight = height;
    velocity = 0;
    pitch = mode === "fly" ? -0.5 : 0;
    if (mode === "fly") p.height = 84;
    else delete p.height;
    p.mode = mode;
    heading = p.yaw;
    dirty = true;
    show();
    save();
    redraw();
  }
  function leap() {
    if (p.mode !== "walk" || jump > 0 || vertical > 0) return;
    vertical = 5.9;
    ui?.action("jumped");
    redraw();
  }
  function command(id: string) {
    if (!active || paused) return;
    if (id === "map") {
      focus(0);
      return;
    }
    if (id === "door" && atDoor(p) && p.mode === "walk") {
      open = true;
      redraw();
      return;
    }
    if (id === "jump") {
      leap();
      return;
    }
    if (id === "fly" || id === "bike" || id === "car") {
      if (ui?.passenger()) {
        alert("请先下观光车");
        return;
      }
      change(p.mode === id ? "walk" : id);
      return;
    }
    ui?.action(id);
  }
  const eyeHeight = () => (p.mode === "car" ? 1.55 : p.mode === "bike" ? 1.68 : 1.9);
  function cameraHeight(h: number | null) {
    if (p.mode !== "fly") return (h ?? 0) + eyeHeight();
    const floor = base(p.x, p.z),
      height = p.height ?? 84;
    return height >= 65
      ? floor + height
      : Math.max(floor + height, (ground(p.x, p.z) ?? floor) + 3.6);
  }
  function tick(now: number) {
    if (!active || paused) return;
    const dt = T.MathUtils.clamp((now - last) / 1000, 0, 0.08);
    last = now;
    const axis = (a: string, b: string) => Number(pressed(a)) - Number(pressed(b));
    const turn = axis("KeyD", "KeyA") || turnAxis;
    let throttle = axis("KeyW", "KeyS") || pushAxis;
    if (arrived) {
      if (throttle > 0) throttle = 0;
      else arrived = false;
    }
    const lift = p.mode === "fly" ? axis("Space", "KeyQ") : 0;
    const running = pressed("ShiftLeft") || pressed("ShiftRight") || Math.abs(pushAxis) > 0.9;
    const assist = ui?.aim(p, !!turn || throttle < 0);
    let aligning = false;
    if (assist?.target && (throttle > 0 || assist.cruise)) {
      const angle = bearing(p, assist.target),
        delta = Math.atan2(Math.sin(angle - p.yaw), Math.cos(angle - p.yaw));
      p.yaw += T.MathUtils.clamp(delta, -dt * 3.4, dt * 3.4);
      if (Math.abs(delta) > 0.002) dirty = needsDraw = true;
      // Continue a turn even when the first-person camera has no avatar
      // animation. Wait for alignment before taking a tight corner.
      aligning = Math.abs(delta) > Math.max(0.08, dt * 3.4);
      heading = p.yaw;
      throttle = aligning ? 0 : 1;
    }
    const stride =
      p.mode === "walk"
        ? running
          ? 8
          : 5
        : p.mode === "bike"
          ? running
            ? 14
            : 10
          : p.mode === "car"
            ? 20
            : 43;
    const brake = (p.mode === "car" || p.mode === "bike") && pressed("Space") && !ui?.passenger();
    const previousSpeed = velocity;
    const goal = brake ? 0 : (assist?.cruise ?? stride) * throttle;
    if (assist?.cruise !== undefined || p.mode === "walk" || p.mode === "fly") velocity = goal;
    else {
      const step = dt * (brake ? 38 : !goal ? 16 : p.mode === "bike" ? 12 : 14);
      velocity += T.MathUtils.clamp(goal - velocity, -step, step);
    }
    if (velocity === 0 && previousSpeed !== 0 && (p.mode === "bike" || p.mode === "car"))
      needsDraw = true;
    const anim = jump > 0 || vertical > 0 || Math.abs(doors - Number(open)) > 0.0001;
    if (!turn && !velocity && !lift && !needsDraw && !anim && !aligning && !assist?.cruise) {
      save();
      if ((throttle || assist?.target) && !dt) frames.animate(tick, rate());
      return;
    }
    p.yaw += (assist?.cruise === undefined ? turn : 0) * dt * (p.mode === "car" ? 1.12 : 1.55);
    if (lift) {
      const prev = p.height ?? 84;
      p.height = T.MathUtils.clamp(prev + lift * dt * 31, 8, 220);
      if (p.height !== prev) dirty = needsDraw = true;
    }
    const d = velocity * dt;
    const steps = Math.ceil(Math.abs(d) / 0.45);
    let moved = 0,
      h = groundHeight;
    for (let i = 0; i < steps; i++) {
      const step = d / steps;
      if (p.mode === "fly" && altitude < base(p.x, p.z) + Math.min(p.height ?? 84, 9) - 1) break;
      const x = p.x + Math.sin(p.yaw) * step,
        z = p.z - Math.cos(p.yaw) * step;
      if (!inside(x, z)) break;
      if ((p.mode === "car" || p.mode === "bike") && onStairs(x, z)) {
        if (!stairsWarning) alert("前方是台阶，请下车步行");
        stairsWarning = true;
        break;
      }
      stairsWarning = false;
      if (p.mode !== "fly") {
        const entry =
          p.mode === "walk" && h != null && h < foyerFloor + 3 && model.userData.foyer
            ? hallFloor(x, z, doors > 0.96)
            : undefined;
        const next = entry === undefined ? ground(x, z) : entry;
        if (next == null || h == null || Math.abs(h - next) > 1.1) break;
        h = next;
      } else if ((p.height ?? 84) < 65 && altitude < (ground(x, z) ?? 0) + 2.4) break;
      p.x = x;
      p.z = z;
      moved += step;
    }
    if (d && !moved) {
      velocity = 0;
      if (previousSpeed !== 0 && (p.mode === "bike" || p.mode === "car")) needsDraw = true;
    }
    if (!turn && !moved && !needsDraw && !anim && !aligning && !assist?.cruise) {
      save();
      if (!dt && throttle) frames.animate(tick, rate());
      return;
    }
    if (moved || turn) {
      dirty = true;
      heading = p.yaw;
    }
    groundHeight = h;
    interior =
      !!model.userData.foyer && p.mode === "walk" && h != null && h < foyerFloor + 2 && indoors(p);
    if (open && !interior && !atDoor(p)) open = false;
    doors = T.MathUtils.clamp(doors + (open ? 1 : -1) * dt * 1.8, 0, 1);
    if (jump || vertical) {
      jump = Math.max(0, jump + vertical * dt - 6.9 * dt * dt);
      vertical = jump > 0 ? vertical - 13.8 * dt : 0;
    }
    const target = cameraHeight(h);
    altitude = T.MathUtils.lerp(altitude, target, 1 - Math.exp(-dt * 5));
    if (Math.abs(target - altitude) < 0.001) altitude = target;
    needsDraw = altitude !== target || jump > 0 || doors !== Number(open);
    camera.position.set(p.x, altitude + jump, p.z);
    camera.rotation.set(pitch, -p.yaw, 0, "YXZ");
    if (meter && model.userData.elevation) {
      const text =
        "地面海拔约 " +
        Math.round(base(p.x, p.z)) +
        " 米" +
        (p.mode === "car" || p.mode === "bike"
          ? " · " + Math.round(3.6 * Math.abs(velocity)) + " km/h"
          : "") +
        (p.mode === "fly"
          ? " · 离地 " + Math.max(0, Math.round(altitude - base(p.x, p.z))) + " 米"
          : "");
      if (meter.textContent !== text) meter.textContent = text;
    }
    if (ui) {
      const more = ui.frame({
        pose: p,
        eye: altitude + jump,
        pitch,
        heading,
        jump,
        speed: dt ? moved / dt : 0,
        step: moved,
        steering: turn,
        dt,
        time: now / 1000,
        doors,
        interior,
        grounded: p.mode !== "fly" && Math.abs(altitude - target) < 0.65 && !jump,
      });
      needsDraw = needsDraw || more;
    }
    frames.draw();
    if ((now - lastSaved > 1400 || (!turn && !velocity && !lift)) && dirty) {
      save();
      lastSaved = now;
    }
    if (turn || velocity || lift || needsDraw || aligning || assist?.cruise)
      frames.animate(tick, rate());
  }
  let lastSaved = 0,
    stairsWarning = false;
  function enter(s: Pose, remember = false) {
    stop();
    arrived = false;
    active = true;
    paused = false;
    stairsWarning = false;
    controls.enabled = false;
    panel.hidden = false;
    document.body.classList.add("playing");
    p = { ...s };
    pitch = s.pitch ?? (s.mode === "fly" ? -0.5 : 0);
    heading = s.yaw;
    interior =
      !!model.userData.foyer &&
      s.mode === "walk" &&
      indoors(s) &&
      hallFloor(s.x, s.z, true) === foyerFloor;
    open = interior;
    doors = Number(open);
    jump = vertical = velocity = 0;
    groundHeight = p.mode === "fly" ? null : interior ? foyerFloor : ground(p.x, p.z);
    altitude = cameraHeight(groundHeight);
    camera.fov = 70;
    last = lastSaved = performance.now();
    dirty = remember;
    show();
    needsDraw = true;
    tick(last);
    save();
  }
  if (!ui) {
    start.onclick = () => enter(spawn);
    resume.onclick = () => enter(read() ?? spawn);
  }
  const commands: Record<string, string> = {
    Escape: "map",
    KeyM: "map",
    KeyE: "car",
    KeyB: "bike",
    KeyF: "fly",
    KeyV: "view",
    KeyC: "center",
    KeyH: "pause",
    Slash: "pause",
    KeyT: "light",
    KeyP: "photo",
    KeyG: "bearing",
    KeyR: "door",
    KeyJ: "progress",
  };
  window.addEventListener("keydown", (e) => {
    // A cached scene can finish switching between window listeners on one
    // keydown. Never claim M or Escape again in the newly active scene.
    if (e.defaultPrevented || !active || paused || e.altKey || e.ctrlKey || e.metaKey) return;
    const code = bindings[e.code] ?? e.code;
    if (directions.includes(code)) {
      e.preventDefault();
      if (e.repeat) return;
      keys.add(code);
      if (code === "Space") leap();
      wake();
    } else if (commands[code] && !e.repeat) {
      if (code === "Escape" && document.pointerLockElement === canvas) return;
      e.preventDefault();
      command(commands[code]);
    }
  });
  window.addEventListener("keyup", (e) => {
    if (keys.delete(bindings[e.code] ?? e.code)) {
      if (!pressed("KeyW")) arrived = false;
      redraw();
    }
    save();
  });
  function suspend() {
    resetInput();
    if (active) {
      paused = true;
      frames.cancel();
      ui?.paused(true);
    }
  }
  function resumeMotion() {
    if (active && !document.hidden && !(ui && document.querySelector("dialog[open]"))) {
      paused = false;
      ui?.paused(false);
      if (needsDraw || ui) redraw();
    }
  }
  window.addEventListener("blur", () => {
    resetInput();
    if (ui) redraw();
  });
  window.addEventListener("pagehide", suspend);
  window.addEventListener("xa-pause", suspend);
  window.addEventListener("xa-resume", resumeMotion);
  window.addEventListener("pageshow", resumeMotion);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? suspend() : resumeMotion(),
  );
  for (const b of panel.querySelectorAll("button")) {
    const code = b.dataset.key;
    if (!code) {
      b.onclick = () => command(b.id);
      continue;
    }
    if (ui && b.closest("#pad")) continue;
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, code);
      wake();
    };
    b.onlostpointercapture = (e) => {
      if (pointers.delete(e.pointerId)) {
        if (ui) redraw();
        else wake();
      }
      save();
    };
  }
  if (ui) {
    const pad = document.getElementById("pad")!,
      knob = document.getElementById("stick")!;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== stick) return;
      const rect = pad.getBoundingClientRect(),
        dx = e.clientX - rect.left - rect.width / 2,
        dy = e.clientY - rect.top - rect.height / 2;
      const radius = rect.width * 0.32,
        max = Math.max(radius, Math.hypot(dx, dy));
      const x = dx / max,
        y = dy / max;
      turnAxis = Math.abs(x) > 0.14 ? x : 0;
      pushAxis = Math.abs(y) > 0.14 ? -y : 0;
      knob.style.transform = "translate(" + x * radius + "px," + y * radius + "px)";
      redraw();
    };
    pad.onpointerdown = (e) => {
      if (stick === undefined) {
        stick = e.pointerId;
        pad.setPointerCapture(e.pointerId);
        move(e);
      }
    };
    pad.onpointermove = move;
    pad.onlostpointercapture = (e) => {
      if (stick === e.pointerId) {
        stick = undefined;
        turnAxis = pushAxis = 0;
        arrived = false;
        knob.style.transform = "";
        redraw();
        save();
      }
    };
  }
  function look(x: number, y: number) {
    if (!x && !y) return;
    p.yaw += x * 0.005;
    pitch = T.MathUtils.clamp(pitch - y * 0.005, -1.42, 1.22);
    dirty = true;
    ui?.action("manual");
    redraw();
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (active && !paused && !drag && document.pointerLockElement !== canvas) {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
      dragged = false;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || paused || drag?.pointerId !== e.pointerId) return;
    look(e.clientX - drag.clientX, e.clientY - drag.clientY);
    dragged = true;
    drag = e;
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    if (drag?.pointerId === e.pointerId) {
      drag = null;
      save();
    }
  });
  if (ui) {
    canvas.addEventListener("click", (e) => {
      if (
        !active ||
        paused ||
        dragged ||
        e.pointerType !== "mouse" ||
        !canvas.requestPointerLock ||
        document.pointerLockElement
      )
        return;
      try {
        canvas.requestPointerLock()?.catch(() => alert("可直接拖动画面环顾"));
      } catch {
        alert("可直接拖动画面环顾");
      }
    });
    document.addEventListener("mousemove", (e) => {
      if (active && !paused && document.pointerLockElement === canvas)
        look(e.movementX * 0.55, e.movementY * 0.55);
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement) resetInput();
    });
  }
  return Object.assign(exit, {
    start: () => enter(spawn, true),
    resume: () => enter(read() ?? spawn),
    enter,
    walkable,
    ground,
    redraw,
    command,
    halt: () => {
      arrived = true;
      velocity = 0;
      redraw();
    },
    snapshot: () => ({ ...p, pitch }),
    pose: () => p,
    getHeading: () => heading,
    clearance: (start: T.Vector3, end: T.Vector3) => mesh().clearance(start, end),
    face: (angle: number, tilt = 0) => {
      p.yaw = heading = angle;
      pitch = p.mode === "fly" ? -0.5 : tilt;
      dirty = true;
      redraw();
      save();
    },
    place: (place: Place) => {
      const to = approach(place, walkable);
      if (!to) {
        alert("附近没有安全落点，已切换至飞行");
        enter({ x: place.x, z: place.z, yaw: 0, mode: "fly" }, true);
        return;
      }
      const yaw = distance(place, to) < 1 ? 0 : bearing(to, place);
      // A curated view is valid only on the checked approach, never on a
      // fallback point beyond another face of the building.
      const framing = to === place.landing ? place.framing : undefined;
      enter({ ...to, yaw, ...framing, mode: "walk" }, true);
    },
    visit(x: number, z: number) {
      enter({ x, z: Math.min(509, z + 54), yaw: 0, mode: "fly" }, true);
    },
  });
}
