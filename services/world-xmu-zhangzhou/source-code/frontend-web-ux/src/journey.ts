import { lakeTrail, trailStart } from "./lake-trail";
import { circuit, origin, places, placeFor, towerForecourt, type Place } from "./places";
import { distance, type Point } from "./survey";
import { Navigation } from "./navigation";
import type { Eye } from "./world";

export const saveKey = "world-xmu-zhangzhou:walk:v1";
export type Mode = "walk" | "bike" | "fly" | "landing";
export type Intent = { forward: number; right: number; up: number; run: boolean };
export const neutral = (): Intent => ({ forward: 0, right: 0, up: 0, run: false });
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const ease = (a: number, b: number, r: number, dt: number) => b + (a - b) * Math.exp(-r * dt);
export const angle = (yaw: number) => Math.atan2(Math.sin(yaw), Math.cos(yaw));
export const stepTime = 1 / 60;
const pond = placeFor("lotus")!;
// Hold a natural portrait of the lake at the overlook. Walking back to
// the path gently opens the lens again without a fixed camera cut.
function walkingFov(p: Point) {
  if (distance(origin, p) < 3) return 52.8;
  // Fit the full height of the biochemistry tower from its small forecourt.
  const tower = clamp((distance(p, towerForecourt) - 1.3) / 9, 0, 1);
  if (tower < 1) return 70 - 12 * tower * tower * (3 - 2 * tower);
  const reach = clamp((distance(p, pond) - 1.3) / 8, 0, 1);
  return 35 + 23 * reach * reach * (3 - 2 * reach);
}
type Event = (text: string, success?: boolean) => void;
export function clock(seconds: number) {
  const t = Math.floor(seconds * 100);
  return [Math.floor(t / 6000), Math.floor(t / 100) % 60, t % 100]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export class Journey {
  readonly eye: Eye = {
    x: origin.x,
    y: 1.68,
    z: origin.z,
    yaw: origin.yaw,
    pitch: origin.pitch,
    fov: 52.8,
  };
  mode: Mode = "walk";
  feet = 0;
  dusk = false;
  sound = false;
  goal: Place | undefined;
  trail: number | undefined;
  stamps = new Set<string>();
  best = 0;
  race: { index: number; time: number; started: boolean } | undefined;
  last = 0;
  travelled = 0;
  private lastGround = { x: origin.x, z: origin.z, y: 0 };
  private dx = 0;
  private dz = 0;
  private dy = 0;
  private phase = 0;
  private launch = 0;
  private bob = 0;
  private cooldown = 0;
  private walked = 0;
  bikeSteer = 0;
  wheelAngle = 0;
  crankAngle = 0;
  heading = origin.yaw;
  private horizon = 0;
  private pos: Point = { x: origin.x, z: origin.z };
  constructor(
    readonly nav: Navigation,
    private tell: Event = () => {},
  ) {
    this.moveTo(origin);
  }
  get next() {
    if (this.trail !== undefined) return lakeTrail[this.trail];
    return this.race ? circuit[this.race.index] : this.goal;
  }
  get speed() {
    return Math.hypot(this.dx, this.dz);
  }
  // Continue coasting, automatic takeoff/landing and camera easing after
  // releasing a key. Sub-pixel tails must not keep the renderer awake.
  get inMotion() {
    if (this.dx || this.dz || this.mode === "landing") return true;
    if (this.inAir && (this.launch > 0 || Math.abs(this.dy) > 0.005)) return true;
    const riding = this.mode === "bike";
    if (riding && (this.horizon > 0 || Math.abs(this.bikeSteer) > 0.0005)) return true;
    const lens = this.inAir ? 70 : riding ? 65 : walkingFov(this.eye);
    return (
      Math.abs(this.eye.fov - lens) > 0.025 ||
      this.bob > 0.01 ||
      Math.abs(this.eye.y - this.feet - (riding ? 1.61 : 1.68)) > 0.001
    );
  }
  get inAir() {
    return this.mode === "fly" || this.mode === "landing";
  }
  get altitude() {
    return this.feet - this.nav.land.elevation(this.eye.x, this.eye.z);
  }
  look(right: number, up: number) {
    this.eye.yaw = angle(this.eye.yaw + right);
    if (up) this.horizon = 0;
    this.eye.pitch = clamp(this.eye.pitch + up, -1.49, 1.46);
  }
  moveTo(
    target: Point,
    yaw = "yaw" in target ? Number(target.yaw) : this.eye.yaw,
    pitch = "pitch" in target ? Number(target.pitch) : 0.06,
  ) {
    const p = this.nav.nearest(target);
    if (!p) {
      this.tell("这里无法落脚，请选择附近的路面");
      return false;
    }
    this.quit();
    this.goal = undefined;
    this.lastGround = p;
    this.mode = "walk";
    this.heading = yaw;
    this.crankAngle = this.bikeSteer = this.wheelAngle = this.horizon = 0;
    this.walked = this.dx = this.dy = this.dz = this.phase = this.bob = this.launch = 0;
    this.feet = p.y;
    this.pos = { x: p.x, z: p.z };
    Object.assign(this.eye, { x: p.x, y: p.y + 1.68, z: p.z, yaw, pitch, fov: walkingFov(p) });
    return true;
  }
  beginTrail() {
    if (!this.moveTo(trailStart)) return;
    this.trail = 0;
    this.tell("湖畔寻桥 · 跟随箭头，步行或骑车过六座桥");
  }
  get bridgesVisited() {
    return this.trail ? lakeTrail[this.trail - 1]!.completed : 0;
  }
  start() {
    this.race = undefined;
    this.moveTo(origin, 0, 0.045);
    this.last = 0;
    this.race = { index: 0, time: 0, started: false };
    this.tell("主轴折返跑 · 迈出第一步开始计时");
  }
  quit() {
    if (this.trail !== undefined) {
      this.trail = undefined;
      this.tell("已结束湖畔寻桥");
    }
    if (this.race) {
      this.race = undefined;
      this.tell("已退出本轮计时");
    }
  }
  ride() {
    if (this.inAir || this.feet > this.nav.land.ground(this.eye.x, this.eye.z) + 0.2) {
      this.tell("请回到平地后骑车");
      return;
    }
    if (this.race) this.quit();
    this.mode = this.mode === "bike" ? "walk" : "bike";
    this.horizon = this.mode === "bike" ? 0.64 : 0;
    this.bikeSteer = 0;
    this.tell(this.mode === "bike" ? "骑行 · 左右转向，向后刹车或倒车" : "已下车");
  }
  fly() {
    if (this.mode === "fly") {
      if (this.nav.support(this.eye.x, this.eye.z, this.feet, true) === null) {
        this.tell("下方没有落脚处，请移到路面或屋顶");
        return;
      }
      this.mode = "landing";
      this.launch = 0;
      return;
    }
    if (this.mode === "landing") {
      this.mode = "fly";
      this.tell("继续飞行");
      return;
    }
    if (!this.nav.canFly(this.eye.x, this.eye.z, this.feet + 0.28)) {
      this.tell("请移到空旷处起飞");
      return;
    }
    this.quit();
    this.mode = "fly";
    this.launch = 1.65;
    this.dy = 1;
    this.tell("起飞 · 再次点击飞行按钮可降落");
  }
  private move(x: number, z: number) {
    if (this.inAir) {
      if (!this.nav.canFly(x, z, this.feet)) return false;
    } else {
      const y = this.nav.support(x, z, this.feet);
      if (y === null || (this.mode === "bike" && y > this.nav.land.ground(x, z) + 0.19))
        return false;
      if (this.mode === "bike") {
        const s = Math.sin(this.eye.yaw),
          c = Math.cos(this.eye.yaw);
        const direction = (x - this.eye.x) * s - (z - this.eye.z) * c;
        if (Math.abs(direction) > 0.00001) {
          const axle = direction > 0 ? 0.629 : -0.475;
          const px = x + axle * s,
            pz = z - axle * c;
          const contact = this.nav.support(px, pz, y);
          if (contact === null || contact > this.nav.land.ground(px, pz) + 0.19) return false;
        }
      }
      this.feet = y;
      this.lastGround.x = x;
      this.lastGround.z = z;
      this.lastGround.y = y;
    }
    this.eye.x = x;
    this.eye.z = z;
    return true;
  }
  private rise(dt: number, up: number) {
    const { x, z } = this.eye;
    const deck = this.nav.support(x, z, this.feet, true);
    const ground = deck ?? this.nav.land.elevation(x, z);
    if (this.mode === "landing" && deck === null) {
      this.mode = "fly";
      this.tell("下方没有落脚处，已悬停");
    }
    if (up !== 0) {
      this.launch = 0;
      if (up > 0) this.mode = "fly";
    }
    const landing = this.mode === "landing";
    const desired = landing
      ? -clamp(2.4 * (this.feet - ground) + 1, 2.5, 19)
      : this.launch > 0
        ? 12
        : up * 15;
    this.launch = Math.max(0, this.launch - dt);
    this.dy = ease(this.dy, desired, landing ? 6 : 4, dt);
    const min = ground + (landing ? 0 : this.dy > 0 ? 0 : 1.15);
    const y = clamp(this.feet + dt * this.dy, min, 248);
    if (landing && deck !== null && y <= deck + 0.047) {
      this.feet = deck;
      this.dy = 0;
      this.mode = "walk";
      this.lastGround = { x, z, y: deck };
      this.tell(deck > this.nav.land.elevation(x, z) + 0.5 ? "屋顶降落" : "已着陆", true);
    } else if (this.nav.canFly(x, z, y)) {
      this.feet = y;
    } else {
      this.dy = this.launch = 0;
      if (this.mode === "landing") {
        this.mode = "fly";
        this.tell("下方有遮挡，请换一处降落");
      } else if (this.cooldown <= 0) {
        this.tell("前方有遮挡，请调整方向");
        this.cooldown = 3;
      }
    }
  }
  private awards(dt: number, travel: number) {
    if (this.race) {
      if (travel > 0.001) this.race.started = true;
      if (this.race.started) this.race.time += dt;
      const step = circuit[this.race.index]!;
      if (distance(this.eye, step) < step.r) {
        if (++this.race.index === circuit.length) {
          this.last = this.race.time;
          const record = !this.best || this.last < this.best;
          if (record) this.best = this.last;
          this.race = undefined;
          this.tell((record ? "个人最佳" : "完成折返跑") + " · " + clock(this.last), true);
        } else this.tell("到达" + step.name + " · 下一站" + this.next!.name, true);
      }
    }
    if (this.inAir || travel < 0.0001) return;
    if (this.trail !== undefined) {
      const stop = lakeTrail[this.trail]!;
      if (distance(this.eye, stop) < stop.radius) {
        if (++this.trail === lakeTrail.length) {
          this.trail = undefined;
          this.tell("六桥走遍 · 湖畔寻桥完成", true);
        } else if (stop.exit)
          this.tell("走过第" + stop.completed + "座桥 · 下一站" + this.next!.name, true);
      }
    }
    this.walked += travel;
    if (this.walked < 1.5) return;
    for (const point of places) {
      if (distance(point, this.eye) > 10) continue;
      if (point === this.goal) this.goal = undefined;
      if (!this.stamps.has(point.id)) {
        this.stamps.add(point.id);
        this.tell(
          this.stamps.size === places.length
            ? "已集齐漳州校区全部印章"
            : point.name + " · 纪念章 " + this.stamps.size + " / " + places.length,
          true,
        );
      }
    }
  }
  tick(input: Intent, dt = stepTime) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const e = this.eye;
    const sprint = input.run;
    const speed = this.inAir
      ? this.mode === "landing"
        ? 5
        : sprint
          ? 44
          : 25
      : this.mode === "bike"
        ? sprint
          ? 17
          : 11.5
        : sprint
          ? 8.9
          : 4.4;
    const cycling = this.mode === "bike";
    const steering = clamp(input.right, -1, 1);
    if (cycling) {
      if (this.horizon > 0) {
        this.horizon = Math.max(0, this.horizon - dt);
        e.pitch = ease(e.pitch, -0.192, 8, dt);
      }
      // Work in metres and radians. A slow pivot allows the rider to start
      // uphill or turn away from an obstacle without moving sideways.
      this.bikeSteer = ease(this.bikeSteer, steering, 9, dt);
      const rate = 1.68 - 0.62 * Math.min(1, this.speed / 16);
      e.yaw = angle(e.yaw + this.bikeSteer * dt * rate * (input.forward < 0 ? -1 : 1));
    }
    const f =
        cycling && input.forward < 0 ? (Math.max(input.forward, -1) * 4.85) / speed : input.forward,
      r = cycling ? 0 : input.right;
    const len = Math.max(1, Math.hypot(f, r));
    const c = Math.cos(e.yaw),
      s = Math.sin(e.yaw),
      v = speed / len;
    const rate = this.inAir ? 4.6 : this.mode === "bike" ? 4 : 15;
    if (cycling) {
      const current = this.dx * s - this.dz * c;
      const target = f * v;
      const rolling = ease(current, target, target * current < 0 ? 7 : rate, dt);
      this.dx = s * rolling;
      this.dz = -c * rolling;
    } else {
      this.dx = ease(this.dx, (f * s + r * c) * v, rate, dt);
      this.dz = ease(this.dz, (r * s - f * c) * v, rate, dt);
    }
    if (this.speed < 0.002) this.dx = this.dz = 0;
    if (this.inAir) this.rise(dt, input.up);
    const count = Math.max(1, Math.ceil((this.speed * dt) / 0.2));
    for (let i = 0; i < count; i++) {
      const x = e.x + (this.dx * dt) / count,
        z = e.z + (this.dz * dt) / count;
      if (this.move(x, z)) continue;
      if (!this.move(x, e.z)) this.dx = 0;
      if (!this.move(e.x, z)) this.dz = 0;
    }
    const travel = distance(this.pos, e);
    if (cycling) {
      const forward = (e.x - this.pos.x) * s - (e.z - this.pos.z) * c;
      this.wheelAngle = angle(this.wheelAngle - forward / 0.335);
      this.crankAngle = angle(this.crankAngle - forward / 1.04);
      this.heading = e.yaw;
    } else if (travel > 0.0001) {
      const heading = Math.atan2(e.x - this.pos.x, this.pos.z - e.z);
      this.heading = angle(this.heading + angle(heading - this.heading) * (1 - Math.exp(-17 * dt)));
    }
    this.pos.x = e.x;
    this.pos.z = e.z;
    this.travelled += travel;
    this.awards(dt, travel);
    this.phase += travel * 3.34;
    this.bob = ease(this.bob, this.mode === "walk" ? Math.min(1, travel / dt / 4) : 0, 8, dt);
    const eyeHeight = this.mode === "bike" ? 1.61 : 1.68;
    const y = this.feet + eyeHeight + 0.023 * Math.sin(this.phase) * this.bob;
    e.y = this.inAir ? y : ease(e.y, y, 19, dt);
    e.fov = ease(
      e.fov,
      this.inAir ? 70 : this.mode === "bike" ? 65 : sprint && travel > 0.001 ? 63 : walkingFov(e),
      4,
      dt,
    );
  }
  serialize() {
    return JSON.stringify({
      v: 1,
      ...this.lastGround,
      yaw: this.eye.yaw,
      pitch: this.eye.pitch,
      mode: this.mode === "bike" ? "bike" : "walk",
      dusk: this.dusk,
      sound: this.sound,
      best: this.best,
      stamps: [...this.stamps],
      goal: this.goal?.id,
      trail: this.trail,
    });
  }
  restore(json: string) {
    try {
      const s = JSON.parse(json);
      if (s?.v !== 1 || ![s.x, s.y, s.z, s.pitch, s.yaw].every(Number.isFinite)) return false;
      const ground = this.nav.support(s.x, s.z, s.y);
      if (ground === null || Math.abs(ground - s.y) > 0.25) return false;
      this.lastGround = { x: s.x, y: ground, z: s.z };
      this.pos = { x: s.x, z: s.z };
      this.feet = ground;
      Object.assign(this.eye, {
        ...this.lastGround,
        y: ground + 1.68,
        yaw: angle(s.yaw),
        pitch: clamp(s.pitch, -1.49, 1.46),
      });
      this.heading = this.eye.yaw;
      this.mode =
        s.mode === "bike" && ground - this.nav.land.ground(s.x, s.z) < 0.2 ? "bike" : "walk";
      if (this.mode === "bike") this.eye.y = ground + 1.61;
      this.eye.fov = this.mode === "bike" ? 65 : walkingFov(this.eye);
      this.dusk = s.dusk === true;
      this.sound = s.sound === true;
      this.best = Number.isFinite(s.best) && s.best > 0 ? s.best : 0;
      this.stamps = new Set(
        places.filter((p) => Array.isArray(s.stamps) && s.stamps.includes(p.id)).map((p) => p.id),
      );
      this.trail =
        Number.isInteger(s.trail) && s.trail >= 0 && s.trail < lakeTrail.length
          ? s.trail
          : undefined;
      this.goal = this.trail === undefined ? placeFor(s.goal) : undefined;
      return true;
    } catch {
      return false;
    }
  }
}
