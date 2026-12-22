import type { SetCamera } from "./album-set";

export function cameraControls(root: HTMLDialogElement, set: SetCamera, snap: () => void) {
  const find = (s: string) => root.querySelector<HTMLElement>(s)!;
  const frame = find(".rollFilm"),
    meter = find(".rollMeter"),
    pan = find(".rollPan");
  const slider = root.querySelector<HTMLInputElement>("#rollScale")!;
  const act = find("[data-act]"),
    slow = find("[data-slow]"),
    reset = find("[data-reset]"),
    light = find("[data-light]");
  let slowed = false;
  const height = () => frame.clientHeight;
  const sync = () => {
    slider.value = String(set.lens.zoom);
    find("label").textContent = set.lens.zoom.toFixed(1) + "×";
    act.textContent = set.action;
    light.textContent = set.amber ? "日落" : "晴天";
    light.title = set.amber ? "切换到晴天" : "切换到日落";
  };
  sync();
  pan.tabIndex = 0;
  pan.role = "group";
  pan.setAttribute("aria-label", "取景框，拖动或使用方向键调整镜头，空格拍照");
  pan.focus({ preventScroll: true });

  // Two fingers adjust the lens. When either finger lifts the other
  // can continue to aim without jumping back to the pinch origin.
  const fingers = new Map<number, PointerEvent>();
  const span = () => {
    const [a, b] = fingers.values();
    return !a || !b ? 0 : Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  pan.onpointerdown = (e) => {
    if (e.button !== 0 || fingers.size >= 2) return;
    pan.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  const end = (event: PointerEvent) => {
    fingers.delete(event.pointerId);
  };
  pan.onlostpointercapture = pan.onpointerup = pan.onpointercancel = end;
  pan.onpointermove = (e) => {
    const start = fingers.get(e.pointerId);
    if (!start) return;
    const distance = span();
    fingers.set(e.pointerId, e);
    if (fingers.size === 1) {
      set.lens.pan(e.clientX - start.clientX, e.clientY - start.clientY, height());
    } else if (distance > 4) zoom((set.lens.zoom * span()) / distance);
  };
  function zoom(value: number) {
    slider.value = String(value);
    set.lens.zoom = slider.valueAsNumber;
    sync();
  }
  slider.oninput = () => zoom(slider.valueAsNumber);
  root.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    zoom(set.lens.zoom * Math.exp(-e.deltaY * 0.0015));
  };
  light.onclick = () => {
    set.lighting(set.amber ? 0 : 1);
    sync();
  };
  slow.onclick = () => {
    slowed = !slowed;
    slow.setAttribute("aria-pressed", String(slowed));
    slow.textContent = slowed ? "恢复原速" : "慢动作";
  };
  act.onclick = () => {
    set.interact();
    sync();
  };
  reset.onclick = () => {
    set.reset();
    sync();
  };
  find("[data-snap]").onclick = snap;
  root.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) snap();
    } else if (e.code === "KeyE" && !e.repeat) act.click();
    else if (e.code === "KeyR" && !e.repeat) reset.click();
    else if (e.code === "Minus") zoom(set.lens.zoom - 0.1);
    else if (e.code === "Equal") zoom(set.lens.zoom + 0.1);
    else if (e.code.startsWith("Arrow") && e.target !== slider) {
      e.preventDefault();
      const unit = height() * (e.shiftKey ? 0.012 : 0.046);
      set.lens.pan(
        e.code === "ArrowLeft" ? unit : e.code === "ArrowRight" ? -unit : 0,
        e.code === "ArrowUp" ? unit : e.code === "ArrowDown" ? -unit : 0,
        height(),
      );
    }
  };
  return {
    frame,
    meter,
    height,
    show(text: string, inFrame: boolean) {
      meter.textContent = text;
      frame.toggleAttribute("data-ready", inFrame);
    },
    rate: () => (slowed ? 0.3 : 1),
  };
}
