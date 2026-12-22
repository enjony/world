import { Atlas, el } from "./atlas";
import { clamp, Journey } from "./journey";

const shortcut: Record<string, string> = {
  KeyB: "ride",
  KeyF: "fly",
  KeyC: "straight",
  KeyP: "photo",
  KeyT: "dusk",
  KeyM: "map",
  Escape: "map",
  KeyH: "help",
};
const motion = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowDown",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "Space",
  "KeyQ",
]);
const dialog = () => document.querySelector("dialog[open]");
type Pointer = { x: number; y: number; startX: number; startY: number; dragged: boolean };
export function controls(
  canvas: HTMLCanvasElement,
  j: Journey,
  map: Atlas,
  action: (key: string) => void,
  wake: () => void,
  requestFrame: () => void,
) {
  const keys = new Set<string>(),
    holds = new Set<string>();
  const fingers = new Map<number, Pointer>();
  const stick = el("#stick"),
    knob = el("#stick div");
  let id: number | undefined,
    x = 0,
    y = 0,
    lastEscape = -1000;
  function clear() {
    keys.clear();
    holds.clear();
    fingers.clear();
    x = y = 0;
    id = undefined;
    knob.style.transform = "";
  }
  function unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
  function reset() {
    clear();
    unlock();
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  }
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", clear);
  document.addEventListener("pointerlockchange", () => {
    document.body.classList.toggle("locked", !!document.pointerLockElement);
    if (!document.pointerLockElement) {
      lastEscape = performance.now();
      clear();
    }
  });
  document.addEventListener("pointerdown", wake);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.repeat && (e.key === " " || e.key === "Enter") && e.target instanceof HTMLButtonElement) {
      e.preventDefault();
      return;
    }
    if (dialog()) return;
    if (e.target instanceof HTMLInputElement && e.key !== "Escape") return;
    if (e.code === "Escape" && document.pointerLockElement) {
      unlock();
      return;
    }
    if (e.code === "Escape" && performance.now() - lastEscape < 170) return;
    wake();
    if (shortcut[e.code]) {
      e.preventDefault();
      const op = shortcut[e.code]!;
      if (!e.repeat && (!map.active || op === "map")) action(op);
    }
    if (motion.has(e.code) && !map.active) {
      if (e.code === "Space" && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (!keys.has(e.code)) requestFrame();
      keys.add(e.code);
    }
  });
  document.addEventListener("keyup", (e) => keys.delete(e.code));
  document.addEventListener("click", (e) => {
    const button = (e.target as Element)?.closest<HTMLButtonElement>("button[data-action]");
    if (button) {
      if (e.detail) button.blur();
      action(button.dataset.action!);
    }
  });
  function moveStick(e: PointerEvent) {
    requestFrame();
    const r = stick.getBoundingClientRect();
    x = (e.clientX - r.x - r.width / 2) / (0.34 * r.width);
    y = (e.clientY - r.y - r.height / 2) / (0.34 * r.height);
    const norm = Math.max(1, Math.hypot(x, y));
    x /= norm;
    y /= norm;
    knob.style.transform = "translate(" + x * r.width * 0.33 + "px," + y * r.height * 0.33 + "px)";
  }
  stick.onpointerdown = (e) => {
    if (id !== undefined) return;
    id = e.pointerId;
    stick.setPointerCapture(id);
    moveStick(e);
  };
  stick.onpointermove = (e) => {
    if (e.pointerId === id) moveStick(e);
  };
  stick.onlostpointercapture =
    stick.onpointerup =
    stick.onpointercancel =
      (e) => {
        if (id !== e.pointerId) return;
        id = undefined;
        x = y = 0;
        knob.style.transform = "";
      };
  document.querySelectorAll<HTMLButtonElement>("[data-hold]").forEach((button) => {
    const name = button.dataset.hold!;
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId);
      holds.add(name);
      requestFrame();
    };
    button.onpointerup =
      button.onpointercancel =
      button.onlostpointercapture =
        () => holds.delete(name);
  });
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (document.pointerLockElement || dialog() || e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      dragged: false,
    });
  };
  canvas.onpointermove = (e) => {
    if (document.pointerLockElement || dialog()) return;
    const a = fingers.get(e.pointerId);
    if (!a) return;
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y;
    if (Math.hypot(e.clientX - a.startX, e.clientY - a.startY) > 4) a.dragged = true;
    if (map.active) {
      if (fingers.size === 2) {
        const b = Array.from(fingers.values()).find((v) => v !== a)!;
        b.dragged = a.dragged = true;
        const factor =
          Math.hypot(e.clientX - b.x, e.clientY - b.y) /
          Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        map.zoom(clamp(factor, 0.68, 1.5), (a.x + b.x) / 2, (a.y + b.y) / 2);
        map.pan(dx / 2, dy / 2);
      } else map.pan(dx, dy);
    } else if (fingers.size === 1) {
      const k = e.pointerType === "touch" ? 2.8 / Math.min(innerWidth, innerHeight) : 0.004;
      j.look(dx * k, -dy * k);
      requestFrame();
    }
    a.x = e.clientX;
    a.y = e.clientY;
  };
  canvas.onpointerup = (e) => {
    const a = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (!a || a.dragged || dialog()) return;
    if (map.active) {
      if (el("#index").classList.contains("open")) map.directory(false);
      else if (!map.pick(e.clientX, e.clientY)) action("badSpot");
    } else if (e.pointerType === "mouse" && canvas.requestPointerLock) {
      try {
        Promise.resolve(canvas.requestPointerLock()).catch(() => action("drag"));
      } catch {
        action("drag");
      }
    }
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId);
  };
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas && !map.active && !dialog()) {
      j.look(0.0022 * e.movementX, -0.0022 * e.movementY);
      requestFrame();
    }
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!map.active) return;
      e.preventDefault();
      map.zoom(Math.exp(clamp(-e.deltaY * 0.002, -0.7, 0.7)), e.clientX, e.clientY);
    },
    { passive: false },
  );
  const is = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  return {
    reset,
    clear,
    intent() {
      return {
        forward: is("KeyW", "ArrowUp") - is("KeyS", "ArrowDown") - y,
        right: is("KeyD", "ArrowRight") - is("KeyA", "ArrowLeft") + x,
        up:
          Number(keys.has("Space") || holds.has("up")) -
          Number(keys.has("KeyQ") || holds.has("down")),
        run: keys.has("ShiftLeft") || keys.has("ShiftRight") || holds.has("sprint"),
      };
    },
  };
}
