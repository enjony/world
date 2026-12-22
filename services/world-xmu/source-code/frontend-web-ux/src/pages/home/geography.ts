import { standHeight, standPoint } from "./shangxian";
import siming from "./siming.json" with { type: "json" };
import { baichengCoast, coastalOutlines } from "./baicheng-coast";
import { shoreline } from "./shoreline";
import { dockHeight } from "./training-dock";
import layout from "../../../../../data/osm/white-layout.json" with { type: "json" };
export type Pair = [number, number];
export type Outline = Pair[];
type Survey = {
  land: Outline;
  roads: [number, number, number, Outline][];
  buildings: [number, number, Outline][];
  buildingUses: Record<number, string>;
  water: [number, Outline][];
  waterHoles: Record<number, Outline[]>;
  fields: [number, Outline][];
  sand: Outline[];
};
// Imported from the saved Blender meshes. Streets keep their calibrated
// grades, bridge widths and cut points to preserve routes and existing saves.
const northFork: Pair = [-113.9, -679.22];
function campusRoad(id: number, points: Outline): Outline {
  // The coastal dormitory footprint straddled way 129281220 in the
  // generalised base map. Follow its southern frontage on the upper road.
  if (id === 129281220)
    return [
      ...points.slice(0, 11),
      [-32, 202.7],
      [-13, 203.4],
      [10, 209],
      [34, 209.7],
      [49, 210.8],
      ...points.slice(13, -2),
      // The law school's entrance apron, lamps and trees occupy the south verge.
      [234, 226],
      [256, 227.5],
      [284, 234.5],
      ...points.slice(-2),
    ];
  // Continue the last flight to the paved beach path. Share this endpoint
  // with the walking surface, aerial clearance test and mini-map.
  if (id === 308027982) return [...points, [-277.3, 216.8]];
  // Keep the short access spur connected where the north walk leaves
  // the reservoir. Only this spur should enter the neighbouring road.
  if (id === 152570609)
    return [
      ...points.slice(0, 3),
      [-103.3, -678.6],
      northFork,
      [-118.85, -677.7],
      [-123.1, -675.32],
      ...points.slice(7),
    ];
  if (id === 152570614) return [points[0]!, [-118.7, -681.49], northFork];
  // Behind the reservoir dam the original 8 m strip covered part of
  // the path and the water. Ease it inland, retaining both junctions.
  if (id === 127162425)
    return [
      ...points.slice(0, 24),
      [-83.5, -321.6],
      [-74, -321.9],
      [-67.5, -321.7],
      [-60, -320.72],
      [-49, -318.5],
      [-40, -316.3],
      [-33.2, -314.0],
      [-28, -312],
      [-22.2, -309.45],
      [-18, -306.7],
      [-13.7, -301.3],
      [-9, -294.1],
      [-4.8, -288.9],
      [0.1, -285.25],
      [6.5, -282.3],
      [11.4, -280.73],
      [17.2, -279.32],
      [23.5, -277.75],
      [29.85, -274.8],
      [37.5, -269.9],
      [48.6, -262.96],
      [56.2, -258.62],
      [64.3, -255.35],
      [72.7, -253.05],
      [80.7, -251.34],
      [91.6, -249.88],
      [100, -249.02],
      [110, -248.85],
      ...points.slice(-2),
    ];
  // A straight line between the two survey nodes cuts through all four
  // columns. Pass between the first granite step and the balustrade.
  if (id === 425103825) {
    const walk = [
      [-29, 2],
      [-23, 2.8],
      [-17, 4.6],
      [-13, 5.12],
      [13, 5.12],
      [17, 4.6],
      [23, 2.8],
      [29, 2],
    ];
    return [
      ...points.slice(0, 5),
      ...walk.map(([s, d]): Pair => {
        const { x, z } = standPoint(s!, d!);
        return [x, z];
      }),
      ...points.slice(5),
    ];
  }
  // Split the long stair at the cross street (151338203). Each flight
  // stops at its own kerb. The last one ends on the entrance landing.
  if (id === 151338236)
    return [points[0]!, [-485.221657, -10.194973], points[1]!, [-475.48, 44.85]];
  // Take the path around the western headwall to leave the bore clear.
  if (id === 155228882) return [points[0]!, [-206.5, -109], [-206.5, -122], ...points.slice(1)];
  // Stay in the lane between the end wall of 156122782 and the next
  // building. Keep the intersection and both original tie-ins.
  if (id === 300925942)
    return [
      points[0]!,
      points[1]!,
      [-995.4, -324],
      [-992.6, -332.1],
      points[2]!,
      ...points.slice(3),
    ];
  return points;
}
export const map = {
  ...siming,
  ...layout,
  ...coastalOutlines(siming.land as Outline, siming.sand as Outline[]),
  roads: (siming.roads as Survey["roads"]).map(([id, w, b, points]) => [
    id,
    w,
    b,
    campusRoad(id, points),
  ]),
  water: (siming.water as Survey["water"]).map(shoreline),
} as unknown as Survey;
// A saved position may have changed from beach to water or vice versa.
// Compare the actual rings so unrelated invalid positions still fail validation.
export function changedBeach(x: number, z: number) {
  return (
    x >= baichengCoast[0]![0] &&
    x <= baichengCoast.at(-1)![0] &&
    inside(siming.land as Outline, x, z) !== inside(map.land, x, z)
  );
}
export const furong = map.water.find(([id]) => id === 177695044)![1];
export const reservoir = map.water.find(([id]) => id === 152570681)![1];
// Foot saves on the former grassy point now belong on the water. Keep
// this check local so an unrelated invalid save still follows normal validation.
const formerBank = (siming.water as Survey["water"]).find(([id]) => id === 152570681)![1];
export function wasInletSpur(x: number, z: number) {
  return inside(reservoir, x, z) && !inside(formerBank, x, z);
}
import { lakeLevel, furongLevel } from "./heightmap";
export { lakeLevel, furongLevel };
// Ground, picking and flight keep references to the same outer rings.
const islands = new Map<Outline, Outline[]>();
for (const [id, ring] of map.water) {
  const holes = map.waterHoles[id];
  if (holes?.length) islands.set(ring, holes);
}
export function onIsland(ring: Outline, x: number, z: number, radius = 0) {
  return (
    islands
      .get(ring)
      ?.some(
        (hole) => inside(hole, x, z) && (radius === 0 || edgeDistance(hole, x, z) >= radius),
      ) ?? false
  );
}
export const furongIslands = islands.get(furong) ?? [];
export const isYanwuCourt = (way: number) => way >= 1116456166 && way <= 1116456184;

export function span(points: Outline) {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]);
  const x1 = Math.min(...xs),
    x2 = Math.max(...xs),
    z1 = Math.min(...zs),
    z2 = Math.max(...zs);
  return { x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: x2 - x1, d: z2 - z1 };
}
export function inside(points: Outline, x: number, z: number) {
  let hit = false,
    prev = points[points.length - 1]!;
  for (const cur of points) {
    if (
      cur[1] > z !== prev[1] > z &&
      x < ((prev[0] - cur[0]) * (z - cur[1])) / (prev[1] - cur[1]) + cur[0]
    )
      hit = !hit;
    prev = cur;
  }
  return hit;
}
export function distanceToSegment(x: number, z: number, a: Pair, b: Pair) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const u = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)),
  );
  const ex = x - a[0] - u * dx,
    ez = z - a[1] - u * dz;
  return Math.sqrt(ex * ex + ez * ez);
}
export function edgeDistance(points: Outline, x: number, z: number) {
  let best = Infinity,
    prev = points[points.length - 1]!;
  for (const cur of points) {
    best = Math.min(best, distanceToSegment(x, z, prev, cur));
    prev = cur;
  }
  return best;
}
// Match the three rendered water planes in atmosphere.ts. Ornamental ponds
// keep their original solid banks. Never treat the map's edge as a shore.
const waters = [
  { outline: furong, level: furongLevel + 0.013, ...span(furong) },
  { outline: reservoir, level: lakeLevel + 0.018, ...span(reservoir) },
];
export function waterHeight(x: number, z: number) {
  if (dockHeight(x, z) !== undefined) return;
  for (const lake of waters) {
    if (
      Math.abs(x - lake.x) <= lake.w / 2 &&
      Math.abs(z - lake.z) <= lake.d / 2 &&
      inside(lake.outline, x, z) &&
      !onIsland(lake.outline, x, z)
    )
      return lake.level;
  }
  return inside(map.land, x, z) ? undefined : -0.15;
}

// Carry the two viaducts round the footbridge stairs. Reuse this small
// realignment for deck geometry, collision queries and the express bus.
export function coastalDeck(id: number, path: Outline): Outline {
  return id === 152446094 || id === 152446096
    ? path.map(([x, z]) => [x, z + 12 * Math.max(0, Math.min(1, (x + 350) / 38, (-248 - x) / 24))])
    : path;
}
// Match the shifted coastal viaducts in scenery.ts. Boats can pass beneath
// the spans but a vertical descent from above must not cross the deck.
const spans = map.roads
  .filter(([, , elevated]) => elevated)
  .map(([id, w, , path]) => {
    const points = coastalDeck(id, path);
    return { points, radius: w / 2 + 1, ...span(points) };
  });
export function underBridge(x: number, z: number) {
  for (const bridge of spans) {
    if (
      Math.abs(x - bridge.x) > bridge.w / 2 + bridge.radius ||
      Math.abs(z - bridge.z) > bridge.d / 2 + bridge.radius
    )
      continue;
    for (let i = 1; i < bridge.points.length; i++)
      if (distanceToSegment(x, z, bridge.points[i - 1]!, bridge.points[i]!) < bridge.radius)
        return true;
  }
  return false;
}
export const spawn = {
  player: { x: -763.11, z: -518.05, yaw: 1.972 },
  car: { x: -759.92, z: -514.71, yaw: 1.972 },
};

import { fieldLevel } from "./heightmap";
import { diningHeight, lawHeight } from "./haibin-plan";
import { artsHeight } from "./arts-plan";
export function elevation(x: number, z: number, ground: number) {
  if (x > 140 && x < 173 && z > 214 && z < 240) return diningHeight(x, z);
  if (x > 241 && x < 249 && z > 241 && z < 253) return lawHeight(x, z);
  if (x > 410 && x < 510 && z > 370 && z < 410) return artsHeight(x, z);
  const y = standHeight(x, z);
  return y > 0 ? Math.max(0, fieldLevel + y - ground) : 0;
}
