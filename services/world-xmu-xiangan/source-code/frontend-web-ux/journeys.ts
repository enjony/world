import { distance, landmarks, spawn, type Point } from "./places";

export const gates = landmarks.slice(0, 3).map((p) => ({ ...p.landing!, name: p.name }));
export const seconds = 48;

// A run counts visits in order only. Pauses neither earn nor spend time.
export class Run {
  index = 0;
  private accumulated = 0;
  private since: number | null = null;
  constructor(now: number) {
    this.since = now;
  }
  elapsed(now: number) {
    return (this.accumulated + (this.since == null ? 0 : Math.max(0, now - this.since))) / 1000;
  }
  pause(now: number) {
    if (this.since == null) return;
    this.accumulated += Math.max(0, now - this.since);
    this.since = null;
  }
  resume(now: number) {
    this.since ??= now;
  }
  get active() {
    return this.since != null;
  }
  advance(p: Point, now: number) {
    if (!this.active || this.index >= gates.length) return;
    if (this.elapsed(now) >= seconds) {
      this.pause(now);
      return "expired";
    }
    if (distance(p, gates[this.index]) > 5) return;
    this.index++;
    if (this.index === gates.length) {
      this.pause(now);
      return "finish";
    }
    return "pass";
  }
}

// A game-only sightseeing line on the paved section of the south axis.
// Passengers may disembark between stops. This is not a real timetable.
export const shuttle = [
  { ...spawn, name: "南门广场" },
  { x: -50, z: 305, name: "南门" },
  { x: -56, z: 250, name: "林荫道" },
  { x: -64, z: 203, name: "图书馆南阶" },
];
export type JourneyData = { stamps: string[]; photos: string[]; best: number | null };
export function isProgress(v: unknown): v is JourneyData {
  const data = v as JourneyData;
  const valid = (array: unknown) =>
    Array.isArray(array) &&
    array.length <= landmarks.length &&
    array.every((k) => landmarks.some((p) => p.key === k)) &&
    new Set(array).size === array.length;
  return (
    !!data &&
    valid(data.stamps) &&
    valid(data.photos) &&
    (data.best === null || (Number.isFinite(data.best) && data.best > 0 && data.best <= seconds))
  );
}
