// Ripples continue briefly after a nearby camera settles. The last visible
// wave stays on screen until input or a change to the scene wakes it.
type Motion = "active" | "water" | "still";
type Update = (now: number, elapsed: number, waterOnly: boolean) => Motion;
const waterInterval = 1000 / 20;
const rippleSeconds = 0.8;

export class FrameLoop {
  private pending?: number;
  private previous?: number;
  private timer?: number;
  private nextWater = 0;
  private nextActive = 0;
  private remaining = 0;
  private running = false;
  constructor(private readonly update: Update) {}

  start() {
    this.running = true;
    this.frame(performance.now());
  }
  // Pointer, keyboard and asset events share one pending frame. They also
  // interrupt a water-only interval, so inputs always get the next repaint.
  readonly wake = () => {
    // Keep the clock continuous when a drag interrupts each ripple frame.
    // Only a fully sleeping or suspended scene resets its elapsed time.
    if (this.nextWater) this.cancelWater();
    if (this.running && !document.hidden) {
      this.previous ??= performance.now();
      this.schedule();
    }
  };
  private readonly schedule = () => {
    this.timer = undefined;
    if (this.running && !document.hidden) this.pending ??= requestAnimationFrame(this.frame);
  };
  private cancelWater() {
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
    this.nextWater = 0;
  }
  private stop() {
    if (this.pending !== undefined) cancelAnimationFrame(this.pending);
    this.pending = this.previous = undefined;
    this.nextActive = 0;
    this.cancelWater();
  }
  private readonly frame = (now: number) => {
    this.pending = undefined;
    if (document.hidden) {
      this.stop();
      return;
    }
    if (now + 1 < Math.max(this.nextWater, this.nextActive)) {
      this.schedule();
      return;
    }
    const elapsed = Math.max(0, Math.min(0.16, (now - (this.previous ?? now)) * 0.001));
    this.previous = now;
    const waterOnly = this.nextWater !== 0;
    const motion = this.update(now, elapsed, waterOnly);
    // Movement uses real elapsed time. Extra display refreshes must not
    // double the cost of holding a key or steering on a 120 Hz screen.
    const interval = 1000 / 60;
    this.nextActive =
      motion === "active"
        ? (this.nextActive && now - this.nextActive < interval ? this.nextActive : now) + interval
        : 0;
    // Count displayed scene time, excluding background and long stalls.
    if (motion === "water") this.remaining = waterOnly ? this.remaining - elapsed : rippleSeconds;
    if (
      (motion === "still" || (motion === "water" && this.remaining < 0.001)) &&
      this.pending === undefined
    ) {
      this.cancelWater();
      this.previous = undefined;
      return;
    }
    if (motion === "water" && this.pending === undefined) {
      this.nextWater =
        (now - this.nextWater < waterInterval / 2 ? this.nextWater : now) + waterInterval;
      // Sleep through the intervening refreshes. Leave enough time for
      // the timer to queue a repaint at the next display boundary.
      const delay = this.nextWater - performance.now() - 7;
      if (delay > 0) {
        this.timer = window.setTimeout(this.schedule, delay);
        return;
      }
    } else this.cancelWater();
    this.schedule();
  };
  bind() {
    window.addEventListener("pagehide", () => {
      this.running = false;
      this.stop();
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) {
        this.running = true;
        this.wake();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stop();
      else this.wake();
    });
  }
}
