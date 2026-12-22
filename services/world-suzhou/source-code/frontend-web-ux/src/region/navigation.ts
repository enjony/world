import type { Pose } from "../geography";

export type Floor = {
  grade(x: number, z: number, under?: boolean): number;
  walkable(x: number, z: number, under?: boolean): boolean;
};

// A road below a viaduct must remain traversable without snapping a walker
// to its deck. Preserve deck entry by ramp, and the deck as a flight target.
export function advance(surface: Floor, p: Pose, forward: number, side: number, distance: number) {
  const steps = Math.max(1, Math.ceil(distance / 0.105)),
    d = distance / steps / Math.max(1, Math.hypot(forward, side));
  const dx = (Math.sin(p.yaw) * forward + Math.cos(p.yaw) * side) * d;
  const dz = (-Math.cos(p.yaw) * forward + Math.sin(p.yaw) * side) * d;
  function attempt(x: number, z: number, h: number) {
    const top = surface.grade(x, z);
    const under = top - h > 2.12;
    if (
      Math.abs((under ? surface.grade(x, z, true) : top) - h) >= 0.161 ||
      !surface.walkable(x, z, under)
    )
      return false;
    p.x = x;
    p.z = z;
    if (under) p.under = true;
    else delete p.under;
    return true;
  }
  for (let i = 0; i < steps; i++) {
    const h = surface.grade(p.x, p.z, p.under);
    if (!attempt(p.x + dx, p.z + dz, h) && !attempt(p.x + dx, p.z, h)) attempt(p.x, p.z + dz, h);
  }
}
