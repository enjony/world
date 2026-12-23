// A fixed simulation step is independent of presentation. The callback returns
// false after the final still frame. No polling timer runs while the scene rests.
// Display timestamps can vary by a couple of milliseconds on adjacent
// refreshes. Allow this much lead without advancing the clock itself. A
// missed refresh must not trigger a burst of catch-up frames.
export function nextFrame(now: number, due: number, rate: 30 | 60) {
  const interval = 1000 / rate;
  if (now + 0.12 * interval < due) return;
  return (due && now - due < 0.48 * interval ? due : now) + interval;
}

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
    const next = nextFrame(now, this.next, this.rate);
    if (next === undefined) return this.wake();
    this.next = next;
    if (this.update(now)) this.wake();
  };
}
