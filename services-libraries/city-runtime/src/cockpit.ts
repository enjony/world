import type * as T from "three";
import type { RideMode, Route, travel } from "./travel";
import type { ambience } from "./sound";
import type { cityFrames } from "./frames";
import { minimap, type Streets } from "./minimap";

type Pose = { x: number; z: number; yaw: number; pitch: number; under?: true };
type Stop = Pose & { id: string; name: string };
type Lights = {
  sun: T.DirectionalLight;
  skyLight: T.HemisphereLight;
  sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
};
type View = { aerial: boolean; yaw: number; tilt: number; radius: number };
type HUD = {
  canvas: HTMLCanvasElement;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  light: Lights;
  p: Pose;
  places: Stop[];
  vicinity: Streets;
  key: string;
  route: Route;
  view: View;
  ui: { active(): boolean; notice(message: string): void };
  frames: ReturnType<typeof cityFrames>;
  reset(): void;
  invalidate(): void;
};
const element = (id: string) => document.getElementById(id) as HTMLButtonElement;
const names = { bike: ["摩托", "下车"], car: ["上车", "下车"], flight: ["腾云", "降落"] } as const;
const modes = Object.keys(names) as RideMode[];
export function cockpit({
  canvas,
  scene,
  camera,
  light,
  p,
  places,
  vicinity,
  key,
  route,
  view,
  ui,
  frames,
  reset,
  invalidate,
}: HUD) {
  const chart = minimap(places, vicinity, key);
  let rides: ReturnType<typeof travel> | undefined;
  let request = 0,
    last = "";
  function refresh() {
    const next = rides?.mode() ?? "walk";
    if (next === last) return;
    last = next;
    canvas.dataset.travel = next;
    for (const id of modes) {
      element(id).setAttribute("aria-pressed", String(next === id));
      element(id).querySelector("span")!.textContent = names[id][next === id ? 1 : 0];
      element(id).disabled = next === "flight" && id !== "flight";
    }
    invalidate();
  }
  refresh();
  async function select(mode: RideMode) {
    if (!ui.active() || view.aerial) return;
    const ticket = ++request;
    try {
      if (!rides) {
        const mod = await import("./travel");
        if (ticket !== request || !ui.active() || view.aerial) return;
        rides = mod.travel(scene, p, route, ui.notice);
      }
      reset();
      rides.select(mode);
      refresh();
      // Starting a descent keeps the flight mode until touchdown.
      frames.wake();
    } catch {
      ui.notice("移动方式载入失败，请重试");
    }
  }
  for (const id of modes) element(id).onclick = () => void select(id);
  element("center").onclick = () => {
    if (view.aerial) {
      view.yaw = -p.yaw;
      view.tilt = 0.73;
      view.radius = Math.min(90, view.radius);
    } else {
      const spot = places.reduce((a, b) =>
        Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(p.x - b.x, p.z - b.z) ? a : b,
      );
      p.yaw = spot.yaw;
      p.pitch = rides?.mode() ? 0 : spot.pitch;
    }
    invalidate();
  };
  const sound = element("sound");
  let audio: AudioContext | undefined, mix: ReturnType<typeof ambience> | undefined;
  let away = false;
  function soundState() {
    if (!audio) return;
    const running = sound.ariaPressed === "true" && ui.active() && !document.hidden && !away;
    if (running) mix?.(last, rides?.speed() ?? 0, true);
    void (running ? audio.resume() : audio.suspend()).catch(() => {
      sound.ariaPressed = "false";
    });
  }
  sound.onclick = async () => {
    if (sound.disabled) return;
    sound.disabled = true;
    try {
      // Resume in the user's gesture before requesting the optional synthesizer.
      audio ??= new AudioContext();
      if (!mix) {
        await audio.resume();
        mix = (await import("./sound")).ambience(audio);
      }
      sound.ariaPressed = String(sound.ariaPressed !== "true");
      soundState();
    } catch {
      sound.ariaPressed = "false";
      ui.notice("当前无法播放音效");
    } finally {
      sound.disabled = false;
    }
  };
  function stop() {
    request++;
    rides?.brake();
    reset();
  }
  function sync() {
    if (away || document.hidden || !ui.active()) {
      frames.pause();
      stop();
    } else {
      invalidate();
      frames.resume();
    }
    soundState();
  }
  const observer = new MutationObserver(sync);
  for (const dialog of document.querySelectorAll("dialog"))
    observer.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => {
    away = true;
    sync();
  });
  window.addEventListener("pageshow", () => {
    if (!away) return;
    away = false;
    sync();
  });
  window.addEventListener("blur", () => {
    stop();
    frames.wake();
  });
  canvas.addEventListener("webglcontextrestored", invalidate);
  (navigator as Navigator & { connection?: EventTarget }).connection?.addEventListener?.(
    "change",
    frames.wake,
  );
  const sun = light.sun,
    sky = light.skyLight;
  const original = {
    color: sun.color.clone(),
    energy: sun.intensity,
    sky: sky.color.clone(),
    diffuse: sky.intensity,
  };
  const hour = element("hour");
  let evening = false;
  hour.onclick = () => {
    evening = !evening;
    if (evening) {
      sun.color.set(0xffac68);
      sun.intensity = 1.69;
      sky.color.set(0xbaafff);
      sky.intensity = 1.04;
    } else {
      sun.color.copy(original.color);
      sun.intensity = original.energy;
      sky.color.copy(original.sky);
      sky.intensity = original.diffuse;
    }
    const horizon = light.sky.material.uniforms.evening!;
    horizon.value = evening ? 1 : 0;
    if (scene.fog)
      scene.fog.color.set(evening ? 0xf0bd9e : light.sky.material.uniforms.mist!.value);
    canvas.dataset.light = evening ? "sunset" : "day";
    hour.textContent = evening ? "切换时段 · 黄昏" : "切换时段 · 日间";
    invalidate();
  };
  let lastChart = -Infinity;
  return {
    start() {
      if (!away && !document.hidden && ui.active()) frames.resume();
    },
    moving: () => !view.aerial && !!rides?.moving(),
    drive(dt: number, forward: number, side: number, boost: boolean) {
      const driven = rides?.tick(dt, forward, side, boost) ?? false;
      if (driven) refresh();
      return driven;
    },
    draw(time: number, settled: boolean) {
      rides?.draw(camera, time, view.aerial);
      if (settled || time - lastChart > 0.08 || time < lastChart) {
        chart(p, view.aerial ? -view.yaw : p.yaw, rides?.mode() !== "flight" && !p.under);
        if (mix && audio?.state === "running") mix(last, rides?.speed() ?? 0, settled);
        if (rides) {
          const altitude = String(rides.altitude());
          if (canvas.dataset.altitude !== altitude) canvas.dataset.altitude = altitude;
        }
        lastChart = time;
      }
    },
    reset: stop,
    arrive() {
      request++;
      rides?.clear();
      refresh();
    },
    canSave: () => rides?.mode() !== "flight",
  };
}
