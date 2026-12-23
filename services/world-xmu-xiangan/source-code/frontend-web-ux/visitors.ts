import * as T from "three";
import { pedestrians, type Walker } from "@libraries/xmu-traveler/pedestrians";
import { footpaths } from "./footpaths";
import { elevation } from "./elevation";
import type { Ground, Point } from "./places";

// Distance, not elapsed wall time, advances the stride. One pair of lanes
// turns on small semicircles so a walker never reverses through a heel.
export function walkers() {
  const people: Walker[] = [];
  const lanes = footpaths.flatMap((lane) => {
    const radius = 0.44,
      turn = Math.PI * radius,
      half = lane.length + turn;
    return Array.from({ length: lane.count }, (_, n) => {
      const id = people.length,
        scale = 0.92 + 0.022 * ((id * 19) % 8);
      const p = {
        id,
        x: 0,
        z: 0,
        yaw: lane.yaw,
        scale,
        stride: 1.23 * scale,
        distance: id * 0.123,
        pace: 1.1 + 0.053 * ((id * 11) % 9),
        look: 0,
      };
      people.push(p);
      // Alternate directions, then evenly space walkers within their lane.
      const offset =
        (n % 2) * half +
        ((Math.floor(n / 2) + 0.2 + 0.14 * (id % 3)) * lane.length) / Math.ceil(lane.count / 2);
      const dx = (lane.u - lane.x) / lane.length,
        dz = (lane.v - lane.z) / lane.length;
      const pace = p.pace;
      return (dt: number, player: Point) => {
        const ex = player.x - p.x,
          ez = player.z - p.z;
        const ahead = ex * Math.sin(p.yaw) - ez * Math.cos(p.yaw);
        const side = ex * Math.cos(p.yaw) + ez * Math.sin(p.yaw);
        const alert = dt && ahead > 0 && ahead < 3 && Math.abs(side) < 1.25;
        const target = alert && Math.abs(side) < 0.63 ? 0 : pace;
        p.pace += T.MathUtils.clamp(target - p.pace, -dt * 4.8, dt * 2);
        p.look += ((alert ? Math.atan2(side, ahead) : 0) - p.look) * Math.min(1, dt * 6);
        p.distance += dt * p.pace;
        const phase = (offset + p.distance) % (half * 2);
        const back = phase >= half,
          pos = phase % half;
        const angle = Math.max(0, pos - lane.length) / radius;
        const s = Math.min(pos, lane.length) + radius * Math.sin(angle);
        const along = back ? lane.length - s : s;
        const lateral = (back ? -1 : 1) * radius * Math.cos(angle);
        p.x = lane.x + dx * along - dz * lateral;
        p.z = lane.z + dz * along + dx * lateral;
        p.yaw = lane.yaw + (back ? Math.PI : 0) - angle;
        return p;
      };
    });
  });
  return {
    people,
    step(dt: number, player: Point) {
      for (const update of lanes) update(dt, player);
    },
  };
}

export function visitors(scene: T.Scene, camera: T.PerspectiveCamera, ground: Ground) {
  const { people, step } = walkers();
  const mobile = matchMedia("(pointer:coarse)").matches;
  const floor = (x: number, z: number) => {
    const base = elevation(x, z);
    if ((camera.position.x - x) ** 2 + (camera.position.z - z) ** 2 > 35 ** 2) return base + 0.35;
    const h = ground(x, z);
    return h == null || Math.abs(h - base) > 1.6 ? base + 0.35 : h;
  };
  const draw = pedestrians(people.length, floor, mobile);
  draw.root.visible = false;
  scene.add(draw.root);
  let clock = 0;
  return {
    hide() {
      draw.root.visible = false;
    },
    update(dt: number, player: Point) {
      step(dt, player);
      clock += dt;
      draw.root.visible = true;
      camera.updateProjectionMatrix();
      draw.update(people, clock, camera, innerHeight);
    },
  };
}
