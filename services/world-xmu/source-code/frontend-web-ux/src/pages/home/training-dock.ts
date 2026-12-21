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
// The upper gate is on the SE side of the boathouse. Descending is +u,
// across the path towards the lake apron. Only the number of visible edges
// constrains the riser count. The profile is shared with watersports.py.
const halfWalk = mooring.walk.width / 2;
const halfStair = steps.width / 2;
const stairEnd = steps.footU - steps.count * steps.run;
const upper = 0.51 + steps.count * steps.rise;
const rim = mooring.walk.stations;
const gate = rim[mooring.walk.gateIndex]![0]! + halfWalk;
const directions = rim.slice(1).map(([u, v], i) => {
  const du = u! - rim[i]![0]!,
    dv = v! - rim[i]![1]!;
  const length = Math.hypot(du, dv);
  return { x: du / length, y: dv / length, length };
});
// Offsets at mitred bends, expressed along the current segment per metre
// across it. The end of one slab is the start of the next at every width.
const walk = directions.map(({ x, y, length }, i) => {
  const [a, b, h] = rim[i]!;
  const [c, d, k] = rim[i + 1]!;
  const offset = (j: number) => {
    const dir = directions[j];
    return dir ? (y * dir.x - x * dir.y) / (1 + x * dir.x + y * dir.y) : 0;
  };
  return {
    a: a!,
    b: b!,
    h: h!,
    dy: k! - h!,
    x,
    y,
    length,
    xMin: Math.min(a!, c!) - 2.9,
    xMax: Math.max(a!, c!) + 2.9,
    yMin: Math.min(b!, d!) - 2.9,
    yMax: Math.max(b!, d!) + 2.9,
    lo: offset(i - 1),
    hi: offset(i + 1),
  };
});
function rimHeight(u: number, v: number, radius = -1) {
  for (const leg of walk) {
    if (u < leg.xMin || u > leg.xMax || v < leg.yMin || v > leg.yMax) continue;
    const a = u - leg.a,
      b = v - leg.b;
    const side = b * leg.x - a * leg.y;
    const along = a * leg.x + b * leg.y;
    const start = leg.lo * side,
      end = leg.length + leg.hi * side;
    if (along < start - seam || along > end + seam) continue;
    if (radius < 0) {
      if (Math.abs(side) <= halfWalk + seam)
        return leg.h + leg.dy * ((along - start) / (end - start));
    } else if (Math.abs(Math.abs(side) - halfWalk - 0.075) <= radius + 0.09) {
      // Low kerb/planting on the hillside and a gate on the inside edge.
      const opening =
        Math.abs(v - steps.v) < halfStair - radius && Math.abs(u - gate) < 0.65 + radius;
      if (!opening) return 1;
    }
  }
}
function sidePath(u: number, v: number) {
  if (u < gate - seam || u > court[0]! + seam || Math.abs(v - steps.v) > halfStair + seam) return;
  if (u >= steps.footU) return 0.51;
  if (u <= stairEnd) return upper;
  const tread = Math.min(steps.count, Math.ceil((steps.footU - u) / steps.run));
  return 0.51 + tread * steps.rise;
}
function platformHeight(u: number, v: number) {
  if (u < court[0]!) {
    if (u >= steps.footU && v >= shelter.v + shelter.d / 2 && v <= steps.v - halfStair) return 0.51;
    if (u >= -9.76 && v >= court[2]! && v <= shelter.v - shelter.d / 2) return 0.51;
    const side = sidePath(u, v);
    if (side !== undefined) return side;
  }
  if (withinRoof(u, v, 0)) return 0.51;
  if (inRect(u, v, bridge)) return 0.502 - (0.208 * (v - bridge[1]!)) / (bridge[3]! - bridge[1]!);
  if (inRect(u, v, crossbar) || inRect(u, v, arm)) return 0.27;
  const lip = -5 - 0.085 * u;
  if (v <= lip + seam && u >= court[0]! - seam && u <= wallAt(v) + seam && v >= court[2]! - seam)
    return v >= lip - 1.75 ? 0.468 : 0.51;
  return rimHeight(u, v);
}

export function dockHeight(x: number, z: number) {
  if (Math.abs(x - platform.x) > 34 || Math.abs(z - platform.z) > 34) return;
  const { u, v } = local(x, z);
  return platformHeight(u, v);
}

function withinRoof(u: number, v: number, radius: number) {
  return (
    Math.abs(u - shelter.u) < shelter.w / 2 + 0.15 + radius &&
    Math.abs(v - shelter.v) < shelter.d / 2 + 0.125 + radius
  );
}
export function atDockShelter(x: number, z: number, radius: number) {
  const { u, v } = local(x, z);
  return withinRoof(u, v, radius);
}

export function nearBoatYard(x: number, z: number, margin: number) {
  const { u, v } = local(x, z);
  return u > -17 - margin && u < 12 + margin && v > -34 - margin && v < 1 + margin;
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

// Two independently entered rooms share a roof. Leave an open, covered
// passage at the recessed return. Keep the roof footprint separate from
// wall collision so that gliding and a restored rooftop save still work.
function roomWall(x: number, y: number, radius: number) {
  const w = shelter.w / 2,
    d = shelter.d / 2;
  const [rear, front] = shelter.passage as [number, number];
  const wall = radius + 0.115;
  if (Math.abs(x) > w + wall || Math.abs(y) > d + wall) return false;
  if (Math.abs(x + w) < wall || Math.abs(y + d) < wall) return true;
  if (Math.abs(x - w) < wall && (y < rear + wall || y > front - wall)) return true;
  if (
    Math.abs(y - d) < wall &&
    Math.abs(x - shelter.frontDoor) > shelter.frontDoorWidth / 2 - radius
  )
    return true;
  if (
    Math.min(Math.abs(y - rear), Math.abs(y - front)) < wall &&
    Math.abs(x - shelter.doorCenter) > shelter.doorWidth / 2 - radius
  )
    return true;
  // Low storage along the solid rear wall of each room.
  return (
    x < -w + 0.64 + radius &&
    (Math.abs(y - 4.75) < 1.95 + radius || Math.abs(y + 5.7) < 2.65 + radius)
  );
}

// The chase camera traces above the terrain, so the foot-level wall checks
// alone cannot stop it passing through glass or rising through the soffit.
export function dockCameraBlocked(x: number, z: number, aboveWater: number) {
  if (aboveWater > 4.85 || Math.abs(x - platform.x) > 36 || Math.abs(z - platform.z) > 36)
    return false;
  const { u, v } = local(x, z);
  const dx = u - shelter.u,
    dy = v - shelter.v;
  const margin = 0.16;
  if (Math.abs(dx) < 3.87 + margin && dy > -11.17 - margin && dy < 11.65 + margin) {
    const roof = 3.44 + Math.abs(dx - 0.48) * (dx > 0.48 ? 0.226 : 0.161);
    if (aboveWater <= roof + 0.19 + margin) {
      if (aboveWater >= roof - 0.15 - margin || roomWall(dx, dy, margin)) return true;
      if (
        aboveWater >= 2.72 - margin &&
        Math.abs(dx) < shelter.w / 2 + margin &&
        [shelter.d / 2, ...shelter.passage].some((y) => Math.abs(dy - y) < 0.1 + margin)
      )
        return true;
    }
  }
  const floor = platformHeight(u, v);
  return floor !== undefined && aboveWater < floor + margin;
}

export function mooringBlocked(x: number, z: number, radius: number) {
  if (Math.abs(x - platform.x) > 36 + radius || Math.abs(z - platform.z) > 36 + radius)
    return false;
  const { u, v } = local(x, z);
  const lateral = u - shelter.u,
    along = v - shelter.v;
  if (roomWall(lateral, along, radius) || rimHeight(u, v, radius) !== undefined) return true;
  if (
    u < steps.footU + radius &&
    u > gate - radius &&
    Math.abs(Math.abs(v - steps.v) - halfStair - 0.105) < 0.124 + radius
  )
    return true;
  if (
    u > -9.76 - radius &&
    u < -0.42 + radius &&
    v < court[2]! + radius &&
    v > court[2]! - 0.26 - radius
  )
    return true;
  // Bench and spare vests on the short lake-facing wall.
  if (
    Math.abs(lateral - 0.91) < 1.475 + radius &&
    along > shelter.d / 2 - radius &&
    along < shelter.d / 2 + 0.69 + radius
  )
    return true;
  // Open awning panes project beyond the long glass wall.
  if (
    Math.abs(lateral - shelter.w / 2 - 0.245) < 0.19 + radius &&
    shelter.awnings.some((at) => Math.abs(along - at) < 0.325 + radius)
  )
    return true;
  // Stools and life jackets sit just beyond the long glass wall.
  if (
    Math.abs(u - (shelter.u + shelter.w / 2 + 0.49)) < 0.24 + radius &&
    ((v > shelter.v - 9.34 - radius && v < shelter.v - 3.92 + radius) ||
      shelter.stools.some((d) => Math.abs(v - shelter.v - d) < 0.23 + radius))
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
