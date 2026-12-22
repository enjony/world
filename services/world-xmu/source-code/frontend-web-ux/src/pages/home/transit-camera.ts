import type { Bus } from "./transit-fleet";

type Coach = Pick<Bus, "pose" | "scale" | "speed" | "away">;

// Signed distance in front of this bus. Infinity means the sample is
// behind the tail, outside the lane, or at a different level.
export function coachGap(
  bus: Coach,
  x: number,
  y: number,
  z: number,
  r: number,
  elevated: boolean,
) {
  const p = bus.pose;
  const dy = y - p.y;
  if (dy > 3.36 * bus.scale + r || dy < -0.45 - r) return Infinity;
  // The mesh interpolates between 10 Hz traffic ticks. Keep the camera
  // outside the last nose and tail positions without moving the kerb.
  const margin = elevated ? bus.speed * 0.1 + 0.16 : 0;
  const side = (z - p.z) * p.dx - (x - p.x) * p.dz;
  if (Math.abs(side) >= p.width + r + Math.min(margin, 0.34)) return Infinity;
  const along = (x - p.x) * p.dx + (z - p.z) * p.dz;
  const extent = p.half + r + margin;
  return along <= -extent ? Infinity : along - extent;
}

// A crossing bus can occupy the whole camera ray in one traffic tick.
// Sample the same ray as the hard collision check and ease in before it
// arrives. This is only a camera preference, never a player collision.
export function passingClearance(
  buses: readonly Coach[],
  x: number,
  y: number,
  z: number,
  fx: number,
  fz: number,
  rise: number,
  ideal: number,
) {
  let target = ideal;
  for (const bus of buses) {
    if (bus.away || bus.speed < 0.25) continue;
    const p = bus.pose;
    const reach = ideal + 7 + bus.speed * 0.8;
    if (Math.abs(p.x - x) > reach || Math.abs(p.z - z) > reach) continue;
    for (let d = 0.5; d < ideal; d += 0.24) {
      const gap = coachGap(bus, x - fx * d, y + rise * d, z - fz * d, 0.16, true);
      if (gap >= bus.speed * 0.8) continue;
      const t = Math.max(0, (gap / bus.speed - 0.15) / 0.65);
      const limit = Math.max(0.48, d - 0.22);
      target = Math.min(target, limit + (ideal - limit) * t * t * (3 - 2 * t));
    }
  }
  return target;
}
