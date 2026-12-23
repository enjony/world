import type { Game } from "./game";

// Preserve a horizontal angle of about 32 degrees on tall phones when
// the chase camera cannot back away from a wall or a passing coach.
export function walkingFov(aspect: number, base: number) {
  return aspect >= 0.44
    ? base
    : Math.max(base, Math.min(80, (360 / Math.PI) * Math.atan(0.285 / aspect)));
}

// A rider can head sideways across the view at speed. Look ahead along
// that path for parked coaches and corners that would cut across the boom.
// This is only a preference. The current camera ray always has priority.
export function ridingTarget(
  ideal: number,
  speed: number,
  blocked: (back: number, ahead: number) => boolean,
) {
  if (speed < 2) return ideal;
  let target = ideal;
  const step = Math.min(1.2, speed * 0.08);
  for (let i = 1; i <= 7; i++) {
    const ahead = i * step;
    const margin = ((ahead - step) / speed) * 13;
    if (margin >= target) break;
    for (let back = 0.5; back < target - margin; back += 1.15) {
      if (!blocked(back, ahead)) continue;
      target = Math.min(target, back - 0.26 + margin);
      break;
    }
  }
  return target;
}

// The camera must be clear before it can rise past a walker's shoulder.
// Keep the last tested point. If even the first sample hits, the caller
// checks the shorter fallback after easing the boom.
export function cameraReach(
  ideal: number,
  ground: "bike" | "walk" | "stairs" | undefined,
  blocked: (back: number) => boolean,
) {
  // A coarse step can miss a stair rail or lose the last clear shoulder view.
  const stairs = ground === "stairs";
  let clear = stairs ? 0.22 : 0.48;
  for (let back = stairs ? 0.32 : 0.5; back < ideal; back += stairs ? 0.1 : 0.24) {
    if (blocked(back)) {
      if (ground === "walk" || stairs) return clear;
      return ground === "bike" ? back - 0.26 : Math.max(0.48, back - 0.22);
    }
    clear = back;
  }
  return ideal;
}

// Leave the camera on the same bearing. As the boom retracts, lift the
// eye over the player instead of ending up against the helmet. Check the
// space above in small steps so we never jump through a thin ceiling.
export function groundCameraLift(
  back: number,
  blocked: (rise: number) => boolean,
  riding: boolean,
  portrait: boolean,
) {
  const range = riding ? 3.95 : 2.85;
  if (back >= range) return 0;
  const t = Math.min(1, (range - back) / (range - 0.5));
  const height = riding ? (portrait ? 4.5 : 3.8) : 3.25;
  const rise = height * t * t * (3 - 2 * t);
  const steps = Math.ceil(rise / 0.21);
  for (let i = 1; i <= steps; i++) {
    if (blocked((i * rise) / steps)) return ((i - 1) * rise) / steps;
  }
  return rise;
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
