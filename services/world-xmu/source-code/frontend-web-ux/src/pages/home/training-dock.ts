// Same mooring frame as blender/watersports.py. u runs along the bank and
// v runs out over the reservoir. The game uses the animated lake's datum.
import mooring from "./mooring.json" with { type: "json" };
export const dockOrigin = { x: mooring.x, z: mooring.z };
export const dockHeading = ((mooring.bearingDeg - 360) * Math.PI) / 180;
const c = Math.cos(dockHeading),
  s = -Math.sin(dockHeading);
// Keep both sides of an exact seam on the deck after world-space roundoff.
const seam = 1e-8;

export function dockHeight(x: number, z: number) {
  const dx = x - dockOrigin.x,
    dy = -z + dockOrigin.z;
  if (Math.abs(dx) > 17 || Math.abs(dy) > 17) return;
  const u = Math.abs(c * dx + s * dy);
  const v = -s * dx + c * dy;
  if (v < -4.57 || v > 12 + seam || u > (v >= 10 - seam ? 8 : 1.5) + seam) return;
  if (v >= 1.17) return 0.27;
  if (v >= -3.57) return 0.341;
  return Math.max(0, 0.226 - 0.146 * Math.floor((-3.57 - v) / 0.33));
}

export function atDockShelter(x: number, z: number, radius: number) {
  const dx = x - dockOrigin.x,
    dy = dockOrigin.z - z;
  return (
    Math.abs(c * dx + s * dy + 9.4) < 1.9 + radius &&
    Math.abs(-s * dx + c * dy + 6.8) < 5.02 + radius
  );
}

// Before relocation the old walkway covered part of the reservoir. A player
// saved on that deck can keep their position and resume on the water.
export function wasOnOldDock(x: number, z: number) {
  const dx = x - 11.5,
    dy = -z - 365;
  const length = Math.hypot(8.9, 5.7);
  const u = (-8.9 * dx + 5.7 * dy) / length,
    v = (-5.7 * dx - 8.9 * dy) / length;
  return v >= -4.57 && v <= 12 && Math.abs(u) <= (v >= 10 ? 8 : 1.5);
}

export function mooringBlocked(x: number, z: number, radius: number) {
  const dx = x - dockOrigin.x,
    dy = -z + dockOrigin.z;
  if (Math.abs(dx) > 20 || Math.abs(dy) > 20) return false;
  const along = c * dx + s * dy,
    u = Math.abs(along);
  const v = -s * dx + c * dy;
  if (atDockShelter(x, z, radius)) return true;
  if (v < 1.03 + radius && v > -3.47 - radius && Math.abs(u - 1.38) < radius + 0.07) return true;
  if (v < 10 - seam && v >= 4.6 - radius && u > 1.5 && u < 6 + radius)
    return Math.abs(u - 5.37) < radius + 0.48 || u < 3.7 + radius;
  // Keep the moored boats clear while leaving the full T-shaped pier walkable.
  const offset = v < 14.15 ? 0.5 : v < 16.75 ? -0.3 : -1.1;
  return v > 12 + seam && v < 18.76 + radius && Math.abs(along - offset) < 6.55 + radius;
}
