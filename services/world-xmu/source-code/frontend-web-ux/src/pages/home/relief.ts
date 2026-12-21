import { bank, bankHeight } from "./kindergarten-bank";
import { map, lakeLevel, reservoir } from "./geography";
import { grid, gridHeights as heights, tunnelFloor } from "./heightmap";
export { grid, lakeLevel, reservoir, tunnelFloor };

export const road = (id: number) => map.roads.find(([n]) => n === id)![3];
export const west = road(127162425).slice(0, -1);
export const east = [
  ...road(127162412).slice().reverse(),
  ...road(127162282).slice(0, -2).reverse(),
  ...road(152575078).slice(0, -1).reverse(),
  ...road(152575077).slice(0, -1).reverse(),
  ...west.slice(22, -1).reverse(),
];
export const tunnel = road(151338217);
export const tunnelYaw = Math.atan2(69.4, 1003.8);
export const tunnelZ = (x: number) => -116.9 - (x + 198.4) * Math.tan(tunnelYaw);
export function inPassage(x: number, z: number, margin = 0) {
  return x >= -198.4 - margin && x <= 805.4 + margin && Math.abs(z - tunnelZ(x)) < 4 + margin;
}
// These winding drives have their own planting and stone edges.
export const graded = new Set([
  127162425, 127162412, 127162282, 152575078, 152575077, 127162538, 152570609, 152570612, 152570614,
  152570657, 152570661, 152570693, 155228882, 425103821, 425103822, 425103823, 1240889779,
  995864501, 253932785, 152570618, 995864500, 1486350753, 1486350754, 166300027,
]);
const { x: x0, z: z0, step, cols, rows } = grid;
const stride = cols + 1;
// PlaneGeometry splits the cell along the NE–SW diagonal. Match its exact
// triangles for actors, shadows and the road surface, even on tight bends.
export function terrainHeight(x: number, z: number) {
  const y = gridHeight(x, z);
  if (x <= bank.west || x >= bank.east || z <= bank.north || z >= bank.south) return y;
  return bankHeight(x, z, y, gridHeight);
}
function gridHeight(x: number, z: number) {
  // At the cut faces the walking surface is the floor, not the slope of the roof.
  if (((x >= -200 && x <= -198.4) || (x >= 805.4 && x <= 808)) && Math.abs(z - tunnelZ(x)) < 4.1)
    return tunnelFloor;
  const a = (x - x0) / step,
    b = (z - z0) / step;
  if (a < 0 || b < 0 || a > cols || b > rows) return 0;
  const i = Math.min(cols - 1, Math.floor(a)),
    j = Math.min(rows - 1, Math.floor(b)),
    k = j * stride + i,
    u = a - i,
    v = b - j;
  const ne = heights[k + 1]!,
    sw = heights[k + stride]!;
  if (ne === sw && (u + v <= 1 ? heights[k] : heights[k + stride + 1]) === ne) return ne;
  return u + v <= 1
    ? heights[k]! * (1 - u - v) + ne * u + sw * v
    : heights[k + stride + 1]! * (u + v - 1) + ne * (1 - v) + sw * (1 - u);
}
export function slopeAlong(x: number, z: number, yaw: number) {
  if ((Math.abs(x + 198.4) < 3 || Math.abs(x - 805.4) < 3) && Math.abs(z - tunnelZ(x)) < 4.3)
    return 0;
  const dx = Math.sin(yaw) * 1.35,
    dz = -Math.cos(yaw) * 1.35;
  return (terrainHeight(x + dx, z + dz) - terrainHeight(x - dx, z - dz)) / 2.7;
}
