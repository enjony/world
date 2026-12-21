// The floating arm points southwest. Its open side and the training lanes
// face the two skyline landmarks. Keep their headings independent.
import mooring from "./mooring.json" with { type: "json" };

const { platform, shelter, court, bridge, crossbar, arm, shade, taper, sideSteps: steps } = mooring;
const radians = Math.PI / 180;
export const dockHeading = (mooring.bearingDeg - 360) * radians;
export const platformHeading = (platform.bearingDeg - 360) * radians;
const c = Math.cos(platformHeading),
  s = Math.sin(platformHeading);
const seam = 1e-8;

// Blender's local coordinates are +u along the crossbar and +v out over
// the water. In the game +z points south.
export function dockPoint(u: number, v: number) {
  return { x: platform.x + u * c + v * s, z: platform.z + u * s - v * c };
}
export const dockOrigin = dockPoint(-3.3, -2.1);

function local(x: number, z: number) {
  const dx = x - platform.x,
    dz = z - platform.z;
  return { u: c * dx + s * dz, v: s * dx - c * dz };
}
function inRect(u: number, v: number, bounds: readonly number[]) {
  return (
    u >= bounds[0]! - seam &&
    u <= bounds[2]! + seam &&
    v >= bounds[1]! - seam &&
    v <= bounds[3]! + seam
  );
}

// Follow the stepped garden edge and the four stations in the Blender plan.
function wallAt(v: number) {
  for (let i = 1; i < taper.length; i++) {
    const a = taper[i - 1]!,
      b = taper[i]!;
    if (v >= b[1]!) return a[0]! + (b[0]! - a[0]!) * Math.max(0, (v - a[1]!) / (b[1]! - a[1]!));
  }
  return taper.at(-1)![0]!;
}
// On the other side of the boathouse, eight steps climb off a short
// apron. The return ramp meets dry land at the rear of the path.
const stairEnd = steps.front - steps.count * steps.run;
const bend = stairEnd - steps.landing;
const rear = bend - steps.ramp;
const upper = 0.51 + steps.count * steps.rise;
function sidePath(u: number, v: number) {
  if (u < steps.left - seam || u > court[0]! + seam || v > -6.97 + seam || v < rear - seam) return;
  if (v >= steps.front || u >= steps.right) return 0.51;
  if (v >= stairEnd) {
    const tread = Math.min(steps.count, Math.ceil((steps.front - v) / steps.run));
    return 0.51 + tread * steps.rise;
  }
  return v >= bend ? upper : upper - ((upper - 0.014) * (bend - v)) / steps.ramp;
}
function platformHeight(u: number, v: number) {
  if (u < court[0]!) return sidePath(u, v);
  if (inRect(u, v, bridge)) return 0.502 - (0.208 * (v - bridge[1]!)) / (bridge[3]! - bridge[1]!);
  if (inRect(u, v, crossbar) || inRect(u, v, arm)) return 0.27;
  const lip = -5 - 0.085 * u;
  if (v <= lip + seam && u >= court[0]! - seam && u <= wallAt(v) + seam && v >= court[2]! - seam)
    return v >= lip - 1.75 ? 0.468 : 0.51;
  const run = court[2]! - v;
  if (run > 0 && run <= 1.08 && Math.abs(u + 2.4) <= 1.975)
    return 0.5065 - 0.145 * Math.min(2, Math.floor(run / 0.36));
}

export function dockHeight(x: number, z: number) {
  if (Math.abs(x - platform.x) > 34 || Math.abs(z - platform.z) > 34) return;
  const { u, v } = local(x, z);
  return platformHeight(u, v);
}

function inShelter(u: number, v: number, radius: number) {
  return (
    Math.abs(u - shelter.u) < shelter.w / 2 + 0.15 + radius &&
    Math.abs(v - shelter.v) < shelter.d / 2 + 0.125 + radius
  );
}
export function atDockShelter(x: number, z: number, radius: number) {
  const { u, v } = local(x, z);
  return inShelter(u, v, radius);
}

export function nearBoatYard(x: number, z: number, margin: number) {
  const { u, v } = local(x, z);
  return u > -11 - margin && u < 10 + margin && v > -32 - margin && v < 1 + margin;
}

// Old saves use the T-shaped deck with the indicated origin and outward axis.
// Recover a player over a removed section as a boater without losing progress.
const length = Math.hypot(8.9, 5.7);
const previousDocks = [
  [84.5, -340.5, Math.cos(95 * radians), Math.sin(95 * radians)],
  [75.5, -348, Math.cos(143 * radians), Math.sin(143 * radians)],
  [76.2, -336.1, Math.cos(132 * radians), Math.sin(132 * radians)],
  [11.5, -365, -8.9 / length, 5.7 / length],
] as const;
export function wasOnOldDock(x: number, z: number) {
  return previousDocks.some(([ox, oz, cos, sin]) => {
    const dx = x - ox,
      dy = oz - z;
    const u = cos * dx + sin * dy,
      v = -sin * dx + cos * dy;
    return v >= -4.57 - seam && v <= 12 + seam && Math.abs(u) <= (v >= 10 - seam ? 8 : 1.5) + seam;
  });
}

// Precompute each boat's orientation once. Disc tests against a tapered hull
// leave the walkway and the water between neighbouring berths usable.
function hull(row: readonly number[], halfLength: number, beam: number, power: number) {
  const a = row[2]! * radians;
  return { u: row[0]!, v: row[1]!, cos: Math.cos(a), sin: Math.sin(a), halfLength, beam, power };
}
const boats = [
  ...mooring.dragons.map((row) => hull(row.slice(1), 6.45, 0.575, 3.5)),
  ...mooring.kayaks.map((row) => hull(row, 2.21, 0.323, 1.75)),
  ...mooring.boards.map((row) => hull(row, 1.71, 0.405, 4)),
];

export function mooringBlocked(x: number, z: number, radius: number) {
  if (Math.abs(x - platform.x) > 36 + radius || Math.abs(z - platform.z) > 36 + radius)
    return false;
  const { u, v } = local(x, z);
  if (inShelter(u, v, radius)) return true;
  if (
    v < steps.front + radius &&
    v > rear - radius &&
    (Math.abs(u - steps.left + 0.13) < 0.155 + radius ||
      Math.abs(u - steps.right - 0.13) < 0.155 + radius)
  )
    return true;
  const lateral = u - shelter.u,
    along = v - shelter.v;
  // Bench and spare vests on the short lake-facing wall.
  if (
    Math.abs(lateral + 0.21) < 1.81 + radius &&
    along > shelter.d / 2 - radius &&
    along < shelter.d / 2 + 0.69 + radius
  )
    return true;
  // Open awning panes project beyond the long glass wall.
  if (
    Math.abs(lateral - shelter.w / 2 - 0.245) < 0.19 + radius &&
    [1, 4, 7, 10, 13].some(
      (i) => Math.abs(along - (shelter.d / 2 - 0.35 - (i * shelter.d) / 28)) < 0.325 + radius,
    )
  )
    return true;
  // Stools and life jackets sit just beyond the long glass wall.
  if (
    Math.abs(u - (shelter.u + shelter.w / 2 + 0.49)) < 0.24 + radius &&
    ((v > shelter.v - 9.34 - radius && v < shelter.v - 3.92 + radius) ||
      [0.7, 1.86, 4.15].some((d) => Math.abs(v - shelter.v - d) < 0.23 + radius))
  )
    return true;
  if (v < -7.65 + radius && v > -30.76 - radius) {
    const wall = wallAt(v);
    if (u >= wall - radius && u <= wall + 1.8 + radius) return true;
    if (v <= -9.35 + radius && v >= -28.34 - radius && Math.abs(u - wall + 1.28) < 0.72 + radius)
      return true;
  }
  if (Math.abs(u - shade[0]!) < 0.285 + radius && Math.abs(v - shade[1]!) < 0.285 + radius)
    return true;
  if (v < -2.5 - radius || v > 13 + radius || inRect(u, v, arm) || inRect(u, v, crossbar))
    return false;
  return boats.some((b) => {
    const du = u - b.u,
      dv = v - b.v;
    const along = Math.abs(du * b.cos + dv * b.sin);
    if (along > b.halfLength + radius) return false;
    const width = b.beam * (1 - 0.85 * Math.min(1, along / b.halfLength) ** b.power);
    return Math.abs(dv * b.cos - du * b.sin) < width + radius;
  });
}
