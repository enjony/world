import type { Game } from "./game";

// Preserve a horizontal angle of about 32 degrees on tall phones when
// the chase camera cannot back away from a wall or a passing coach.
export function walkingFov(aspect: number, base: number) {
  return aspect >= 0.44
    ? base
    : Math.max(base, Math.min(80, (360 / Math.PI) * Math.atan(0.285 / aspect)));
}

type Travel = Pick<
  Game,
  | "speed"
  | "manualView"
  | "firstPerson"
  | "driving"
  | "flying"
  | "biking"
  | "boating"
  | "falling"
  | "relocations"
>;

// A small change in lens angle makes acceleration legible without banking
// the horizon or changing the aim, the controls, or the collision probe.
export class ChaseMotion {
  private location = -1;
  private widening = 0;
  private limit = Infinity;

  lens(g: Travel, dt: number, reduced: boolean) {
    if (this.location !== g.relocations || reduced || g.firstPerson) {
      this.location = g.relocations;
      this.widening = 0;
      this.limit = Infinity;
    }
    if (reduced || g.firstPerson) return 0;
    const speed = Math.max(0, g.speed);
    const [start, span, degrees] = g.flying
      ? [20, 60, 5.2]
      : g.driving
        ? [4, 18, 4.6]
        : g.biking
          ? [9, 28, 4.2]
          : g.boating
            ? [5, 10, 2.8]
            : [5, 5, 1.7];
    const v = Math.min(1, Math.max(0, (speed - start) / span));
    const target = g.falling || g.manualView > 0 ? 0 : v * v * (3 - 2 * v) * degrees;
    this.widening += (target - this.widening) * (1 - Math.exp(-6 * dt));
    if (Math.abs(this.widening - target) < 0.003) this.widening = target;
    return this.widening;
  }
  // Retract immediately at a wall. After passing it, settle back to the
  // original framing instead of moving several metres in a single frame.
  clearance(ideal: number, safe: number, dt: number, enabled: boolean, target = ideal) {
    if (!enabled) {
      this.limit = Infinity;
      return safe;
    }
    const previous = Math.min(this.limit, ideal);
    const step = dt * 13;
    this.limit = Math.min(safe, previous + step, Math.max(target, previous - step));
    if (this.limit >= ideal - 0.001) this.limit = Infinity;
    return Math.min(this.limit, safe);
  }
}
