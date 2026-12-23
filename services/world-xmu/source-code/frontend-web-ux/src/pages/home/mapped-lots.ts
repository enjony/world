import { furongHouses } from "./furong-plan";
import { along, rows, schools, haiyun } from "./public-places";
import { westSquare, southSquare } from "./science-plan";
import type { Campus } from "./campus";
import { type Outline, inside, map } from "./geography";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";
import type { GuidedScene } from "./scene-guide";

// These are planting clearances, not cadastral boundaries. Clip both the
// walk-level planting and distant aerial crowns to the same open yards.
export const nurseryYard: Outline = [
  [120, -301],
  [129, -309],
  [145, -319],
  [179, -336],
  [203, -324],
  [195, -293],
  [193, -255],
  [187, -240],
  [171, -247],
  [161, -264],
  [145, -269],
  [121, -279],
];
export const factoryYard: Outline = [
  [-225, -731],
  [-219, -760],
  [-212, -781],
  [-196, -785],
  [-164, -747],
  [-174, -725],
  [-206, -708],
  [-224, -715],
];
export const climbYard: Outline = [
  [-274, -784],
  [-247, -785],
  [-221, -772],
  [-229, -729],
  [-249, -729],
  [-270, -751],
];
export const huaqiaoYard: Outline = [
  [-365, -317],
  [-340, -322],
  [-331, -307],
  [-334, -275],
  [-357, -280],
  [-375, -292],
];
export const yifuYard: Outline = [
  [-646.4, -455.3],
  [-594.3, -432.3],
  [-598.1, -418.7],
  [-589.0, -404.8],
  [-587.7, -397.7],
  [-606.3, -355.6],
  [-638.3, -369.8],
  [-643.4, -383.0],
  [-662.2, -392.4],
  [-659.4, -416.2],
];
export const mailYard: Outline = [
  [-1160.7, -362.3],
  [-1156.9, -366.1],
  [-1145.4, -360.2],
  [-1142.1, -356.7],
  [-1136.6, -346.8],
  [-1138.6, -336.9],
  [-1154.5, -335.6],
  [-1156.7, -348.9],
  [-1160.6, -354.1],
];
// Public dining rooms have individual walls instead of a solid footprint.
// Retain their complete outlines for both street trees and aerial crowns.
export function openDiningHall(id: number) {
  return id === 560033614 || id === 154987224;
}
// Both the campus map and the west elevation show uninterrupted paving
// from the street to the stair. The rows of palms resume on either side.
// An open gallery is clear to a walker but still covered by a roof.
// Share its actual course with the aerial and ground planting passes.
const arcades = furongHouses.map(([x, z, yaw, w, d]): Outline => {
  const f = { x, z, yaw },
    v = d / 2;
  return [
    along(f, -w / 2, v - 2.61),
    along(f, w / 2, v - 2.61),
    along(f, w / 2, v + 1),
    along(f, -w / 2, v + 1),
  ];
});
const teachingWing: Outline = [
  along(haiyun, -16, 1),
  along(haiyun, 16, 1),
  along(haiyun, 16, -17),
  along(haiyun, -16, -17),
];
export const mappedYards = [
  ...arcades,
  teachingWing,
  westSquare,
  southSquare,
  mailYard,
  yifuYard,
  huaqiaoYard,
  climbYard,
  factoryYard,
  nurseryYard,
  ...map.buildings
    .filter(([id]) => openDiningHall(id) || [...rows, ...schools].some((row) => row.lot === id))
    .map(([, , outline]) => outline),
];
const boxes = mappedYards.map((ring) => {
  const x = ring.map((p) => p[0]),
    z = ring.map((p) => p[1]);
  return { ring, x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) };
});
export function inMappedYard(x: number, z: number) {
  return boxes.some(
    (b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inside(b.ring, x, z),
  );
}

export function siteView(
  x: number,
  z: number,
  h: number,
  u: number,
  v: number,
  y: number,
  fov: number,
  light = 0,
): GuidedScene["views"][number] {
  return [x, terrainHeight(x, z) + h, z, u, terrainHeight(u, v) + y, v, fov, light];
}

// The Blender reference keeps the surveyed scene. New lots use the same
// instancing, roof map and collision frame, independently of its export order.
export function buildLot(c: Campus, draw: (c: Campus) => void) {
  const { ox, oz, axis, base, lot, finishKey, rooftop, seed } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  c.place();
  c.base = undefined;
  draw(c);
  Object.assign(c, { ox, oz, axis, base, lot, finishKey, rooftop, seed });
}

export function gradedWalk(c: Campus, points: Outline, width: number, color: string) {
  const paths = new GradedPaving(c);
  const { ox, oz, axis } = c;
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]!,
      [u, v] = points[i]!;
    c.place((x + u) / 2, (z + v) / 2, Math.atan2(z - v, u - x));
    paths.box(
      0,
      0.01 + 0.005 * (i % 2),
      0,
      Math.hypot(u - x, v - z) + width * 0.42,
      0.041,
      width,
      color,
    );
  }
  paths.finish();
  c.place(ox, oz, axis);
}
