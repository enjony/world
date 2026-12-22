// Mobile browsers can omit click for either contact in a two-finger
// gesture. Activate at release, including when the stick is still down.
// Leave native mouse, keyboard and assistive clicks on the same buttons.
export function touchActions(hud: HTMLElement) {
  let taps = new WeakMap<HTMLButtonElement, number>();
  const button = (e: Event) =>
    e.target instanceof Element ? e.target.closest<HTMLButtonElement>("button:not(.touch)") : null;
  hud.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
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
    "touchend",
    (e) => {
      // Cancel the browser's follow-up click at its source. A tap on
      // Pause can otherwise hit Close in the newly opened dialog.
      if (button(e) && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  return () => {
    taps = new WeakMap();
  };
}
