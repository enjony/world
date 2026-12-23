const activeInterval = 1000 / 60;
const quietInterval = 1000 / 12;
const grace = 650;
const lead = 4;

type Clock = {
  performance: Pick<Performance, "now">;
  requestAnimationFrame(callback: FrameRequestCallback): number;
  cancelAnimationFrame(frame: number): void;
  setTimeout(callback: () => void, delay: number): number;
  clearTimeout(timer: number): void;
};

// Keep the traffic clock live between gestures. Only active play needs a
// callback on every refresh. Allow a little timer jitter before presentation.
export function playFrames(
  draw: (now: number, dt: number, paced: boolean, inputDt: number, refresh: boolean) => boolean,
  clock: Clock = window,
) {
  let frame: number | undefined;
  let timer: number | undefined;
  let running = false;
  let last: number | undefined;
  let next = 0;
  let quiet = false;
  let until = 0;
  let pressed: number | undefined;
  let refresh = false;
  // Assets may arrive in a stream. Acknowledge them on the next traffic
  // tick without restarting the fast input window for every texture.
  function invalidate() {
    refresh = true;
  }
  function request() {
    timer = undefined;
    if (running && frame === undefined) frame = clock.requestAnimationFrame(tick);
  }
  function tick(now: number) {
    frame = undefined;
    if (!running) return;
    if (now + (quiet ? lead : 1) < next) return request();
    const dt = last === undefined ? 0 : Math.max(0, now - last);
    last = now;
    // A key pressed between two traffic ticks did not start the player
    // walking at the beginning of that interval.
    const inputDt =
      pressed === undefined ? dt : Math.min(dt, Math.max(activeInterval, now - pressed));
    const paced = quiet;
    const settled = paced && pressed === undefined;
    pressed = undefined;
    const changed = refresh;
    refresh = false;
    const active = draw(now, dt, settled, inputDt, changed);
    if (!running) return;
    if (active) until = now + grace;
    quiet = now >= until;
    const interval = quiet ? quietInterval : activeInterval;
    // Follow the display clock without building up catch-up draws after
    // a long frame. Do not count deliberate gaps as slow GPU frames.
    next = (next === 0 || quiet !== paced || now - next >= interval ? now : next) + interval;
    const delay = next - clock.performance.now() - lead;
    if (quiet && delay > 0) timer = clock.setTimeout(request, delay);
    else request();
  }
  function wake() {
    if (!running) return;
    const now = clock.performance.now();
    until = now + grace;
    if (!quiet) return;
    pressed ??= now;
    next = 0;
    if (timer !== undefined) clock.clearTimeout(timer);
    request();
  }
  function play(enabled: boolean) {
    if (running === enabled) return;
    running = enabled;
    if (!enabled) {
      if (frame !== undefined) clock.cancelAnimationFrame(frame);
      if (timer !== undefined) clock.clearTimeout(timer);
      frame = timer = pressed = last = undefined;
      return;
    }
    next = 0;
    quiet = false;
    until = clock.performance.now() + grace;
    request();
  }
  return { play, wake, invalidate };
}
