import { elevation } from "./elevation";
import type { Point } from "./places";

const c = Math.cos(0.075),
  s = Math.sin(0.075);
export const foyerFloor = elevation(-67, 89) + 1.24;
// Coordinates relative to the survey anchor on the axis, one metre outside the doors.
export function hallPoint(x: number, z: number) {
  return { x: (x + 67) * c - (z - 139) * s, z: 50 + (x + 67) * s + (z - 139) * c };
}
export function atDoor(p: Point) {
  if (Math.abs(p.z - 139) > 12 || Math.abs(p.x + 67) > 10) return false;
  const q = hallPoint(p.x, p.z);
  return Math.abs(q.x) < 4.5 && q.z > 43 && q.z < 60;
}
export function indoors(p: Point) {
  const q = hallPoint(p.x, p.z);
  return Math.abs(q.x) < 7.55 && q.z >= 35.8 && q.z < 49.7;
}
// Roof collision stays available from above. The floor is reachable from
// the stairs only through a fully opened pair of sliding leaves.
export function hallFloor(x: number, z: number, open: boolean): number | null | undefined {
  if (Math.abs(z - 133) > 11 || Math.abs(x + 67) > 10) return;
  const q = hallPoint(x, z),
    a = Math.abs(q.x);
  if (q.z > 49.85 || q.z < 35.8 || a > 7.55) return;
  if (q.z < 36.55 || a > 7.05) return null;
  if (q.z > 47.5 && (!open || a > 1.37)) return null;
  if (q.z < 37.95 && a > 2.1) return null;
  if (a > 5.65 && q.z < 46.8) return null;
  if (Math.abs(a - 3.75) < 1.12 && Math.abs(q.z - 41.5) < 2.5) return null;
  return foyerFloor;
}
