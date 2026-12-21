import { lakeLevel } from "./heightmap";
import { distanceToSegment, map } from "./geography";

// Stations on the west shore. Keep the landward path and the lake as
// separate surfaces. Only the section with timber paving gets the sill.
const westShore = map.roads.find(([id]) => id === 152570609)![3];
export const watersideWalk = westShore.slice(35, 62);
export const timberLevel = lakeLevel + 0.105;
// Match the stone floor of the existing octagonal pavilion in the GLB.
export const gazebo = { x: -9, z: -391, radius: 4.8, edge: 5.23, floor: 0.305, tread: 0.16 };
export const stepsAtDam = { x: -101, z: -329, first: 7.8, count: 8, run: 0.87, rise: 0.175 };
export const fork = { x: -92.7, z: -596.5, yaw: -2.61, count: 15, run: 0.53, width: 2.1 };

export function sidePath(distance: number, side = 0) {
  const c = Math.cos(fork.yaw),
    s = Math.sin(fork.yaw);
  return { x: fork.x + c * distance + s * side, z: fork.z - s * distance + c * side };
}

// This section climbs across the slope while the main path traces the
// contour. Both the collision queries and the visible risers use these tops.
export function trailLevels(height: (x: number, z: number) => number) {
  return Array.from({ length: fork.count }, (_, i) => {
    const p = sidePath(1.5 + (i + 1) * fork.run);
    return height(p.x, p.z) + 0.052;
  });
}

export function pathHeight(x: number, z: number, land: number, levels: number[]) {
  if (Math.abs(x - gazebo.x) < gazebo.edge && Math.abs(z - gazebo.z) < gazebo.edge) {
    const radius = Math.hypot(x - gazebo.x, z - gazebo.z);
    if (radius <= gazebo.edge)
      return lakeLevel + (radius <= gazebo.radius ? gazebo.floor : gazebo.tread);
  }
  if (x < -142 || x > -40 || z < -602 || z > -329) return land;
  const dx = x - stepsAtDam.x,
    forward = stepsAtDam.z - z;
  if (forward < 18 && Math.abs(Math.atan2(dx, forward)) <= 0.825) {
    const n = Math.floor((Math.hypot(dx, forward) - stepsAtDam.first) / stepsAtDam.run + 0.5);
    if (n >= 0 && n < stepsAtDam.count)
      return lakeLevel - (stepsAtDam.count - n - 1) * stepsAtDam.rise;
    if (n >= stepsAtDam.count && Math.hypot(dx, forward) <= 17) return lakeLevel;
  }
  if (z < -585) {
    const c = Math.cos(fork.yaw),
      s = Math.sin(fork.yaw);
    const along = c * (x - fork.x) - s * (z - fork.z);
    const across = s * (x - fork.x) + c * (z - fork.z);
    const k = Math.floor((along - 1.5) / fork.run);
    if (Math.abs(across) < fork.width / 2 && k >= 0 && k < levels.length) return levels[k]!;
  }
  if (z > -524 && z < -372) {
    for (let i = 1; i < watersideWalk.length; i++) {
      const a = watersideWalk[i - 1]!,
        b = watersideWalk[i]!;
      if (
        z >= Math.min(a[1], b[1]) - 1.3 &&
        z <= Math.max(a[1], b[1]) + 1.3 &&
        distanceToSegment(x, z, a, b) <= 1.29
      )
        return Math.max(timberLevel, land);
    }
  }
  return land;
}
