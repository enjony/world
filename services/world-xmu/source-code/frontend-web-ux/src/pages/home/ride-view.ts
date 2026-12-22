import * as T from "three";
import type { Game } from "./game";
import { coachPose, type Bus } from "./transit-fleet";
import { sample } from "./transit-path";
import { cabin } from "./ride-cabin";

const clamp = T.MathUtils.clamp;
export const seats = ["前排", "右窗", "左窗", "跟车"] as const;

export class RideView {
  readonly cabin;
  seat = 0;
  private yaw = 0;
  private tilt = 0;
  private lastSpeed = 0;
  private point = new T.Vector3();
  private aim = new T.Vector3();
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  constructor(scene: T.Scene) {
    this.cabin = cabin(scene);
  }
  get inside() {
    return this.seat !== 3;
  }
  select(seat: number) {
    this.seat = (seat + seats.length) % seats.length;
    this.yaw = this.tilt = 0;
  }
  hide() {
    this.cabin.room.visible = false;
    this.lastSpeed = 0;
    this.cabin.straps.rotation.z = 0;
    this.select(0);
  }
  pan(dx: number, dy: number) {
    const limit = this.inside ? 1.18 : Math.PI;
    this.yaw = clamp(this.yaw + dx, -limit, limit);
    this.tilt = clamp(this.tilt + dy, -0.58, 0.49);
  }
  place(g: Game, b: Bus, blend: number, dt: number) {
    const s = b.previous + (b.s - b.previous) * blend;
    const { track, scale } = b;
    const p = coachPose(track, s, scale);
    const front = sample(track, s + 2.808 * scale);
    const back = sample(track, s - 2.948 * scale);
    const pitch = Math.atan2(front.y - back.y, 5.756 * scale);
    const { room, straps } = this.cabin;
    room.position.set(p.x, (front.y + back.y) * 0.5 + 0.07 * scale * Math.sin(pitch), p.z);
    room.rotation.set(0, -Math.atan2(p.dz, p.dx), pitch, "YXZ");
    room.scale.setScalar(scale);
    room.updateMatrix();
    g.player.x = p.x;
    g.player.z = p.z;
    g.player.yaw = Math.atan2(p.dx, -p.dz);
    g.view = g.player.yaw + this.angle;
    g.speed = b.speed;
    g.passengerY = p.y;
    const acceleration = (b.speed - this.lastSpeed) / Math.max(0.01, dt);
    this.lastSpeed = b.speed;
    straps.rotation.z = this.reduced.matches
      ? 0
      : T.MathUtils.damp(straps.rotation.z, clamp(-acceleration / 9.81, -0.2, 0.25), 4, dt);
  }
  private get angle() {
    return this.yaw + (this.seat === 1 ? 1.48 : this.seat === 2 ? -1.48 : 0);
  }
  compose(camera: T.PerspectiveCamera) {
    const { room } = this.cabin;
    room.visible = this.inside;
    const portrait = camera.aspect < 0.85;
    const fov = this.inside ? (portrait ? 79 : 68) : portrait ? 66 : 59;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const side = this.seat === 1 ? 1 : this.seat === 2 ? -1 : 0;
    const a = this.angle;
    if (this.inside) {
      if (side) this.point.set(1.86, 1.881, side * 0.652);
      else this.point.set(3.694, 1.845, 0.132);
      this.aim
        .set(Math.cos(a), Math.tan(this.tilt - (side ? 0.044 : 0.077)), Math.sin(a))
        .add(this.point);
    } else {
      const length = portrait ? 15 : 11.5;
      this.point.set(
        -length * Math.cos(a),
        4.21 + 6 * Math.max(-0.16, -this.tilt),
        -length * Math.sin(a),
      );
      this.aim.set(1, 1.22, 0);
    }
    camera.position.copy(this.point.applyMatrix4(room.matrix));
    camera.lookAt(this.aim.applyMatrix4(room.matrix));
  }
}
