import type { Point } from "./geography";
import type { MapView } from "./map-view";

export function gestures(field: HTMLElement, view: MapView, changed: () => void) {
  const arrows: Record<string, Point> = {
    ArrowUp: [0, 64],
    ArrowDown: [0, -64],
    ArrowLeft: [64, 0],
    ArrowRight: [-64, 0],
  };
  field.onkeydown = (event) => {
    const delta = arrows[event.key];
    if (delta) view.move(...delta);
    else if (event.key === "+" || event.key === "=") view.zoom(1.5);
    else if (event.key === "-") view.zoom(1 / 1.5);
    else return;
    event.preventDefault();
    changed();
  };
  field.onwheel = (event) => {
    event.preventDefault();
    const rect = field.getBoundingClientRect();
    view.zoom(
      Math.exp(-event.deltaY * 0.0016),
      event.clientX - rect.left,
      event.clientY - rect.top,
    );
    changed();
  };
  const pointers = new Map<number, Point>();
  field.onpointerdown = (event) => {
    if (event.button !== 0 || pointers.size >= 2) return;
    field.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  };
  field.onpointermove = (event) => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    const other = Array.from(pointers.values()).find((v) => v !== point);
    const [x, y] = point;
    if (other) {
      const [u, v] = other;
      const rect = field.getBoundingClientRect();
      const distance = Math.hypot(x - u, y - v);
      if (distance > 2)
        view.zoom(
          Math.hypot(event.clientX - u, event.clientY - v) / distance,
          u - rect.left,
          v - rect.top,
        );
    } else view.move(event.clientX - x, event.clientY - y);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    changed();
  };
  field.onpointerup =
    field.onpointercancel =
    field.onlostpointercapture =
      (event) => {
        pointers.delete((event as PointerEvent).pointerId);
      };
}
