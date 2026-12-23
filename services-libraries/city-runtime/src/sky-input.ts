type Point = [number, number];
type Gesture = {
  orbit(dx: number, dy: number): void;
  pan(dx: number, dy: number): void;
  zoom(factor: number, point?: Point): void;
  pick(x: number, y: number): void;
};

// Keep a two-finger gesture from ending as an accidental landmark selection.
export function skyInput(canvas: HTMLCanvasElement, { orbit, pan, zoom, pick }: Gesture) {
  const contacts = new Map<number, Point>();
  let start: Point | undefined,
    panning = false;
  function local(e: MouseEvent): Point {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }
  // Pins live above the canvas. A pinch may start on one of them, so
  // capture both contacts on the same surface and distinguish a tap on release.
  const surface = canvas.parentElement!;
  let pin: HTMLElement | undefined;
  function reset() {
    contacts.clear();
    pin = start = undefined;
    panning = false;
  }
  window.addEventListener("blur", reset);
  window.addEventListener("pagehide", reset);
  document.addEventListener("visibilitychange", reset);
  const sceneTarget = (target: EventTarget | null) =>
    target === canvas || (target instanceof HTMLElement && target.classList.contains("marker"));
  surface.oncontextmenu = (e) => {
    if (sceneTarget(e.target)) e.preventDefault();
  };
  surface.onpointerdown = (e) => {
    if (!sceneTarget(e.target)) return;
    if (contacts.size >= 2 || e.button < 0 || e.button > 2) return;
    pin = e.target === canvas ? undefined : (e.target as HTMLElement);
    const point = local(e);
    canvas.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId, point);
    panning = e.button !== 0 || e.shiftKey;
    start = !panning && contacts.size === 1 ? point : undefined;
  };
  canvas.onpointermove = (e) => {
    const prev = contacts.get(e.pointerId);
    if (!prev) return;
    const other = [...contacts.values()].find((p) => p !== prev);
    const point = local(e);
    const [x, y] = point;
    if (start && Math.hypot(x - start[0], y - start[1]) < 5) return;
    start = undefined;
    contacts.set(e.pointerId, point);
    const dx = x - prev[0],
      dy = y - prev[1];
    if (!other) {
      if (panning) pan(dx, dy);
      else orbit(-dx * 0.007, dy * 0.007);
      return;
    }
    const before = Math.hypot(prev[0] - other[0], prev[1] - other[1]);
    const after = Math.hypot(x - other[0], y - other[1]);
    pan(dx / 2, dy / 2);
    if (before > 3 && after > 3) zoom(before / after, [(x + other[0]) / 2, (y + other[1]) / 2]);
  };
  canvas.onpointerup = (e) => {
    if (contacts.delete(e.pointerId) && start) {
      if (pin) pin.click();
      else pick(...local(e));
    }
    pin = undefined;
    start = undefined;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (contacts.delete((e as PointerEvent).pointerId)) start = undefined;
  };
  surface.onwheel = (event) => {
    if (!sceneTarget(event.target)) return;
    event.preventDefault();
    zoom(
      Math.exp(Math.max(-0.6, Math.min(0.6, event.deltaY * (event.deltaMode ? 0.035 : 0.0013)))),
      local(event),
    );
  };
  canvas.onkeydown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
    const dy = Number(event.key === "ArrowUp") - Number(event.key === "ArrowDown");
    if (dx || dy) {
      if (event.shiftKey) pan(-dx * 45, dy * 45);
      else orbit(dx * 0.11, dy * 0.09);
    } else if (["+", "="].includes(event.key)) zoom(1 / 1.4);
    else if (event.key === "-") zoom(1.4);
    else return;
    event.preventDefault();
  };
}
