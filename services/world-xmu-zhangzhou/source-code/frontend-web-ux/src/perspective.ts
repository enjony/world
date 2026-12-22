import { clamp, type Journey } from "./journey";
import type { Eye } from "./world";

export type Viewpoint = "first" | "third";
export type Suit = "egret" | "lanyu";
const prefix = "world-xmu-zhangzhou:";
export function preference<T extends string>(key: string, primary: T, alternate: T): T {
  try {
    if (localStorage.getItem(prefix + key) === alternate) return alternate;
  } catch {
    /* Private mode can restrict local storage. */
  }
  return primary;
}
export function remember(key: string, value: string) {
  try {
    localStorage.setItem(prefix + key, value);
  } catch {
    /* Session only. */
  }
}

// The walker and the lens have separate poses. Orbiting in place leaves the
// body facing its last direction of travel. A raised lens looks down at it.
export class FollowCamera {
  private length = Infinity;
  private last = -1;
  private x = 0;
  private z = 0;
  settling = false;
  reset() {
    this.last = -1;
    this.settling = false;
  }
  view(j: Journey, time: number): Eye {
    const { eye, feet } = j;
    const bike = j.mode === "bike",
      distance = j.inAir ? 5.6 : bike ? 5.05 : 4.32;
    const tilt = clamp(0.263 - 0.72 * eye.pitch, -0.145, 1.37);
    const dx = -Math.sin(eye.yaw) * Math.cos(tilt),
      dz = Math.cos(eye.yaw) * Math.cos(tilt),
      dy = Math.sin(tilt);
    const base = feet + (bike ? 1.17 : 1.04);
    const steps = Math.ceil(distance / 0.16);
    let clear = distance;
    for (let i = 1; i <= steps; i++) {
      const t = (distance * i) / steps;
      if (!j.nav.cameraClear(eye.x + dx * t, base + dy * t, eye.z + dz * t)) {
        clear = (distance * (i - 1)) / steps;
        break;
      }
    }
    const jump = this.last < 0 || Math.hypot(eye.x - this.x, eye.z - this.z) > 8;
    const elapsed = clamp(time - this.last, 0, 0.15);
    this.x = eye.x;
    this.z = eye.z;
    this.last = time;
    // Pull in immediately at a wall. Ease out when emerging from an arcade.
    this.length =
      jump || clear < this.length ? clear : clear + (this.length - clear) * Math.exp(-10 * elapsed);
    this.settling = clear - this.length > 0.012;
    if (!this.settling) this.length = clear;
    const arm = this.length;
    // Use the physical eye in narrow gaps. Keep the preferred viewpoint.
    if (arm < 1.5) return eye;
    const fraction = clamp((arm - 1.5) / 2.3, 0, 1);
    return {
      x: eye.x + dx * arm,
      y: base + dy * arm,
      z: eye.z + dz * arm,
      pitch: -tilt + 0.144 * fraction + Math.max(0, eye.pitch - 0.57) * 0.7,
      yaw: eye.yaw,
      fov: Math.max(57, eye.fov) + 12 * (1 - fraction),
    };
  }
}
