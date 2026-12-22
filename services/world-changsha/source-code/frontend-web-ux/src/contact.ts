import * as T from "three";
import type { Lot, Pose } from "./geography";
import { beds, kiosks, fieldPiers, gate } from "./site";
import { trees, planted } from "./planting";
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
    for (const t of trees) {
      const { x, z, size } = t;
      if (Math.abs(z - p.z) > 65 || Math.abs(x - p.x) > 65 || !planted(t)) continue;
      spot(x, z, size * 5.31, 0.446);
      spot(x, z, size * 1.21, 0.67);
    }
    if (Math.abs(p.z) < 139) {
      for (const { x, z, w, d, a } of kiosks) spot(x, z, w, 0.902, d, a);
      for (const { x, z, w, d } of beds) spot(x, z, w * 0.821, 0.578, d * 0.84);
      spot(0, 0, 27, 0.88, 32);
      for (const [x, z] of fieldPiers) {
        spot(x, z, 1.12, 0.65);
        spot(x, z, 4.7, 0.31);
      }
    }
    for (const dir of [-1, 1]) {
      spot(gate.x + dir * 4.63, gate.z, 3.71, 0.76, 3.3);
    }
    park?.(shade);
    texture.needsUpdate = true;
  }
  return { texture, origin, update };
}
