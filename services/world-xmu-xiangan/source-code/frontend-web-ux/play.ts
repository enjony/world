import { onStairs } from "./south-axis";
import type { SceneFrames } from "./scene-frames";
import * as T from "three";

const key = "xmu-xiangan:route:v1";
const spawn = { x: -50, z: 350, yaw: 0, mode: "walk" };
const labels = { walk: "步行", car: "驾驶", fly: "飞行" };
export function surface(model) {
  model.updateMatrixWorld(true);
  // Index static triangles in XZ cells. Share the original vertex buffers and
  // preserve mesh and triangle order for equal-height intersections.
  const size = 32;
  const ready = new Map<string, T.Mesh[]>();
  const sources: { mesh: T.Mesh; bounds: T.Box3; groups?: Map<string, number[]> }[] = [];
  model.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.visualProxy) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    sources.push({ mesh, bounds: bounds.expandByScalar(1e-6) });
  });
  const point = new T.Vector3();
  const box = new T.Box3();
  function partition(mesh: T.Mesh) {
    const { index, attributes } = mesh.geometry;
    const count = index?.count ?? attributes.position.count;
    const groups = new Map<string, number[]>();
    for (let i = 0; i < count; i += 3) {
      box.makeEmpty();
      for (let j = i; j < i + 3; j++) {
        const vertex = index ? index.getX(j) : j;
        point.fromBufferAttribute(attributes.position, vertex).applyMatrix4(mesh.matrixWorld);
        box.expandByPoint(point);
      }
      box.expandByScalar(1e-6);
      for (let u = Math.floor(box.min.x / size); u <= Math.floor(box.max.x / size); u++) {
        for (let v = Math.floor(box.min.z / size); v <= Math.floor(box.max.z / size); v++) {
          const id = u + "," + v;
          if (!groups.has(id)) groups.set(id, []);
          const indices = groups.get(id)!;
          for (let j = i; j < i + 3; j++) indices.push(index ? index.getX(j) : j);
        }
      }
    }
    return groups;
  }
  // Only partition a mesh when a visited cell overlaps its world bounds.
  function candidatesFor(u: number, v: number) {
    const id = u + "," + v;
    const cached = ready.get(id);
    if (cached) return cached;
    const meshes: T.Mesh[] = [];
    for (const source of sources) {
      const { mesh, bounds } = source;
      if (
        bounds.max.x < u * size ||
        bounds.min.x >= (u + 1) * size ||
        bounds.max.z < v * size ||
        bounds.min.z >= (v + 1) * size
      )
        continue;
      const count = mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
      if (count <= 120) {
        meshes.push(mesh);
        continue;
      }
      source.groups ??= partition(mesh);
      const indices = source.groups.get(id);
      if (!indices) continue;
      source.groups.delete(id);
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", mesh.geometry.attributes.position);
      geometry.setIndex(indices);
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      geometry.boundingSphere = mesh.geometry.boundingSphere;
      const part = new T.Mesh(geometry, mesh.material);
      part.name = mesh.name;
      part.matrixWorld.copy(mesh.matrixWorld);
      meshes.push(part);
    }
    ready.set(id, meshes);
    return meshes;
  }
  const ray = new T.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  return (x, z) => {
    ray.ray.origin.set(x, 140, z);
    const candidates = candidatesFor(Math.floor(x / size), Math.floor(z / size));
    if (!candidates.length) return null;
    const hit = ray
      .intersectObjects(candidates, false)
      // Painted center lines are raised for visibility in the GLB, not physical steps.
      .find((o) => !o.object.name.startsWith("EastLintel") && o.object.material.name !== "fff9db");
    if (!hit || hit.object.material.name === "51baba" || hit.object.name.startsWith("BridgeRail"))
      return null;
    const h = hit.point.y;
    if (hit.object.name.startsWith("XA01") && h > 10 && Math.abs(z - 310) < 6) {
      if ([306, 329, 367, 432, 470, 493].some((a) => Math.abs(x - (a - 500) / 2) < 3)) return null;
      return 0.4 + (model.userData.elevation?.(x, z) ?? 0);
    }
    return h;
  };
}

export function setupPlay(model, camera, controls, canvas, frames: SceneFrames, stop, focus, status) {
  const base = model.userData.elevation ?? (() => 0);
  let sample: ReturnType<typeof surface> | undefined;
  function ground(x: number, z: number) {
    sample ??= surface(model);
    return sample(x, z);
  }
  // The campus is static. Keep the height of the last accepted ground step.
  let groundHeight: number | null = null;
  let p = { ...spawn },
    active = false,
    last,
    altitude = 0,
    pitch = 0,
    dirty = false;
  let needsDraw = true;
  const keys = new Set<string>();
  const pointers = new Map<number, string>();
  let drag: PointerEvent | null = null;
  function resetInput() {
    keys.clear();
    pointers.clear();
    drag = null;
    save();
  }
  function pressed(code: string) {
    if (keys.has(code)) return true;
    for (const held of pointers.values()) if (held === code) return true;
    return false;
  }
  const panel = document.querySelector("#play");
  const meter = document.querySelector("#altimeter");
  const start = document.querySelector("#start");
  const resume = document.querySelector("#resume");
  function inBounds(x: number, z: number) {
    return x > -1230 && x < 805 && z > -1280 && z < 510;
  }
  function canLand(mode: string, x: number, z: number, h: number | null) {
    if (mode === "fly") return true;
    if (mode === "car" && onStairs(x, z)) return false;
    return h != null && (h <= base(x, z) + 1.6 || (mode === "walk" && roof(x, z)));
  }
  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(key));
      if (
        s &&
        [s.x, s.z, s.yaw].every(Number.isFinite) &&
        typeof s.mode === "string" &&
        Object.hasOwn(labels, s.mode) &&
        inBounds(s.x, s.z) &&
        canLand(s.mode, s.x, s.z, s.mode === "fly" ? null : ground(s.x, s.z))
      )
        return s;
    } catch {}
  }
  resume.hidden = !read();
  function save() {
    if (!active || !dirty) return;
    try {
      localStorage.setItem(key, JSON.stringify(p));
      resume.hidden = false;
      dirty = false;
    } catch {
      status.textContent = "浏览器未允许保存位置";
    }
  }
  function exit() {
    if (!active) return;
    resetInput();
    active = false;
    frames.cancel();
    document.body.classList.remove("playing");
    panel.hidden = true;
    camera.fov = 44;
  }
  function show() {
    document.body.dataset.mode = p.mode;
    status.textContent = globalThis.matchMedia?.("(pointer: coarse)").matches
      ? labels[p.mode] + " · 长按方向键移动 · 拖动看四周"
      : labels[p.mode] +
        (p.mode === "walk" ? " · Shift 跑步" : "") +
        " · W/S 前后 · A/D 转向 · 拖动看四周";
    panel.querySelector("#car").textContent = p.mode === "car" ? "下车 E" : "驾驶 E";
    panel.querySelector("#fly").textContent = p.mode === "fly" ? "降落 F" : "飞行 F";
  }
  function change(mode) {
    const height = mode === "fly" ? null : ground(p.x, p.z);
    if (!canLand(mode, p.x, p.z, height)) {
      status.textContent =
        mode === "car" ? "请先移到平坦的陆地上" : "这里无法降落，请移到楼顶或空地";
      return;
    }
    groundHeight = height;
    pitch = mode === "fly" ? -0.55 : 0;
    p.mode = mode;
    needsDraw = true;
    wake();
    dirty = true;
    show();
    save();
  }
  function roof(x, z) {
    const ray = new T.Raycaster(new T.Vector3(x, 140, z), new T.Vector3(0, -1, 0));
    const name = ray.intersectObject(model, true)[0]?.object.name || "";
    return /^(Building|XA02|XA04|XA0[6-9]|XA1[0126]|Xuewu|Wenxuan|Kunluan)/.test(name);
  }
  function command(id) {
    if (id === "map") {
      focus(0);
      return;
    }
    if (id === "fly") change(p.mode === "fly" ? "walk" : "fly");
    if (id === "car") change(p.mode === "car" ? "walk" : "car");
  }
  function cameraHeight(h) {
    return p.mode === "fly" ? base(p.x, p.z) + 84 : (h ?? 0) + (p.mode === "car" ? 1.55 : 1.9);
  }
  function wake() {
    if (!active || !frames.visible || frames.animating) return;
    last = performance.now();
    frames.animate(tick, 60);
  }
  function tick(now) {
    const dt = T.MathUtils.clamp((now - last) / 1000, 0, 0.08);
    last = now;
    const axis = (a, b) => Number(pressed(a)) - Number(pressed(b));
    const turn = axis("KeyD", "KeyA"),
      throttle = axis("KeyW", "KeyS");
    if (!turn && !throttle && !needsDraw) return;
    p.yaw += turn * dt * 1.55;
    const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const d = throttle * dt * { walk: running ? 8 : 5, car: 20, fly: 43 }[p.mode];
    const steps = Math.ceil(Math.abs(d) / 0.5);
    let moved = false;
    let h = groundHeight;
    for (let i = 0; i < steps; i++) {
      const step = d / steps;
      if (p.mode === "fly" && altitude < base(p.x, p.z) + 65) break;
      const x = p.x + step * Math.sin(p.yaw),
        z = p.z - step * Math.cos(p.yaw);
      if (!inBounds(x, z) || (p.mode === "car" && onStairs(x, z))) break;
      const next = p.mode === "fly" ? null : ground(x, z);
      if (p.mode !== "fly" && (next == null || h == null || Math.abs(h - next) > 1.1)) break;
      p.x = x;
      p.z = z;
      moved = true;
      h = next;
    }
    // A held key against a static wall changes nothing. A turn, gesture or
    // mode change wakes us again. A zero-time first frame still needs a step.
    if (!turn && !moved && !needsDraw) {
      if (!dt && throttle) frames.animate(tick, 60);
      return;
    }
    if (turn || moved) dirty = true;
    groundHeight = h;
    const target = cameraHeight(h);
    altitude = T.MathUtils.lerp(altitude, target, 1 - Math.exp(-dt * 5));
    needsDraw = Math.abs(target - altitude) > 0.001;
    if (!needsDraw) altitude = target;
    camera.position.set(p.x, altitude, p.z);
    camera.rotation.set(pitch, -p.yaw, 0, "YXZ");
    if (meter && model.userData.elevation) {
      const text = "地面海拔约 " + Math.round(base(p.x, p.z)) + " 米";
      if (meter.textContent !== text) meter.textContent = text;
    }
    frames.draw();
    if (turn || throttle || needsDraw) frames.animate(tick, 60);
  }
  function enter(s) {
    stop();
    active = true;
    controls.enabled = false;
    panel.hidden = false;
    document.body.classList.add("playing");
    p = { ...s };
    pitch = s.mode === "fly" ? -0.55 : 0;
    groundHeight = p.mode === "fly" ? null : ground(p.x, p.z);
    altitude = cameraHeight(groundHeight);
    camera.fov = 70;
    last = performance.now();
    show();
    needsDraw = true;
    tick(last);
  }
  start.onclick = () => enter(spawn);
  resume.onclick = () => enter(read() ?? spawn);
  window.addEventListener("keydown", (e) => {
    if (!active || e.repeat) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight"].includes(e.code)) {
      keys.add(e.code);
      wake();
    }
    if (e.code === "Escape") command("map");
    if (e.code === "KeyE") command("car");
    if (e.code === "KeyF") command("fly");
  });
  window.addEventListener("keyup", (e) => {
    if (keys.delete(e.code)) wake();
    save();
  });
  window.addEventListener("blur", resetInput);
  window.addEventListener("pagehide", resetInput);
  function resumeMotion() {
    if (needsDraw) wake();
  }
  window.addEventListener("pageshow", resumeMotion);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetInput();
    else resumeMotion();
  });
  for (const b of panel.querySelectorAll("button")) {
    const code = b.dataset.key;
    if (!code) {
      b.onclick = () => command(b.id);
      continue;
    }
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, code);
      wake();
    };
    b.onlostpointercapture = (e) => {
      if (pointers.delete(e.pointerId)) wake();
      save();
    };
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (active && !drag) {
      canvas.setPointerCapture(e.pointerId);
      drag = e;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active || drag?.pointerId !== e.pointerId) return;
    p.yaw += (e.clientX - drag.clientX) * 0.005;
    pitch = T.MathUtils.clamp(pitch - (e.clientY - drag.clientY) * 0.005, -1.45, 1.35);
    dirty = true;
    needsDraw = true;
    wake();
    drag = e;
  });
  canvas.addEventListener("lostpointercapture", (e) => {
    if (drag?.pointerId !== e.pointerId) return;
    drag = null;
    save();
  });
  return Object.assign(exit, {
    start: () => enter(spawn),
    resume: () => enter(read() ?? spawn),
    visit(x: number, z: number) {
      enter({ x, z: z + 54, yaw: 0, mode: "fly" });
    },
  });
}
