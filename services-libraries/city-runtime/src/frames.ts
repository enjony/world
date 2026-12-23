type Clock = {
  now(): number;
  request(callback: FrameRequestCallback): number;
  cancel(frame: number): void;
  delay(callback: () => void, ms: number): number;
  clear(timer: number): void;
};

const browser: Clock = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (frame) => cancelAnimationFrame(frame),
  delay: (callback, ms) => window.setTimeout(callback, ms),
  clear: (timer) => window.clearTimeout(timer),
};

// A city has no simulation to advance at rest. Water, foliage and vehicle
// decorations share the visible motion frames. A failed district/model read
// can wake the scene at its actual retry deadline without polling the GPU.
export function cityFrames(tick: (now: number, seconds: number) => boolean, clock = browser) {
  let enabled = false,
    drawing = false,
    frame: number | undefined,
    last: number | undefined,
    due = 0,
    timer: number | undefined;
  const deadlines = new Set<number>();

  function wake() {
    if (!enabled || drawing || frame !== undefined) return;
    last ??= clock.now();
    frame = clock.request(step);
  }
  function step(now: number) {
    frame = undefined;
    // Keep the same walking speed on high-refresh displays. Count the time
    // between simulation steps, including refreshes that we skip.
    if (now + 1 < due) return wake();
    const interval = 1000 / 60;
    due = (due && now - due < interval ? due : now) + interval;
    const delta = Math.min(0.1, Math.max(0, (now - last!) * 0.001));
    // A scene refresh may mark the picture dirty while assembling this very
    // frame. Async arrivals run after tick and can request their own frame.
    drawing = true;
    let again = false;
    try {
      again = tick(now, delta) && enabled;
    } finally {
      drawing = false;
      last = again ? now : undefined;
    }
    if (again) wake();
  }
  function arm() {
    if (timer !== undefined) clock.clear(timer);
    timer = undefined;
    if (!enabled || !deadlines.size) return;
    const next = Math.min(...deadlines);
    timer = clock.delay(
      () => {
        timer = undefined;
        const now = clock.now();
        for (const at of deadlines) if (at <= now) deadlines.delete(at);
        arm();
        wake();
      },
      Math.max(0, Math.ceil(next - clock.now())),
    );
  }
  function retryAt(at: number) {
    deadlines.add(at);
    arm();
  }
  function pause() {
    enabled = false;
    if (frame !== undefined) clock.cancel(frame);
    frame = last = undefined;
    due = 0;
    arm();
  }
  function resume() {
    if (enabled) return;
    enabled = true;
    const now = clock.now();
    for (const at of deadlines) if (at <= now) deadlines.delete(at);
    arm();
    wake();
  }
  return { pause, resume, wake, retryAt };
}

type Pose = { x: number; z: number; pitch: number; yaw: number; under?: true };
type CameraView = { aerial: boolean; radius: number; tilt: number; yaw: number };

// Compare the actual pose, including pointer gestures between frames. A held
// key against a wall or a network retry need not resubmit an identical view.
export function viewChanged(p: Pose, view: CameraView) {
  const last = { ...p };
  const orbit = { ...view };
  return () => {
    if (
      last.x === p.x &&
      last.z === p.z &&
      last.pitch === p.pitch &&
      last.yaw === p.yaw &&
      last.under === p.under &&
      orbit.aerial === view.aerial &&
      orbit.radius === view.radius &&
      orbit.tilt === view.tilt &&
      orbit.yaw === view.yaw
    )
      return false;
    last.x = p.x;
    last.z = p.z;
    last.pitch = p.pitch;
    last.yaw = p.yaw;
    last.under = p.under;
    orbit.aerial = view.aerial;
    orbit.radius = view.radius;
    orbit.tilt = view.tilt;
    orbit.yaw = view.yaw;
    return true;
  };
}
