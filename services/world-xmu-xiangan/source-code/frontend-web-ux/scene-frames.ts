// Orbit events, resize and texture completion can all change the same frame.
// Fold them into the next tour or player update, or paint once at rest.
export class SceneFrames {
  private pending?: number;
  private step?: FrameRequestCallback;
  private dirty = false;
  private due = 0;
  private rate = 30;
  private away = false;

  constructor(private readonly render: () => void) {
    window.addEventListener("pagehide", () => {
      this.away = true;
      this.cancel();
    });
    window.addEventListener("pageshow", () => {
      if (!this.away) return;
      this.away = false;
      this.request();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.cancel();
      else this.request();
    });
  }

  get visible() {
    return !this.away && !document.hidden;
  }
  get animating() {
    return this.step !== undefined;
  }
  private schedule() {
    if (this.visible) this.pending ??= requestAnimationFrame(this.frame);
  }
  readonly request = () => {
    this.dirty = true;
    this.schedule();
  };
  animate(step: FrameRequestCallback, rate: 30 | 60) {
    this.step = step;
    this.rate = rate;
    this.schedule();
  }
  cancel() {
    if (this.pending !== undefined) cancelAnimationFrame(this.pending);
    this.pending = this.step = undefined;
    this.due = 0;
    this.rate = 30;
    if (this.dirty) this.schedule();
  }

  // The first view and discrete jumps are synchronous. Consume any orbit
  // change already queued by controls.update() for this same camera.
  readonly draw = () => {
    this.dirty = false;
    if (this.pending !== undefined && !this.step) this.cancel();
    if (this.visible) this.render();
  };
  private readonly frame = (now: number) => {
    this.pending = undefined;
    if (!this.visible) return;
    if (now + 1 < this.due) {
      this.schedule();
      return;
    }
    const interval = 1000 / this.rate;
    this.due = (now - this.due < interval / 2 ? this.due : now) + interval;
    const step = this.step;
    this.step = undefined;
    step?.(now);
    if (this.dirty) this.draw();
  };
}
