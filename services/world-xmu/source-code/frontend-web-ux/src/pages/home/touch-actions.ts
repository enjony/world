// Mobile browsers can omit click for either contact in a two-finger
// gesture. Activate at release, including when the stick is still down.
// Leave native mouse, keyboard and assistive clicks on the same buttons.
export function touchActions(hud: HTMLElement) {
  let taps = new WeakMap<HTMLButtonElement, number>();
  let touch = false;
  const button = (e: Event) =>
    e.target instanceof Element ? e.target.closest<HTMLButtonElement>("button:not(.touch)") : null;
  hud.addEventListener("pointerdown", (e) => {
    touch = e.pointerType === "touch";
    if (!touch) return;
    const action = button(e);
    if (!action || action.disabled || taps.has(action)) return;
    action.setPointerCapture(e.pointerId);
    taps.set(action, e.pointerId);
  });
  function finish(e: PointerEvent) {
    const action = button(e);
    if (!action || taps.get(action) !== e.pointerId) return;
    taps.delete(action);
    if (e.type === "pointerup" && action.contains(document.elementFromPoint(e.clientX, e.clientY)))
      action.click();
  }
  hud.addEventListener("pointerup", finish);
  hud.addEventListener("pointercancel", finish);
  hud.addEventListener("lostpointercapture", finish);
  hud.addEventListener(
    "click",
    (e) => {
      // Safari can send a compatibility MouseEvent with no pointerType.
      // Keyboard, assistive activation and click() have a detail of zero.
      if (touch && e.detail && button(e)) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
  return () => {
    taps = new WeakMap();
  };
}
