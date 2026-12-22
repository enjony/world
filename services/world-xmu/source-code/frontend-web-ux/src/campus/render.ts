// OrbitControls can dispatch more than one change per refresh. Draw at most
// 30 times per second while interacting and restore full detail once at rest.
export function campusRenderer(paint: (moving: boolean) => void, settled: () => void) {
  let frame = 0;
  let last = -Infinity;
  let timer = 0;
  let moving = false;

  function draw() {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    frame = timer = 0;
    if (document.hidden) return;
    paint(false);
    if (moving) {
      moving = false;
      settled();
    }
  }
  function render(time: number) {
    frame = 0;
    if (document.hidden) return;
    if (time - last < 1000 / 30 - 1) {
      frame = requestAnimationFrame(render);
      return;
    }
    last = time;
    paint(true);
  }
  function move() {
    if (document.hidden) return;
    moving = true;
    if (!frame) frame = requestAnimationFrame(render);
    window.clearTimeout(timer);
    timer = window.setTimeout(draw, 150);
  }
  document.addEventListener("visibilitychange", draw);
  return { draw, move };
}
