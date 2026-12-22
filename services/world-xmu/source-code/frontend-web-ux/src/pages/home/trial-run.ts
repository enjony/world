import { line, type Course } from "./trial-courses";
import type { Point } from "./game";

export type Timecard = {
  time: number;
  splits: number[];
  centers: number;
  contacts: number;
};
type Sample = Point & { y: number };
export const cleanWidth = 0.42;
export const maxSeconds = 120;
const scoreKey = (c: Course) => "world-xmu:trial:v1:" + c.id;
export const clockText = (ms: number) => (ms / 1000).toFixed(2) + " 秒";
export const medal = (c: Course, ms: number) =>
  ms <= c.gold * 1000 ? "金牌" : ms <= c.silver * 1000 ? "银牌" : "铜牌";

export function personalBest(course: Course): Timecard | undefined {
  try {
    const card: Timecard = JSON.parse(localStorage.getItem(scoreKey(course)) ?? "null");
    if (
      card &&
      Number.isSafeInteger(card.time) &&
      card.time > 0 &&
      card.time <= 600000 &&
      Number.isSafeInteger(card.centers) &&
      card.centers >= 0 &&
      card.centers <= course.gates.length &&
      Number.isSafeInteger(card.contacts) &&
      card.contacts >= 0 &&
      Array.isArray(card.splits) &&
      card.splits.length === course.gates.length &&
      card.splits.at(-1) === card.time &&
      card.splits.every((t, i) => Number.isSafeInteger(t) && t > (card.splits[i - 1] ?? 0))
    )
      return card;
  } catch {
    // A blocked or outdated local record should never prevent a run.
  }
}

export function recordRun(course: Course, card: Timecard) {
  try {
    const best = personalBest(course);
    if (best && best.time <= card.time) return "kept";
    localStorage.setItem(scoreKey(course), JSON.stringify(card));
    return "record";
  } catch {
    return "unavailable";
  }
}

// Runs use simulation time, including every substep of a slow frame. There
// is no penalty for a paused tab or for waiting for a model to arrive.
export class TrialRun {
  readonly splits: number[] = [];
  elapsed = 0;
  centers = 0;
  contacts = 0;
  missed = false;
  stopped = 0;
  centered = false;
  readonly previous: Sample;
  constructor(readonly course: Course) {
    const start = course.origin;
    this.previous = { x: start.x, y: start.altitude ?? 0, z: start.z };
  }
  get index() {
    return this.splits.length;
  }
  get target() {
    return this.course.gates[this.index];
  }
  get parking() {
    return this.course.id === "drive" && this.index === this.course.gates.length - 1;
  }
  get penalty() {
    return this.contacts * 2000 + (this.index - this.centers) * 350;
  }
  get score() {
    return Math.round(this.elapsed * 100) * 10 + this.penalty;
  }
  get finished() {
    return this.index === this.course.gates.length;
  }
  get expired() {
    return !this.finished && this.elapsed >= maxSeconds;
  }
  result(): Timecard | undefined {
    if (this.finished)
      return {
        time: this.score,
        splits: this.splits.slice(),
        centers: this.centers,
        contacts: this.contacts,
      };
  }
  step(dt: number, p: Point, height: number, speed: number, bumps = 0) {
    const g = this.target;
    if (!g || this.expired || dt <= 0) return;
    const a = this.previous;
    // Start on the first movement, so touch users have time to place both thumbs.
    if (!this.elapsed && p.x === a.x && p.z === a.z && (g.altitude === undefined || height === a.y))
      return;
    this.elapsed += dt;
    this.contacts += bumps;
    const n = line(this.course, this.index);
    const before = (a.x - g.x) * n.x + (a.z - g.z) * n.z;
    const after = (p.x - g.x) * n.x + (p.z - g.z) * n.z;
    const across = (x: number, z: number) => n.x * (z - g.z) - n.z * (x - g.x);
    const lateral = across(p.x, p.z);
    let hit = false,
      accuracy = 1,
      at = 1;
    if (this.parking) {
      const inside = Math.abs(after) <= 4.2 && Math.abs(lateral) <= this.course.width;
      this.stopped = inside && Math.abs(speed) < 0.25 ? this.stopped + dt : 0;
      this.missed = after > 4.2 || (Math.abs(after) <= 4.2 && !inside);
      hit = this.stopped >= 0.32;
      accuracy = Math.max(Math.abs(after) / 4.2, Math.abs(lateral) / this.course.width);
    } else {
      // Intersect the actual swept segment with the portal. A 300 km/h
      // fly-through cannot jump over a gate between two rendered frames.
      const crossed = before < 0 && after >= 0;
      if (crossed) at = -before / (after - before);
      // A missed gate remains available. Let the player turn or strafe
      // back into its plane without requiring a second full approach.
      const recover = this.missed && (Math.abs(after) <= 0.65 || (before > 0 && after <= 0));
      if (recover && after < 0 && before > 0) at = before / (before - after);
      if (crossed || recover) {
        const side = across(a.x + (p.x - a.x) * at, a.z + (p.z - a.z) * at);
        const up = g.altitude === undefined ? 0 : (a.y + (height - a.y) * at - g.altitude) / 9;
        accuracy = Math.hypot(side / this.course.width, up);
        hit = accuracy <= 1;
      }
      if (crossed && !hit) this.missed = true;
      if (after < -0.65) this.missed = false;
    }
    a.x = p.x;
    a.z = p.z;
    a.y = height;
    if (!hit || this.expired) return;
    this.centered = accuracy <= cleanWidth;
    const penalty = this.penalty + (this.centered ? 0 : 350);
    if (this.centered) this.centers++;
    const instant = this.elapsed - dt * (1 - at);
    if (this.index + 1 === this.course.gates.length) this.elapsed = instant;
    this.splits.push(Math.round(instant * 100) * 10 + penalty);
    this.missed = false;
  }
}
