import { inside, local, transform, type Point, type Vec } from "../geography";
import type { Batch } from "../mesh";
import type { Landmark } from "./landmark";

// Artistic surface treatment, not measured road widths. The apron stops below
// roads and water. Do not create a new walkable surface above a lake or pier.
type Plan = [halfWidth: number, start: number, end: number, color: number, step: number];
const plans: Record<string, Plan> = {
  skywalk: [10, -42, 438, 0xaaa79f, 12],
  scac: [33, -15, 124, 0xc9bdad, 12],
  bay: [22, -19, 276, 0xbfb9af, 12],
  "tiger-hill": [3.25, -18, 49, 0x9f988c, 5],
  beisi: [5.2, -28, 53, 0xb4a995, 6],
  panmen: [4.1, -20, 54, 0xbfb6a5, 6],
  yan: [1.93, -6, 93, 0xaca99e, 3.5],
  tongli: [1.46, -8, 18, 0xb4ab9e, 3.5],
  ciyun: [2.45, -8, 46, 0xb3ab9f, 4.5],
};
export function insideCourt(s: Landmark, x: number, z: number) {
  if (s.courts) return s.courts.some((path) => inside(x, z, path));
  const plan = plans[s.id];
  if (!plan) return false;
  const [w, a, b] = plan;
  const [u, v, yaw] = s.spawn;
  const [dx, dz] = local(x, z, { x: u, z: v }, yaw);
  return Math.abs(dx) < w + 0.8 && -dz > a - 1 && -dz < b + 1;
}
export function forecourt(batch: Batch, site: Landmark, white: boolean, detail: boolean) {
  if (site.paving) return site.paving(batch, white, detail);
  const plan = plans[site.id];
  if (!plan) return;
  const [width, start, end, tint, step] = plan;
  const [x, z, yaw] = site.spawn;
  const ground = (u: number, v: number): Point => transform(x, z, yaw, u, -v);
  const at = (u: number, v: number, h: number): Vec => {
    const [a, b] = ground(u, v);
    return [a, h, b];
  };
  function strip(l: number, r: number, a: number, b: number, h: number, color: number) {
    batch.quad(at(l, a, h), at(r, a, h), at(r, b, h), at(l, b, h), white ? 0xe8e7df : color);
  }
  batch.surface = 40;
  const band = width > 7 ? 0.44 : 0.16;
  strip(-width, width, start, end, 0.025, tint);
  if (detail) {
    for (const sign of [-1, 1]) {
      const u = sign * (width - 0.25);
      strip(u - band, u + band, start, end, 0.027, 0x767b78);
      if (width > 4) {
        const mid = sign * (width - 0.84);
        strip(mid - 0.034, mid + 0.034, start, end, 0.028, 0xf3e9d1);
      }
    }
    for (let i = start + step; i < end; i += step) {
      const w = width - 0.41;
      strip(-w, w, i - 0.074, i + 0.074, 0.028, 0x83847e);
    }
  }
  if (site.id === "bay") {
    for (const sign of [-1, 1]) {
      const u = sign * 48;
      strip(u - 26, u + 26, 96, 198, 0.024, 0xcac4b9);
    }
  }
  if (["tiger-hill", "ciyun", "beisi", "panmen"].includes(site.id)) {
    const size = site.id === "ciyun" ? 12 : site.id === "tiger-hill" ? 16 : 25;
    const ring = Array.from(
      { length: 8 },
      (_, i): Point => [
        site.x + Math.sin(((i + 0.5) * Math.PI) / 4) * size,
        site.z + Math.cos(((i + 0.5) * Math.PI) / 4) * size,
      ],
    );
    batch.patch(ring, [], 0.029, white ? 0xeeeae5 : 0xb5ab9b);
  }
  batch.surface = 0;
}
