import samples from "./hills.json" with { type: "json" };
import { map, lakeLevel, reservoir, type Outline } from "./geography";
export { lakeLevel, reservoir };

// Local heights are relative to the campus plain. A 50 m DEM includes trees,
// buildings and the hill above the tunnels. Constrain each road by distance
// along its centreline rather than applying the raster directly to the road.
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
export const graded = new Set([
  127162425, 127162412, 127162282, 152575078, 152575077, 127162538, 152570609, 152570612, 152570614,
  152570657, 152570661, 152570693, 155228882, 425103821, 425103822, 425103823, 1240889779,
  995864501, 253932785, 152570618, 995864500, 1486350753, 1486350754, 166300027,
]);
export const grid = { x: -512, z: -1000, step: 4, cols: 336, rows: 310 };
const { x: x0, z: z0, step, cols, rows } = grid;
const stride = cols + 1;
const heights = new Float32Array(stride * (rows + 1));
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
function dem(x: number, z: number) {
  const u = (x + 1800) / 50,
    v = (z + 2400) / 50;
  const i = Math.floor(u),
    j = Math.floor(v);
  const at = (n: number) => blend(samples[n]!, samples[n + 1]!, u - i);
  return at(j * 65 + i) * (1 - v + j) + at(j * 65 + i + 65) * (v - j);
}
function hillside(x: number, z: number) {
  const foothill = smooth(-485, -260, x) * smooth(788, 490, x);
  const north = smooth(-140, -380, z) * smooth(-1000, -945, z);
  const spur = smooth(-225, -80, x) * smooth(195, 0, z);
  let h = Math.max(0, dem(x, z) - 13) * foothill * Math.max(north, spur * smooth(-1000, -945, z));
  // Level water and the western boardwalk, with rising slopes beyond the bank.
  const dx = Math.max(-132 - x, x - 108, 0);
  const dz = Math.max(-565 - z, z + 318, 0);
  const rim = Math.max(dx, dz, (-z - 430) * 0.36 + x - 44, (-z - 530) * 0.21 - x - 95);
  h = blend(lakeLevel, h, smooth(1, 69, rim));
  if (x >= -140 && x <= 115 && z >= -555 && z <= -238 && z <= 0.45 * x - 300) h = lakeLevel;
  return h;
}
function grade(
  path: Outline,
  profile: [number, number][],
  distances: Float32Array,
  main?: Float32Array,
) {
  let distance = 0;
  for (let k = 1; k < path.length; k++) {
    const [ax, az] = path[k - 1]!,
      [bx, bz] = path[k]!,
      dx = bx - ax,
      dz = bz - az,
      len = Math.hypot(dx, dz);
    if (!len) continue;
    const col = (x: number) => Math.max(0, Math.min(cols, Math.round((x - x0) / step)));
    const row = (z: number) => Math.max(0, Math.min(rows, Math.round((z - z0) / step)));
    for (let j = row(Math.min(az, bz) - 62); j <= row(Math.max(az, bz) + 62); j++) {
      for (let i = col(Math.min(ax, bx) - 62); i <= col(Math.max(ax, bx) + 62); i++) {
        const index = j * stride + i;
        const x = x0 + i * step - ax,
          z = z0 + j * step - az;
        const f = Math.max(0, Math.min(1, (x * dx + z * dz) / (len * len)));
        const d = Math.hypot(x - f * dx, z - f * dz);
        if (d >= distances[index]! || (main && main[index]! < 6)) continue;
        distances[index] = d;
        const s = distance + len * f;
        let n = 1;
        while (n < profile.length - 1 && s > profile[n]![0]) n++;
        const [s0, h0] = profile[n - 1]!,
          [s1, h1] = profile[n]!;
        const value = blend(h0, h1, Math.min(1, (s - s0) / (s1 - s0)));
        heights[index] = blend(value, hillside(x + ax, z + az), smooth(9, 60, d));
      }
    }
    distance += len;
  }
}
function generate() {
  const distances = new Float32Array(heights.length).fill(60);
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++)
      heights[j * stride + i] = hillside(x0 + i * step, z0 + j * step);
  grade(
    west,
    [
      [0, 0],
      [132, 4],
      [234, 10],
      [347, 18],
      [473, 28],
      [544, 34],
      [634, 39.6],
      [680, 40],
      [860, 40],
      [889, 37],
    ],
    distances,
  );
  grade(
    east.slice(0, east.findIndex((p) => p[0] === 127.4) + 1),
    [
      [0, 0],
      [80, 4],
      [162, 10],
      [300, 19],
      [393, 25],
      [509, 31.5],
      [606, 37],
    ],
    distances,
  );
  const main = distances.slice();
  grade(
    road(155228882),
    [
      [0, 0],
      [19, 0],
      [121, 15.7],
    ],
    distances,
    main,
  );
  grade(
    road(1240889779).slice().reverse(),
    [
      [0, 4],
      [180, 19],
      [370, 39],
      [550, 53],
      [714, 63],
    ],
    distances,
    main,
  );
  grade(
    road(425103822),
    [
      [0, 6.1],
      [162, 0],
    ],
    distances,
    main,
  );
  grade(
    road(151338238),
    [
      [0, 0],
      [220, 0],
    ],
    distances,
    main,
  );
  // The shoreline samples pin a single water plane. The lower entrance
  // circle leads to eight shallow steps, clear of the two-way carriageway.
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        index = j * stride + i;
      let y = heights[index]!;
      const gradedY = y;
      if (x >= -148 && x <= 120 && z >= -682 && z <= -240) {
        const bank =
          z < -550
            ? Math.abs(x + 47 - (z + 550) * 0.51) - 14
            : Math.max(-138 - x, x - 111, z + Math.min(370, 303 - 0.47 * x));
        y = blend(lakeLevel, y, smooth(2, 26, bank));
        if (x >= -99 && z >= -335 && distances[index]! <= 9)
          y = blend(y, 39.6 + 0.4 * smooth(-98, -60, x), smooth(-339, -328, z));
        if (x >= -120 && x <= -84 && z >= -360 && z <= -320)
          y = blend(y, 39.6 + 1.4 * smooth(-338, -344, z), smooth(20, 10, Math.abs(x + 101)));
      }
      if (x >= -148 && z >= -338 && z <= -233 && main[index]! < 13)
        y = blend(gradedY, y, smooth(6, 13, main[index]!));
      if (x > -120 && x < -82 && z >= -336 && z <= -312) {
        const radius = Math.hypot(x + 101, z + 329);
        y = blend(39.6, y, smooth(10.8, 17, radius));
      }
      const lateral = Math.abs(z - tunnelZ(x));
      if (lateral < 38) {
        const cover = x >= -196 && x <= 804 ? Math.max(6.6, y) : 0;
        y = blend(cover, y, smooth(8, 38, lateral));
      }
      heights[index] =
        y *
        smooth(240, 214, z) *
        smooth(832, 809, x) *
        smooth(-512, -465, x) *
        smooth(-1000, -972, z);
    }
  // Smooth the banks between neighbouring roads without moving the carriageways.
  const copy = heights.slice();
  for (let pass = 0; pass < 7; pass++) {
    copy.set(heights);
    for (let j = 1; j < rows; j++)
      for (let i = 1; i < cols; i++) {
        const index = j * stride + i;
        const x = x0 + i * step,
          z = z0 + j * step;
        if (
          main[index]! < 7 ||
          Math.abs(z - tunnelZ(x)) < 11 ||
          (x > -148 && x < 120 && z < -240 && z > -685)
        )
          continue;
        heights[index] =
          copy[index]! * 0.25 +
          0.1875 *
            (copy[index - 1]! + copy[index + 1]! + copy[index - stride]! + copy[index + stride]!);
      }
  }
}
generate();

// PlaneGeometry splits the cell along the NE–SW diagonal. Match its exact
// triangles for actors, shadows and the road surface, even on tight bends.
export function terrainHeight(x: number, z: number) {
  // At the cut faces the walking surface is the floor, not the slope of the roof.
  if (((x >= -200 && x < -198.4) || (x > 805.4 && x <= 808)) && Math.abs(z - tunnelZ(x)) < 4.1)
    return 0;
  const a = (x - x0) / step,
    b = (z - z0) / step;
  if (a < 0 || b < 0 || a >= cols || b >= rows) return 0;
  const i = Math.floor(a),
    j = Math.floor(b),
    k = j * stride + i,
    u = a - i,
    v = b - j;
  const ne = heights[k + 1]!,
    sw = heights[k + stride]!;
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
