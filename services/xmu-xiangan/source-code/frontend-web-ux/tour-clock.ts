const durationMs = 42_000;

export class TourClock {
  private lastFrame = 0;
  private elapsed = 0;

  get progress() {
    return this.elapsed / durationMs;
  }

  resume(now: number) {
    this.lastFrame = now;
  }

  advance(now: number) {
    // A queued animation frame can predate the click that resumed the tour.
    if (now > this.lastFrame) {
      this.elapsed = Math.min(durationMs, this.elapsed + (now - this.lastFrame));
      this.lastFrame = now;
    }
    return this.progress;
  }

  reset() {
    this.elapsed = 0;
  }
}
