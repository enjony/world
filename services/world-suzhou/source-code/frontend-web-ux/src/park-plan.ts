import {
  closest,
  entryWay,
  inside,
  local,
  sample,
  transform,
  type Lot,
  type Point,
} from "./geography";
import { halls, onPath, inPond, outline, paths } from "./park";
import { radius as playerRadius } from "./walking";

export const isTing = (h: Lot) => h.name!.endsWith("亭") || h.id === 485084767;
export const roundDoor = halls.find((h) => h.id === 508113065)!;
export const styles = halls.map((h) => {
  const ting = isTing(h),
    gate = h === roundDoor,
    major = h.id === 485084803;
  const walls = h.id === 485084751 ? 6 : h.id === 485084748 ? 8 : 4;
  const radius = ting
    ? Math.max(1.29, Math.min(h.width, h.depth) * (walls === 4 ? 0.65 : 0.569))
    : 0;
  const height = ting ? 3.04 + radius * 0.262 : h.height + 0.38;
  const base = ting ? 0.396 : 0.149;
  const pillars: Point[] = [],
    screens: [Point, Point][] = [];
  if (ting) {
    for (let k = 0; k < walls; k++) {
      const a = h.angle + (Math.PI * 2 * k) / walls;
      pillars.push([h.x + radius * Math.cos(a), h.z + radius * Math.sin(a)]);
    }
    for (let i = 0; i < walls; i++)
      if (i % 2 === 0) screens.push([pillars[i]!, pillars[(i + 1) % walls]!]);
  } else if (!gate) {
    const half = h.width / 2 - 0.22;
    const n = h.width >= 8.65 ? 5 : 3;
    for (const s of [-1, 1]) {
      const v = s * (h.depth / 2 - 0.3);
      for (let i = 0; i <= n; i++)
        pillars.push(transform(h.x, h.z, h.angle, half * ((2 * i) / n - 1), v));
      // Fret screens stop short of the central opening, preserving a view
      // from the gallery entrance through the hall to the water.
      const u = s * half;
      if (h.depth > 3.6)
        for (const sign of [-1, 1])
          screens.push([
            transform(h.x, h.z, h.angle, u, sign * 0.84),
            transform(h.x, h.z, h.angle, u, sign * (h.depth / 2 - 0.3)),
          ]);
    }
  }
  return { h, ting, gate, major, walls, radius, height, base, pillars, screens };
});
export type Building = (typeof styles)[number];
export const moonY = 1.098;
export const gateLength = 4.13;
// Sculta's inner jamb is a 1.32 m circle. Feet at ground level are the
// widest part of the avatar relative to the sunken opening.
const gateClearance = Math.sqrt(1.32 ** 2 - moonY ** 2) - playerRadius;
export const nearHall = (x: number, z: number, space: number) =>
  styles.some(({ h }) => {
    if (Math.abs(h.x - x) > 16 + space || Math.abs(h.z - z) > 16 + space) return false;
    const [u, v] = local(x, z, h, h.angle);
    return Math.abs(u) < h.width / 2 + space && Math.abs(v) < h.depth / 2 + space;
  });
export function riseAt(x: number, z: number) {
  for (const { h, base, ting, gate, radius, walls } of styles) {
    if (gate || Math.abs(x - h.x) > 14 || Math.abs(z - h.z) > 14) continue;
    const [u, v] = local(x, z, h, h.angle);
    if (ting) {
      const half = Math.PI / walls;
      const a = Math.atan2(v, u);
      const axis = (Math.floor(a / (2 * half)) + 0.5) * 2 * half;
      const d = (u * Math.cos(axis) + v * Math.sin(axis)) / Math.cos(half) - radius;
      if (d <= 0.18) return base;
      if (d <= 0.48) return (base * 2) / 3;
      if (d <= 0.77) return base / 3;
    } else if (Math.abs(u) <= h.width / 2 + 0.135 && Math.abs(v) <= h.depth / 2 + 0.135)
      return base;
  }
  return 0;
}
// The connector from Dongbei Street is added locally and therefore
// absent from the survey's onPath check.
function nearEntrance(x: number, z: number) {
  return entryWay.some((p, i) => i && closest(x, z, entryWay[i - 1]!, p) < 2.62);
}
export const groves: { x: number; z: number; id: number; size: number; willow: boolean }[] = [];
for (let i = 0; i < 714; i++) {
  const x = -670 + sample(i + 24039) * 345,
    z = -1340 + sample(i + 476) * 175;
  if (
    !inside(x, z, outline) ||
    inPond(x, z) ||
    nearHall(x, z, 4) ||
    onPath(x, z, 1.98) ||
    nearEntrance(x, z) ||
    groves.some((t) => Math.hypot(t.x - x, t.z - z) < 6.8)
  )
    continue;
  groves.push({ x, z, id: i + 9321, size: 0.77 + 0.727 * sample(315 + i), willow: i % 5 === 0 });
}
// Two footways start at the perimeter and finish on Dongbei. Their end
// points are rounded to decimetres, so project onto the nearest wall.
// Carve the same openings in the visible and physical perimeter.
const approaches = paths
  .filter(([id]) => id === 485084780 || id === 685088117)
  .map(([, , line]) => line);
export const gardenWalls: [Point, Point][] = [];
for (let i = 0; i < outline.length; i++) {
  const a = outline[i]!,
    b = outline[(i + 1) % outline.length]!;
  const south = Math.max(a[1], b[1]);
  if (south > -1195 || (Math.min(a[0], b[0]) < -620 && south > -1240)) continue;
  const door = approaches.find(([p]) => closest(...p!, a, b) < 0.3)?.[0];
  if (!door) {
    gardenWalls.push([a, b]);
    continue;
  }
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const u = (door[0] - a[0]) * Math.cos(angle) + (door[1] - a[1]) * Math.sin(angle);
  // A 2.54 m opening leaves room for the full 1.7 m walk at the oblique
  // east approach, including the radius of the walker at each wall end.
  gardenWalls.push(
    [a, transform(...a, angle, u - 1.27, 0)],
    [transform(...a, angle, u + 1.27, 0), b],
  );
}
export const rockBeds: { x: number; z: number; size: number; id: number }[] = [];
for (let i = 0; i < 501; i++) {
  const x = -666 + sample(i + 5139) * 340,
    z = -1338 + sample(i + 12278) * 166;
  if (
    !inside(x, z, outline) ||
    nearHall(x, z, 1.316) ||
    inPond(x, z) ||
    onPath(x, z, 1.63) ||
    nearEntrance(x, z)
  )
    continue;
  rockBeds.push({ x, z, size: sample(i + 709), id: i });
}
// Use local bands to keep the moving camera's height check independent of
// the total number of garden paths. The raised Xiaofeihong deck is handled
// by walking.ts and must not create another flat path at the waterline.
type Segment = { a: Point; b: Point; bridge: boolean; first: boolean; last: boolean };
const pathsByBand = new Map<number, Segment[]>();
const band = (z: number) => Math.floor(z / 8);
for (const [id, bridge, points] of paths) {
  if (id === 485084818) continue;
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1]!,
      b = points[j]!;
    const seg = { a, b, bridge: !!bridge, first: j === 1, last: j === points.length - 1 };
    for (let i = band(Math.min(a[1], b[1]) - 1); i <= band(Math.max(a[1], b[1]) + 1); i++) {
      const paths = pathsByBand.get(i);
      if (paths) paths.push(seg);
      else pathsByBand.set(i, [seg]);
    }
  }
}
function pathHeight(x: number, z: number, clearance = false) {
  const local = pathsByBand.get(band(z));
  if (!local) return 0;
  let height = 0;
  for (const { a, b, bridge, first, last } of local) {
    if (x < Math.min(a[0], b[0]) - 1 || x > Math.max(a[0], b[0]) + 1) continue;
    const halfWidth = clearance ? (bridge ? 0.766 : 0.85) - playerRadius : bridge ? 0.975 : 0.85;
    if (closest(x, z, a, b) >= halfWidth) continue;
    // ribbon() cuts each end perpendicular to the path. A round cap would
    // extend the bridge height onto its lower stone approach.
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    if (first && (x - a[0]) * dx + (z - a[1]) * dz < -0.0001) continue;
    if (last && (x - b[0]) * dx + (z - b[1]) * dz > 0.0001) continue;
    if (bridge) return 0.078;
    height = 0.035;
  }
  return height;
}
export function floor(x: number, z: number) {
  return riseAt(x, z) || pathHeight(x, z);
}

// Outside the measured garden, only continuous paved approaches are
// walkable. Three short, detached spans in the survey have no approach.
const exterior = [
  ...approaches.map((line) => {
    // Continue the clearance through the thickness of the jamb. A round
    // end cap at the survey pin would pinch one side of the angled entry.
    const a = line[0]!,
      b = line[1]!;
    return [transform(...a, Math.atan2(b[1] - a[1], b[0] - a[0]), -0.5, 0), ...line];
  }),
  ...paths.filter(([id]) => id === 862957756 || id === 508222888).map(([, , line]) => line),
];
function onApproach(x: number, z: number) {
  const near = (line: Point[], half: number) =>
    line.some((p, i) => i && closest(x, z, line[i - 1]!, p) < half - playerRadius);
  return near(entryWay, 2) || exterior.some((line) => near(line, 0.85));
}

// Match doorway() in dongbei.ts, including each circular stone base
// and the projecting wooden window frames on the street-facing side.
const entrance = { x: entryWay[1]![0], z: entryWay[1]![1], angle: -0.12 };
function hitsEntrance(x: number, z: number) {
  if (Math.abs(z - entrance.z) > 3 || Math.abs(x - entrance.x) > 14) return false;
  const [u, v] = local(x, z, entrance, entrance.angle);
  const side = Math.abs(u);
  if (Math.hypot(side - 2.13, Math.abs(v) - 0.541) < 0.27 + playerRadius) return true;
  const frame =
    Math.abs(side - 4.861) < 0.965 + playerRadius || Math.abs(side - 8.79) < 0.965 + playerRadius;
  return (
    Math.abs(side - 7.321) < 10.388 / 2 + playerRadius &&
    v > -0.583 / 2 - playerRadius &&
    v < (frame ? 0.367 : 0.583 / 2) + playerRadius
  );
}
export function clear(x: number, z: number) {
  if (hitsEntrance(x, z) || (!inside(x, z, outline) && !onApproach(x, z))) return false;
  for (const { h, gate, pillars, screens, ting, major } of styles) {
    if (Math.abs(x - h.x) > 14 || Math.abs(z - h.z) > 14) continue;
    if (gate) {
      const [u, v] = local(x, z, h, h.angle);
      if (
        Math.abs(v) < 0.19 + playerRadius &&
        Math.abs(u) < gateLength + playerRadius &&
        Math.abs(u) > gateClearance
      )
        return false;
    }
    const foot = ((ting ? 0.088 : major ? 0.152 : 0.109) * 0.256) / 0.156;
    if (
      pillars.some(([a, b]) => Math.hypot(x - a, z - b) < playerRadius + foot) ||
      screens.some(([a, b]) => closest(x, z, a, b) < playerRadius + 0.109)
    )
      return false;
  }
  if (
    groves.some(
      (o) => Math.abs(o.z - z) < 1 && Math.hypot(x - o.x, z - o.z) < playerRadius + 0.25 * o.size,
    )
  )
    return false;
  if (
    rockBeds.some(
      ({ x: u, z: v, id, size }) =>
        id % 5 === 0 &&
        Math.abs(v - z) < 2 &&
        Math.hypot(u - x, v - z) < playerRadius + 0.88 * (0.54 + size),
    )
  )
    return false;
  if (gardenWalls.some(([a, b]) => closest(x, z, a, b) < playerRadius + 0.156)) return false;
  return !inPond(x, z) || riseAt(x, z) > 0 || pathHeight(x, z, true) > 0;
}
