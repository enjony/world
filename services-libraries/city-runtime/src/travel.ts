import type * as T from "three";
import { buildRide } from "./rides";

export type RideMode = "car" | "bike" | "flight";
type Pose = { x: number; z: number; yaw: number; pitch: number; under?: true };
export type Route = {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  walkable(x: number, z: number, under?: boolean): boolean;
  grade(x: number, z: number, under?: boolean): number;
  move(p: Pose, forward: number, side: number, distance: number): void;
  look(p: Pose, yaw: number, pitch: number): void;
  ready(): boolean;
  airspace?(x: number, z: number): boolean;
  cruise?(): boolean;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
const approach = (a: number, b: number, step: number) => a + clamp(b - a, -step, step);

export function travel(scene: T.Scene, p: Pose, route: Route, notice: (msg: string) => void) {
  const rides = new Map<RideMode, ReturnType<typeof buildRide>>();
  const { walkable, grade, bounds } = route;
  let mode: RideMode | undefined;
  let speed = 0,
    steering = 0,
    altitude = 0,
    landing = false;
  function clear() {
    if (mode) scene.remove(rides.get(mode)!.root);
    mode = undefined;
    speed = steering = altitude = 0;
    landing = false;
  }
  function canLand() {
    // Check the surface after district data and bridge geometry have arrived.
    return route.ready() && walkable(p.x, p.z);
  }
  let safeYaw = p.yaw;
  // The walker's collision margin is already included in walkable(). Check
  // both axles and sills before placing a car along a quay or on a bridge.
  function fits(q: Pose) {
    const right = Math.cos(q.yaw),
      forward = Math.sin(q.yaw);
    for (const a of [-1.57, 0, 1.57]) {
      for (const b of [-0.82, 0.82]) {
        if (!walkable(q.x + a * forward + b * right, q.z - a * right + b * forward, q.under))
          return false;
      }
    }
    return true;
  }
  function park() {
    if (fits(p)) return true;
    for (let d = 0.4; d < 3.01; d += 0.4) {
      for (const side of [1, -1]) {
        const q = { ...p };
        route.move(q, 0, side, d);
        if (Math.hypot(q.x - p.x, q.z - p.z) < d * 0.85 || !fits(q)) continue;
        if (!q.under) delete p.under;
        Object.assign(p, q);
        return true;
      }
    }
    return false;
  }
  function select(next: RideMode) {
    if (mode === "flight") {
      if (landing) return;
      if (!canLand()) {
        notice("这里无法降落，请飞到街道或桥面上方");
        return;
      }
      landing = true;
      speed = steering = 0;
      return;
    }
    if (mode === next) return clear();
    if (next === "flight" && p.under) {
      notice("请先走出桥下，再起飞");
      return;
    }
    if (next === "car" && !park()) {
      notice("这里太窄，请在开阔的路面上车");
      return;
    }
    safeYaw = p.yaw;
    clear();
    if (!rides.has(next)) rides.set(next, buildRide(next));
    mode = next;
    scene.add(rides.get(next)!.root);
    if (next === "flight") {
      p.pitch = 0;
      notice("拖动调节高度 · 再按腾云键降落");
    }
  }
  function targetAltitude(regional = route.cruise?.()) {
    return regional ? clamp(48 + p.pitch * 220, 12, 360) : clamp(24 + p.pitch * 36, 8, 64);
  }
  function tick(dt: number, forward: number, side: number, boost: boolean) {
    if (!mode) return false;
    const flying = mode === "flight";
    const dir = clamp(side, -1, 1);
    if (flying) {
      if (landing) {
        altitude = approach(altitude, 0, dt * Math.max(10, altitude * 4));
        if (!altitude) {
          if (canLand()) clear();
          else {
            landing = false;
            notice("下方有障碍，请换个位置降落");
          }
        }
        return true;
      }
      const regional = route.cruise?.();
      altitude = approach(altitude, targetAltitude(regional), dt * (regional ? 72 : 28));
    }
    const topSpeed = route.cruise?.()
      ? flying
        ? 72
        : mode === "car"
          ? 22
          : 13
      : flying
        ? 20
        : mode === "car"
          ? 10
          : 7;
    const maximum = topSpeed * (boost ? 1.75 : 1);
    const demand = clamp(forward, -0.55, 1) * maximum;
    steering = approach(steering, dir, dt * 6);
    speed = approach(speed, demand, dt * (flying ? 26 : !forward ? 16 : mode === "car" ? 8 : 6));
    if (steering)
      route.look(p, (steering * dt * (flying ? 1.64 : 1.92)) / (1 + Math.abs(speed) * 0.024), 0);
    if (mode === "car" && p.yaw !== safeYaw) {
      if (fits(p)) safeYaw = p.yaw;
      else p.yaw = safeYaw;
    }
    if (!speed) return true;
    const d = dt * speed;
    if (flying) {
      const x = clamp(p.x + Math.sin(p.yaw) * d, bounds.minX, bounds.maxX);
      const z = clamp(p.z - Math.cos(p.yaw) * d, bounds.minZ, bounds.maxZ);
      if (!route.airspace || route.airspace(x, z)) {
        p.x = x;
        p.z = z;
      } else speed = 0;
    } else {
      // Use the same short substeps, walls, bridge ramps and underpasses as on foot.
      const x = p.x,
        z = p.z;
      if (mode === "car") {
        const count = Math.max(1, Math.ceil(Math.abs(d) / 0.28));
        for (let i = 0; i < count; i++) {
          const q = { ...p };
          route.move(q, Math.sign(speed), 0, Math.abs(d) / count);
          if (!fits(q)) {
            speed = 0;
            break;
          }
          if (!q.under) delete p.under;
          Object.assign(p, q);
        }
      } else route.move(p, Math.sign(speed), 0, Math.abs(d));
      if (Math.hypot(p.x - x, p.z - z) < Math.abs(d) * 0.2) speed = 0;
    }
    return true;
  }
  function draw(camera: T.PerspectiveCamera, time: number, aerial: boolean) {
    if (!mode) return;
    const model = rides.get(mode)!;
    const h = grade(p.x, p.z, p.under) + altitude;
    const flying = mode === "flight";
    const car = mode === "car";
    const dx = Math.sin(p.yaw),
      dz = -Math.cos(p.yaw);
    // Pitch vehicles along ramps. Do not use the height under the bridge
    // for a rider on its deck, or lean a vehicle off a river wall.
    const span = car ? 1.28 : 0.56;
    const slope = flying
      ? 0
      : clamp(
          Math.atan2(
            grade(p.x + dx * span, p.z + dz * span, p.under) -
              grade(p.x - dx * span, p.z - dz * span, p.under),
            2 * span,
          ),
          -0.36,
          0.36,
        );
    model.root.position.set(p.x, h + 0.027, p.z);
    model.root.rotation.set(slope, -p.yaw, 0, "YXZ");
    model.animate(time, speed, steering);
    if (aerial) return;
    const arm = (car ? 6.6 : flying ? 5.6 : 4.2) * (camera.aspect < 1 ? 1.12 : 1);
    const lift = flying ? 3.7 : p.under ? 1.85 : car ? 2.74 : 2.34;
    const down = flying ? 0 : clamp(p.pitch, -0.46, 0.32);
    camera.position.set(p.x - dx * arm, h + lift - down * 2.8, p.z - dz * arm);
    camera.lookAt(p.x + dx * 2.1, h + (flying ? 0.25 : 1.11) + down * 1.8, p.z + dz * 2.1);
  }
  return {
    select,
    clear,
    tick,
    draw,
    mode: () => mode,
    speed: () => speed,
    altitude: () => altitude,
    moving: () =>
      !!speed || !!steering || landing || (mode === "flight" && altitude !== targetAltitude()),
    brake() {
      speed = steering = 0;
    },
  };
}
