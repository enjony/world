import * as T from "three";
import { baichengCoast } from "./baicheng-coast";
import { map, type Pair } from "./geography";

export const seaLevel = -0.15;
export const tideTime = { value: 0 };

// The last four vertices close the land polygon inland. Along the south
// coast x increases from west to east, as it does in the terrain exporter.
const coast = map.land.slice(0, -4);
// The wet edge ends where the shoreline joins the headland, even when
// the back of the sand polygon extends farther east.
const beach = map.sand.find((ring) => ring.includes(baichengCoast[1]!))!;
export const beachLimits = new T.Vector2(baichengCoast[0]![0], baichengCoast.at(-1)![0]);

// Convert a north–south offset to distance across the sand.
function normalScale(a: Pair, b: Pair) {
  const dx = b[0] - a[0];
  return dx / Math.hypot(dx, b[1] - a[1]);
}
const scales = coast.map((p, i) => {
  const a = coast[i - 1],
    b = coast[i + 1];
  if (!a) return normalScale(p, b!);
  if (!b) return normalScale(a, p);
  const before = normalScale(a, p),
    after = normalScale(p, b);
  // The wash mesh offsets z by distance / scale. Average those offsets,
  // especially at the steep eastern turn, to cover both adjoining grid cells.
  if (p[0] >= beachLimits.x && p[0] <= beachLimits.y) return 2 / (1 / before + 1 / after);
  return (before + after) / 2;
});

// Retain the original ocean plane. A column at every surveyed bend lets
// the GPU interpolate the exact shore z between samples. No extra passes
// or per-pixel search through the shoreline are needed.
export function oceanSurface() {
  const half = 4600;
  const columns: Pair[] = [[-half, coast[0]![1]], ...coast, [half, coast.at(-1)![1]]];
  const ocean = new T.PlaneGeometry(2 * half, 2 * half, columns.length - 1, 1).rotateX(
    -Math.PI / 2,
  );
  const position = ocean.getAttribute("position"),
    uv = ocean.getAttribute("uv");
  for (let i = 0; i < columns.length; i++) {
    const [x, z] = columns[i]!;
    for (const k of [i, i + columns.length]) {
      position.setX(k, x);
      uv.setXY(k, z, scales[i - 1] ?? 1);
    }
  }
  return ocean;
}

// A vertical slice of the sand polygon also gives a limit at the narrowing
// ends. The wash must not extend uphill onto the adjoining promenade.
function sandDepth(x: number, z: number) {
  let depth = Infinity;
  let a = beach.at(-1)!;
  for (const b of beach) {
    if (a[0] > x !== b[0] > x) {
      const edge = a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
      if (edge < z - 0.01) depth = Math.min(depth, z - edge);
    }
    a = b;
  }
  return Number.isFinite(depth) ? depth : 0;
}

// A guide camera just inland from the water must move with the survey.
export function beachZ(x: number, inset = 0) {
  const i = coast.findIndex(([u]) => u >= x);
  const [a, b] = coast[i - 1]!,
    [u, v] = coast[i]!;
  const z = b + ((x - a) * (v - b)) / (u - a);
  return z - Math.min(inset, sandDepth(x, z) * 0.5);
}

export function* tideStations(high: boolean) {
  const first = coast.indexOf(baichengCoast[0]!);
  for (let j = 1; j < baichengCoast.length; j++) {
    const [x0, z0] = baichengCoast[j - 1]!,
      [x1, z1] = baichengCoast[j]!;
    const lo = scales[first + j - 1]!,
      hi = scales[first + j]!;
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (high ? 1.1 : 2));
    for (let i = j === 1 ? 0 : 1; i <= steps; i++) {
      const t = i / steps,
        x = x0 + (x1 - x0) * t,
        z = z0 + (z1 - z0) * t,
        scale = lo + (hi - lo) * t;
      yield { x, z, scale, depth: sandDepth(x, z) * scale };
    }
  }
}
