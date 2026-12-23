// A resting camera needs no animation callback. Keep a lower cadence for
// ripples when a nearby part of the lake intersects the camera frustum.
type Motion = "active" | "water" | "still";
type Update = (now: number, elapsed: number) => Motion;

export class FrameLoop {
  private pending?: number;
  private previous?: number;
  private nextWater = 0;
  private running = false;
  constructor(private readonly update: Update) {}

  start() {
    this.running = true;
    this.frame(performance.now());
  }
  // Pointer, keyboard and asset events share one pending frame. They also
  // interrupt a water-only interval, so inputs always get the next repaint.
  readonly wake = () => {
    this.nextWater = 0;
    if (this.running && !document.hidden) {
      this.previous ??= performance.now();
      this.schedule();
    }
  };
  private schedule() {
    this.pending ??= requestAnimationFrame(this.frame);
  }
  private stop() {
    if (this.pending !== undefined) cancelAnimationFrame(this.pending);
    this.pending = this.previous = undefined;
    this.nextWater = 0;
  }
  private readonly frame = (now: number) => {
    this.pending = undefined;
    if (document.hidden) {
      this.stop();
      return;
    }
    if (now + 1 < this.nextWater) {
      this.schedule();
      return;
    }
    const elapsed = Math.max(0, Math.min(0.16, (now - (this.previous ?? now)) * 0.001));
    this.previous = now;
    const motion = this.update(now, elapsed);
    if (motion === "still" && this.pending === undefined) {
      this.previous = undefined;
      return;
    }
    if (motion === "water" && this.pending === undefined) {
      const interval = 1000 / 30;
      this.nextWater = (now - this.nextWater < interval ? this.nextWater : now) + interval;
    } else this.nextWater = 0;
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
