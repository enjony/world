import { terrainHeight } from "./relief";

// Both wings, the landing and the door use this one reference floor.
export const site = [-118, 195.9, 0.209] as const;
export const floor = terrainHeight(site[0], site[1]);
export const gate = -31;
const cos = Math.cos(site[2]),
  sin = Math.sin(site[2]);
const toe = -19.82;
const x0 = site[0] + gate * cos + toe * sin,
  z0 = site[1] - gate * sin + toe * cos;
const first = terrainHeight(x0, z0) + 0.05;
const top = floor + 0.2;
const count = Math.max(2, Math.ceil((top - first) / 0.17));

export const steps = {
  toe,
  top,
  count,
  run: 2.85 / count,
  width: 13.22,
  level: (i: number) => first + ((i + 1) / count) * (top - first),
};

function stairDepth(x: number, z: number, margin: number) {
  const dx = x - x0,
    dz = z - z0;
  if (Math.abs(dx) > 8 + margin || Math.abs(dz) > 7 + margin) return;
  const u = dx * cos - dz * sin,
    v = dx * sin + dz * cos;
  if (Math.abs(u) <= steps.width / 2 + margin && v >= -margin && v <= 4.8 + margin) return v;
}

export function onEntranceSteps(x: number, z: number, radius: number) {
  return stairDepth(x, z, radius) !== undefined;
}

export function kindergartenSurface(x: number, z: number, land: number) {
  const v = stairDepth(x, z, 0);
  if (v === undefined) return land;
  return Math.max(land, steps.level(Math.min(count - 1, Math.floor(v / steps.run))));
}
