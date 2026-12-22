import * as T from "three";
import { bridges, houses, tea, type Lot, type Pose } from "./geography";
import { approachTrees, trees, furniture, westWillow, planterPoints } from "./walking";

// Local, single-channel ground contact. Darken sheltered soil and stone
// independently of direct sunlight. The field stays fixed in world space,
// including when the camera orbits or the sun's shadow map is refocused.
export interface Shade {
  spot(x: number, z: number, r: number, strength: number, depth?: number, angle?: number): void;
  house(h: Lot, strength: number): void;
}
const span = 100,
  px = 4,
  width = span * px;
export function contact() {
  const bytes = new Uint8Array(width * width);
  const texture = new T.DataTexture(bytes, width, width, T.RedFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  const origin = new T.Vector2(1e4, 1e4);
  function spot(x: number, z: number, r: number, strength: number, depth = r, angle = 0) {
    const a = (x - origin.x) * px,
      b = (z - origin.y) * px;
    const max = Math.max(r, depth) * 1.416 * px;
    if (a + max < 0 || b + max < 0 || a - max >= width || b - max >= width) return;
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const r1 = 1 / (px * r),
      r2 = 1 / (px * depth);
    for (let j = Math.max(0, Math.floor(b - max)); j < Math.min(width, b + max); j++) {
      for (let i = Math.max(0, Math.floor(a - max)); i < Math.min(width, a + max); i++) {
        const u = i + 0.5 - a,
          v = j + 0.5 - b;
        const t = ((u * ca + v * sa) * r1) ** 2 + ((-u * sa + v * ca) * r2) ** 2;
        if (t >= 1) continue;
        const slot = j * width + i;
        bytes[slot] = Math.round(bytes[slot]! * (1 - strength * (1 - t) ** 2));
      }
    }
  }
  function house(h: Lot, strength: number) {
    spot(h.x, h.z, h.width * 0.84 + 1, strength, h.depth * 0.93 + 1, h.angle);
  }
  const shade = { spot, house };
  function update(p: Pose, park?: (s: Shade) => void, force = false) {
    if (
      !force &&
      Math.abs(origin.x + span / 2 - p.x) < 11 &&
      Math.abs(origin.y + span / 2 - p.z) < 11
    )
      return;
    origin.set(Math.floor(p.x) - span / 2, Math.floor(p.z) - span / 2);
    bytes.fill(255);
    for (const h of houses) {
      if (Math.abs(h.z - p.z) > 69) continue;
      house(h, 0.93);
      for (const [x, z] of planterPoints(h)) spot(x, z, 0.713, 0.616);
    }
    for (const { x, z } of [...approachTrees, ...trees, westWillow]) {
      spot(x, z, 5.2, 0.38);
      spot(x, z, 1.17, 0.69);
    }
    for (const q of bridges) spot(q.x, q.z, q.length * 0.763, 0.77, q.width * 1.012, q.axis);
    house(tea, 0.57);
    for (const { x, z, radius } of furniture) {
      spot(x, z, radius * 1.944 + 0.42, 0.668);
    }
    if (p.x < -240) park?.(shade);
    texture.needsUpdate = true;
  }
  return { texture, origin, update };
}
