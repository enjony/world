import { clamp, foyer } from "./survey";
import { support } from "./landform";
import type { Explorer } from "./player";
import type { Eye } from "./world";

// Probe along the entire arm. The static collision index leaves a gap for
// A3's sliding doors, which must also stop the camera while closed.
function reach(player: Explorer, eye: Eye, x: number, y: number, z: number, length: number) {
  const count = Math.ceil(length / 0.18);
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const u = eye.x + x * t,
      v = eye.z + z * t,
      h = eye.y + y * t;
    if (
      h < support(u, v) + 0.25 ||
      (Math.abs(v - foyer.door) < 0.22 &&
        h < foyer.ceiling &&
        Math.abs(u) < foyer.halfDoor &&
        Math.abs(u) + 0.2 > foyer.halfDoor * player.door) ||
      // Widen the last part of the sweep to keep nearby gateposts off the lens.
      !player.nav.clear(u, v, h - 0.2, 0.2 + 0.29 * t ** 3, 0.4)
    )
      return (length * (i - 1)) / count;
  }
  return length;
}

// Smooth only the arm, never the player's position or heading. Retraction
// is immediate at obstructions, while the return to full reach is damped.
export class FollowCamera {
  private length = 0;
  private time = -1;
  private x = 0;
  private z = 0;
  settling = false;
  visible = false;

  reset() {
    this.time = -1;
    this.settling = this.visible = false;
  }

  follow(player: Explorer, now: number, aspect: number): Eye {
    const eye = player.eye;
    const air = player.ride === "fly",
      bike = player.ride === "bike";
    const target = (air ? 6.25 : bike ? 5.25 : 4.55) + clamp(1 / aspect - 1, 0, 1.7) * 0.85;
    const orbit = clamp(eye.pitch - (air ? 0.19 : 0.145), -1.43, air ? 1.12 : 0.22);
    const back = Math.cos(orbit);
    const x = Math.sin(eye.yaw) * back,
      z = Math.cos(eye.yaw) * back,
      y = -Math.sin(orbit);
    const free = reach(player, eye, x * target, y * target, z * target, target);
    const dt = now - this.time;
    if (
      player.steady ||
      this.time < 0 ||
      dt < 0 ||
      dt > 0.3 ||
      Math.hypot(eye.x - this.x, eye.z - this.z) > dt * 45 + 0.1 ||
      free <= this.length + 0.01
    )
      this.length = free;
    else this.length += (free - this.length) * (1 - Math.exp(-8 * dt));
    this.time = now;
    this.x = eye.x;
    this.z = eye.z;
    this.settling = this.length < free - 0.01;
    // In tight spaces use the unobstructed eye, with hysteresis at the
    // threshold so passing a column cannot flicker through the backpack.
    this.visible = this.length > (this.visible ? 1.48 : 1.85);
    if (!this.visible) return eye;
    // Converge on the same sight line as the unoccluded postcard camera.
    const aim = air ? 24 : 12;
    const d = this.length;
    const pitch = Math.atan2(
      aim * Math.sin(eye.pitch) - y * d,
      aim * Math.cos(eye.pitch) + back * d,
    );
    // Reserve the bottom strip for controls at ordinary walking angles.
    const feet = Math.atan2(player.feet - eye.y - y * d, back * d);
    const framing = feet + (aspect < 1 ? 0.5 : 0.425);
    const ground = clamp((0.48 - eye.pitch) / 0.26, 0, 1);
    return {
      x: eye.x + x * d,
      y: eye.y + y * d,
      z: eye.z + z * d,
      yaw: eye.yaw,
      door: eye.door,
      pitch: pitch - ground * clamp(pitch - framing, 0, 0.16),
    };
  }
}
