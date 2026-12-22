// A fixed simulation step is independent of presentation. The callback returns
// false after the final still frame. No polling timer runs while the scene rests.
export class FrameLoop {
  private pending: number | undefined;
  private next = 0;
  constructor(
    private readonly update: (now: number) => boolean,
    public rate: 30 | 60,
  ) {}

  readonly wake = () => {
    if (this.pending === undefined && !document.hidden)
      this.pending = requestAnimationFrame(this.run);
  };

  stop() {
    if (this.pending !== undefined) cancelAnimationFrame(this.pending);
    this.pending = undefined;
    this.next = 0;
  }

  private readonly run = (now: number) => {
    this.pending = undefined;
    if (document.hidden) return;
    if (now + 1 < this.next) return this.wake();
    const interval = 1000 / this.rate;
    // Keep the phase across 60/90/120 Hz and discard a backlog after suspension.
    this.next = (now - this.next < interval ? this.next : now) + interval;
    if (this.update(now)) this.wake();
  };
}
