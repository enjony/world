// Same mooring frame as blender/watersports.py. u runs along the bank and
// v runs out over the reservoir. The game uses the animated lake's datum.
import mooring from "./mooring.json" with { type: "json" };
export const dockOrigin = { x: mooring.x, z: mooring.z };
export const dockHeading = ((mooring.bearingDeg - 360) * Math.PI) / 180;
const c = Math.cos(dockHeading),
  s = -Math.sin(dockHeading);
// Keep both sides of an exact seam on the deck after world-space roundoff.
const seam = 1e-8;

export function dockPoint(u: number, v: number) {
  return { x: dockOrigin.x + u * c - v * s, z: dockOrigin.z - u * s - v * c };
}

function onDeck(u: number, v: number) {
  return v >= -4.57 - seam && v <= 12 + seam && Math.abs(u) <= (v >= 10 - seam ? 8 : 1.5) + seam;
}

export function dockHeight(x: number, z: number) {
  const dx = x - dockOrigin.x,
    dy = -z + dockOrigin.z;
  if (Math.abs(dx) > 17 || Math.abs(dy) > 17) return;
  const u = c * dx + s * dy;
  const v = -s * dx + c * dy;
  if (!onDeck(u, v)) return;
  if (v >= 1.17) return 0.27;
  if (v >= -3.57) return 0.341;
  return Math.max(0, 0.226 - 0.146 * Math.floor((-3.57 - v) / 0.33));
}

export function atDockShelter(x: number, z: number, radius: number) {
  const dx = x - dockOrigin.x,
    dy = dockOrigin.z - z;
  return (
    Math.abs(c * dx + s * dy - mooring.shelter.u) < 1.9 + radius &&
    Math.abs(-s * dx + c * dy - mooring.shelter.v) < 5.02 + radius
  );
}

// Earlier walkways reached over today's open water. Keep their original
// transforms independent of the current mooring so old saves retain position.
const oldAngle = (132 * Math.PI) / 180;
const length = Math.hypot(8.9, 5.7);
const northAngle = (143 * Math.PI) / 180;
const previousDocks = [
  [75.5, -348, Math.cos(northAngle), Math.sin(northAngle)],
  [76.2, -336.1, Math.cos(oldAngle), Math.sin(oldAngle)],
  [11.5, -365, -8.9 / length, 5.7 / length],
] as const;
export function wasOnOldDock(x: number, z: number) {
  return previousDocks.some(([ox, oz, cos, sin]) => {
    const dx = x - ox,
      dy = oz - z;
    return onDeck(cos * dx + sin * dy, -sin * dx + cos * dy);
  });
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
