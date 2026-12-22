import { clamp, type Point } from "./game";

// A vertical body has a horizontal spine, rounded at both ends. The
// player's yaw is fixed during a travel step. Sweep in that local frame,
// including the two semicircles, even if the final point is already clear.
export type Body = Point & {
  dx: number;
  dz: number;
  reach: number;
  width: number;
  speed: number;
  tunnel: boolean;
};

export const personalRadius = 0.28;

export function contactTime(body: Body, point: Point, mx: number, mz: number) {
  const { dx, dz, reach } = body;
  const ex = point.x - body.x,
    ez = point.z - body.z;
  const x = ex * dx + ez * dz,
    z = ez * dx - ex * dz;
  const u = mx * dx + mz * dz,
    v = mz * dx - mx * dz;
  const r = body.width + personalRadius;
  const end = x - clamp(x, -reach, reach);
  // An expanding vehicle or a jump can start in contact. Always allow
  // separating or tangential motion, including backing out of a crowd.
  if (end * u + z * v <= 0) return 1;
  if (end * end + z * z <= r * r) return 0;
  if (z * v > 0 && Math.abs(z) >= r) {
    const t = (z - Math.sign(z) * r) / v;
    if (t >= 1) return 1;
    if (Math.abs(x - u * t) <= reach) return t;
  }
  const a = mx * mx + mz * mz;
  let first = 1;
  for (let sign = -1; sign <= 1; sign += 2) {
    const h = x - sign * reach;
    const b = h * u + z * v;
    const d = b * b - a * (h * h + z * z - r * r);
    if (b > 0 && d > 0) first = Math.min(first, (b - Math.sqrt(d)) / a);
    if (!reach) break;
  }
  return first;
}
