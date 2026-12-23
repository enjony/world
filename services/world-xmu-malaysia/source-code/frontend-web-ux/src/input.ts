import { element, type Action, type Panel } from "./hud";
import { idle, type Explorer } from "./player";
import { type Atlas } from "./atlas";
import { type Point, clamp } from "./survey";

const shortcuts: Record<string, Action> = {
  KeyM: "map",
  KeyC: "camera",
  KeyP: "album",
  KeyT: "time",
  KeyE: "bike",
  KeyF: "fly",
  KeyR: "enter",
  Slash: "help",
};
const controls = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyQ",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
]);
type Drag = {
  x: number;
  y: number;
  downX: number;
  downY: number;
  start: number;
  suppressTap: boolean;
  orbit: boolean;
  pin: boolean;
};
type Bindings = {
  canvas: HTMLCanvasElement;
  player: Explorer;
  atlas: Atlas;
  panel: () => Panel;
  pick: (x: number, y: number) => void;
  action: (key: Action) => void;
  teleport: (p: Point) => void;
  hide: () => void;
  change: () => void;
  pause: () => void;
  wake: () => void;
};

export function bind({
  canvas,
  player,
  atlas,
  panel,
  action,
  teleport,
  pick,
  hide,
  change,
  pause,
  wake,
}: Bindings) {
  const held = new Set<string>(),
    fingers = new Map<number, Drag>();
  let stick: HTMLElement, knob: HTMLElement, sprint: HTMLElement;
  const boosts = new Set<number | string>();
  function boost(id: number | string, on: boolean) {
    if (on) boosts.add(id);
    else boosts.delete(id);
    sprint?.setAttribute("aria-pressed", String(boosts.size > 0));
    wake();
  }
  const lifts = new Map<number | string, number>();
  let stickId: number | null = null,
    side = 0,
    forward = 0,
    lastUnlock = -Infinity;
  let tap: { x: number; y: number; time: number } | undefined;
  let twist = 0,
    rotating = false;
  function center() {
    stickId = null;
    forward = side = 0;
    if (knob) knob.style.transform = "";
  }
  function clear() {
    held.clear();
    fingers.clear();
    lifts.clear();
    boosts.clear();
    sprint?.setAttribute("aria-pressed", "false");
    center();
    player.stop();
    tap = undefined;
  }
  document.addEventListener("pointerlockchange", () => {
    fingers.clear();
    if (!document.pointerLockElement) {
      lastUnlock = performance.now();
      held.clear();
    }
  });
  function look(dx: number, dy: number, touch: boolean) {
    if (!dx && !dy) return;
    const sensitivity = touch ? 2.16 / Math.max(380, Math.min(innerHeight, innerWidth)) : 0.00272;
    player.look(-dx * sensitivity, -dy * sensitivity);
    change();
    wake();
  }
  window.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas && panel() === "walk")
      look(e.movementX, e.movementY, false);
  });
  window.addEventListener("keydown", (e) => {
    if (!element("loading").hidden || document.getElementById("departure")) return;
    if (e.isComposing || e.metaKey || e.altKey) return;
    const code = e.code;
    if (code === "Escape") {
      if (document.pointerLockElement || performance.now() - lastUnlock < 230) return;
      e.preventDefault();
      if (e.repeat) return;
      action(panel() === "walk" ? "map" : "close");
      return;
    }
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      (e.ctrlKey && code !== "ControlLeft" && code !== "ControlRight")
    )
      return;
    if ((code === "Space" || code === "Enter") && e.target instanceof HTMLButtonElement) {
      if (e.target.id === "sprint") {
        e.preventDefault();
        if (!e.repeat) boost(code, true);
        return;
      }
      const lift = e.target.dataset.lift;
      if (e.repeat || lift) e.preventDefault();
      if (lift && !e.repeat) {
        lifts.set(code, Number(lift));
        wake();
      }
      return;
    }
    if (code === "KeyH" && (panel() === "map" || panel() === "walk")) {
      if (!e.repeat) hide();
      return;
    }
    if (panel() === "walk" && code === "KeyV") {
      e.preventDefault();
      if (!e.repeat) action("perspective");
      return;
    }
    if (panel() === "feedback") return;
    if (shortcuts[code]) {
      e.preventDefault();
      if (e.repeat) return;
      const key = shortcuts[code]!;
      if (panel() === "walk" || key === "map" || key === "album" || key === "help") action(key);
      return;
    }
    if (panel() === "map" && (code === "Minus" || code === "Equal")) {
      atlas.zoom(code === "Minus" ? 0.8 : 1.25);
      return;
    }
    if (
      panel() === "map" &&
      (code === "KeyV" || code === "BracketLeft" || code === "BracketRight")
    ) {
      e.preventDefault();
      if (code === "KeyV") {
        if (!e.repeat) atlas.flip();
      } else atlas.orbit(((code === "BracketLeft" ? -1 : 1) * Math.PI) / 12);
      return;
    }
    if (!controls.has(code) || (panel() !== "walk" && panel() !== "map")) return;
    e.preventDefault();
    // A repeat after clear() must not carry movement into the next panel.
    if (e.repeat) return;
    held.add(code);
    wake();
    if (code === "Space" && panel() === "walk") player.jump();
  });
  // An opposed pair can cancel completely while the frame loop rests.
  // Releasing either side must sample the other held direction again.
  window.addEventListener("keyup", (e) => {
    if (boosts.has(e.code)) boost(e.code, false);
    const released = held.delete(e.code);
    if (lifts.delete(e.code) || released) wake();
  });
  window.addEventListener("blur", () => {
    clear();
    pause();
    wake();
  });
  window.addEventListener("pagehide", () => {
    clear();
    pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clear();
      pause();
    }
  });
  function intent() {
    const state = idle();
    const pressed = (a: string) => Number(held.has(a));
    state.forward = clamp(pressed("KeyW") - pressed("KeyS") + forward, -1, 1);
    state.strafe = clamp(pressed("KeyD") - pressed("KeyA") + side, -1, 1);
    state.turn = pressed("ArrowLeft") - pressed("ArrowRight");
    state.tilt = pressed("ArrowUp") - pressed("ArrowDown");
    state.boost =
      boosts.size > 0 ||
      held.has("ShiftLeft") ||
      held.has("ShiftRight") ||
      Math.hypot(side, forward) > 0.94;
    state.lift = clamp(
      pressed("Space") -
        pressed("KeyQ") -
        pressed("ControlLeft") -
        pressed("ControlRight") +
        Array.from(lifts.values()).reduce((s, a) => s + a, 0),
      -1,
      1,
    );
    return state;
  }
  function joystick(e: PointerEvent) {
    if (e.pointerId !== stickId) return;
    const box = stick.getBoundingClientRect(),
      dx = e.clientX - box.left - box.width * 0.5,
      dy = e.clientY - box.top - box.height * 0.5;
    const max = box.width * 0.34,
      scale = Math.max(1, Math.hypot(dx, dy) / max);
    side = dx / (max * scale);
    forward = -dy / (max * scale);
    knob.style.transform = `translate(${dx / scale}px,${dy / scale}px)`;
    wake();
  }
  function mount() {
    stick = element("joy");
    knob = stick.querySelector("span")!;
    sprint = element("sprint");
    sprint.onpointerdown = (e) => {
      if (panel() !== "walk" || e.button !== 0) return;
      e.preventDefault();
      sprint.setPointerCapture(e.pointerId);
      boost(e.pointerId, true);
    };
    sprint.onpointerup =
      sprint.onpointercancel =
      sprint.onlostpointercapture =
        (e) => {
          if (boosts.has(e.pointerId)) boost(e.pointerId, false);
        };
    stick.onpointerdown = (e) => {
      if (stickId !== null || panel() !== "walk") return;
      e.preventDefault();
      stickId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      joystick(e);
    };
    stick.onpointermove = joystick;
    stick.onpointerup =
      stick.onpointercancel =
      stick.onlostpointercapture =
        (e) => {
          if (e.pointerId === stickId) {
            center();
            wake();
          }
        };
    // Browsers omit the click for a second thumb while steering. Implicit
    // capture keeps the original target even if the thumb slides off it.
    element("field").addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch" || e.isPrimary) return;
      const button = (e.target as Element).closest<HTMLButtonElement>("button[data-action]");
      if (button?.contains(document.elementFromPoint(e.clientX, e.clientY))) button.click();
    });
    document.querySelectorAll<HTMLButtonElement>("[data-lift]").forEach((b) => {
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        lifts.set(e.pointerId, Number(b.dataset.lift));
        wake();
      };
      // With a thumb on the stick, slide the other between ascent and descent.
      b.onpointermove = (e) => {
        if (!lifts.has(e.pointerId) || e.pointerType !== "touch") return;
        const next = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest<HTMLElement>("[data-lift]");
        lifts.set(e.pointerId, Number(next?.dataset.lift ?? 0));
        wake();
      };
      b.onpointerup =
        b.onpointercancel =
        b.onlostpointercapture =
          (e) => {
            if (lifts.delete(e.pointerId)) wake();
          };
    });
  }
  // Pins can start a pan, orbit or pinch. Keep the browser's normal button
  // activation for a tap, then capture on the canvas once a gesture starts.
  const markers = element("markers");
  function startDrag(e: PointerEvent) {
    const orbit = panel() === "map" && (e.button === 2 || e.shiftKey);
    if (
      document.pointerLockElement ||
      (!orbit && e.button !== 0) ||
      !["walk", "map"].includes(panel())
    )
      return;
    if (panel() === "map") {
      element("atlas").classList.remove("searching");
      element("query").blur();
    }
    const pin = (e.target as Element).closest<HTMLButtonElement>(".pin");
    (pin && !orbit ? pin : canvas).setPointerCapture(e.pointerId);
    const x = e.clientX,
      y = e.clientY;
    fingers.set(e.pointerId, {
      x,
      y,
      downX: x,
      downY: y,
      start: performance.now(),
      suppressTap: false,
      orbit,
      pin: !!pin && !orbit,
    });
    twist = 0;
    rotating = false;
    if (pin || orbit || fingers.size > 1) tap = undefined;
    if (fingers.size > 1)
      for (const [id, p] of fingers) {
        p.suppressTap = true;
        if (p.pin) {
          canvas.setPointerCapture(id);
          p.pin = false;
        }
      }
  }
  function moveDrag(e: PointerEvent) {
    const f = fingers.get(e.pointerId);
    if (!f || document.pointerLockElement) return;
    const x = e.clientX,
      y = e.clientY;
    if (f.pin) {
      if (Math.hypot(f.downX - x, f.downY - y) < (e.pointerType === "mouse" ? 4 : 8)) return;
      canvas.setPointerCapture(e.pointerId);
      f.pin = false;
      f.suppressTap = true;
    }
    const dx = x - f.x,
      dy = y - f.y;
    if (panel() === "walk") look(dx, dy, e.pointerType !== "mouse");
    if (panel() === "map") {
      // A pan or orbit can return to its starting point. It is still a drag
      // and cannot start or finish a double tap that changes the saved walk.
      if (!f.suppressTap && Math.hypot(f.downX - x, f.downY - y) > 5) {
        f.suppressTap = true;
        tap = undefined;
      }
      const other = Array.from(fingers.values()).find((p) => p !== f);
      if (f.orbit || (!other && atlas.rotateDrag)) atlas.orbit(dx * 0.008, dy * 0.006);
      else if (!other) atlas.pan(dx, dy);
      else {
        const old = Math.hypot(other.x - f.x, other.y - f.y),
          current = Math.hypot(other.x - x, other.y - y);
        const scale = Math.max(8, current) / Math.max(8, old);
        const cx = (x + other.x) / 2,
          cy = (y + other.y) / 2;
        atlas.pan(dx / 2, dy / 2);
        atlas.zoom(scale, cx, cy);
        // Ignore small changes of finger angle when the intent is a pinch.
        if (Math.min(old, current) > 30) {
          const a = Math.atan2(y - other.y, x - other.x) - Math.atan2(f.y - other.y, f.x - other.x);
          twist += Math.atan2(Math.sin(a), Math.cos(a));
          if (!rotating && Math.abs(twist) > 0.083) rotating = true;
          if (rotating) {
            atlas.orbit(twist, 0, cx, cy);
            twist = 0;
          }
        }
      }
    }
    f.x = x;
    f.y = y;
  }
  canvas.onpointerdown = markers.onpointerdown = startDrag;
  canvas.onpointermove = markers.onpointermove = moveDrag;
  markers.onpointerup = (e) => fingers.delete(e.pointerId);
  canvas.onpointerup = (e) => {
    const f = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (
      !f ||
      f.suppressTap ||
      f.orbit ||
      Math.hypot(f.downX - e.clientX, f.downY - e.clientY) > 5 ||
      performance.now() - f.start > 480
    )
      return;
    if (panel() === "walk" && e.pointerType === "mouse" && canvas.requestPointerLock) {
      try {
        Promise.resolve(canvas.requestPointerLock()).catch(() => {});
      } catch {
        /* Drag remains available. */
      }
    }
    if (panel() === "map") {
      const x = e.clientX,
        y = e.clientY,
        time = performance.now();
      if (tap && time - tap.time < 380 && Math.hypot(x - tap.x, y - tap.y) < 18) {
        tap = undefined;
        teleport(atlas.location(x, y));
      } else {
        tap = { x, y, time };
        pick(x, y);
      }
    }
  };
  canvas.onpointercancel =
    markers.onpointercancel =
    canvas.onlostpointercapture =
      (e) => fingers.delete(e.pointerId);
  function wheel(e: WheelEvent) {
    if (panel() !== "map") return;
    e.preventDefault();
    atlas.zoom(
      Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -250, 250) * 0.00192),
      e.clientX,
      e.clientY,
    );
  }
  for (const surface of [canvas, markers]) {
    surface.addEventListener("wheel", wheel, { passive: false });
    surface.oncontextmenu = (e) => e.preventDefault();
  }
  return { clear, intent, mount };
}
