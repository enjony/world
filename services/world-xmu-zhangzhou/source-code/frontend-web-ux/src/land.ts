import { crossingLevel } from "./crossings";
import { readRuns } from "./runs";
import {
  firstTread,
  stairHeight,
  stairWidth,
  steps,
  tread,
  pool,
  poolDeck,
  toLocal,
  wings,
  type Point,
} from "./survey";
export const width = 4096,
  height = 2048,
  resolution = 0.75,
  xMin = -1536,
  zMin = -1152;
export const enum Surface {
  Outside,
  Grass,
  Plaza,
  Asphalt,
  Water,
  Track,
  Pitch,
  Path,
  Court,
  Tennis,
  Swimming,
  Sand,
  Forest,
  Kerb,
}

export function decode(data: ArrayBuffer, bits = 4, limit: number = Surface.Kerb) {
  return readRuns(data, width * height, bits, limit);
}
export const sq = (v: number) => v * v;
export function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}
function ridge(x: number, z: number, cx: number, cz: number, rx: number, rz: number) {
  const t = 1 - sq((x - cx) / rx) - sq((z - cz) / rz);
  return t <= 0 ? 0 : t * t;
}
// Soft shoulders only in wooded uplands. Building pads and public routes
// remain level where no reliable cross-section was available.
export function hill(x: number, z: number) {
  const rise =
    114 * ridge(x, z, -665, -535, 437, 372) +
    81 * ridge(x, z, -397, -797, 341, 365) +
    61 * ridge(x, z, -436, -55, 147, 115) +
    143 * ridge(x, z, 250, -856, 480, 285) +
    105 * ridge(x, z, 775, -927, 672, 324) +
    121 * ridge(x, z, -1049, -536, 336, 295) +
    98 * ridge(x, z, 1227, -608, 328, 310) +
    83 * ridge(x, z, 1285, -299, 216, 375);
  if (rise === 0) return 0;
  return (
    rise *
    (0.92 +
      0.066 * Math.sin(x * 0.042 + z * 0.02) +
      0.04 * Math.sin(z * 0.055 - x * 0.031) +
      0.02 * Math.cos(x * 0.136 + z * 0.091))
  );
}
export function inside(
  x: number,
  z: number,
  p: { x: number; z: number; w: number; d: number },
  margin = 0,
) {
  return Math.abs(x - p.x) < p.w / 2 + margin && Math.abs(z - p.z) < p.d / 2 + margin;
}
export function plaza(x: number, z: number) {
  if (z > firstTread || z < -0.65) return 0;
  if (z < firstTread - steps * tread) return Math.abs(x) <= 33 ? stairHeight : 0;
  if (
    Math.abs(x) >
    stairWidth(firstTread - (Math.floor((firstTread - z) / tread) + 0.5) * tread) * 0.5
  )
    return 0;
  return (Math.min(steps, Math.floor((firstTread - z) / tread) + 1) * stairHeight) / steps;
}
// Use the same diagonals as PlaneGeometry on both quality tiers.
export const across = 512,
  down = 256;
const unit = (width * resolution) / across;
const stride = across + 1;
export class Land {
  readonly heights = new Float32Array((down + 1) * stride);
  constructor(public readonly data: Uint8Array) {
    if (data.length !== width * height) throw Error("Unexpected campus dimensions");
    const values = this.heights;
    // Pin travel surfaces and all four corners of every water cell to grade.
    // A small wooded road cannot be hidden by interpolating over its centre.
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const x = xMin + i * unit,
          z = zMin + j * unit;
        values[j * stride + i] = hill(x, z);
      }
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const kind = data[j * width + i]!;
        if (
          kind !== Surface.Plaza &&
          kind !== Surface.Water &&
          kind !== Surface.Swimming &&
          kind !== Surface.Asphalt &&
          kind !== Surface.Path
        )
          continue;
        const p = (j >> 3) * stride + (i >> 3);
        values[p] = values[p + 1] = values[p + stride] = values[p + stride + 1] = 0;
      }
    for (const w of wings) {
      const reach = Math.hypot(w.w, w.d) * 0.5 + 12;
      for (let j = Math.floor((w.z - zMin - reach) / unit); j <= (w.z - zMin + reach) / unit; j++) {
        for (
          let i = Math.floor((w.x - xMin - reach) / unit);
          i <= (w.x - xMin + reach) / unit;
          i++
        ) {
          const loc = toLocal(w, { x: xMin + i * unit, z: zMin + j * unit });
          if (Math.abs(loc.x) < w.w / 2 + 11 && Math.abs(loc.z) < w.d / 2 + 11)
            values[j * stride + i] = 0;
        }
      }
    }
    // Limit grades at the edge of each cut before smoothing free vertices.
    for (const sign of [1, -1]) {
      for (let i = sign === 1 ? 0 : values.length - 1; i >= 0 && i < values.length; i += sign) {
        if (values[i] === 0) continue;
        const side = i % stride,
          count = Math.floor(i / stride);
        if (side > 0 && side < across)
          values[i] = Math.min(values[i]!, values[i - sign]! + unit * 0.72);
        if (count > 0 && count < down)
          values[i] = Math.min(values[i]!, values[i - sign * stride]! + unit * 0.72);
      }
    }
    const copy = values.slice();
    for (let j = 1; j < down; j++)
      for (let i = 1; i < across; i++) {
        const k = j * stride + i;
        if (copy[k]! > 0)
          values[k] =
            0.5 * copy[k]! +
            0.125 * (copy[k - 1]! + copy[k + 1]! + copy[k - stride]! + copy[k + stride]!);
      }
    // The audience approaches the outdoor stage from higher ground. The
    // first 35 metres stay level for the arc of seats and the lakeside walk.
    const theatre = wings.find((p) => p.id === "music")!;
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const x = xMin + i * unit,
          z = zMin + j * unit;
        if (Math.abs(x - theatre.x) > 115 || Math.abs(z - theatre.z) > 115) continue;
        const p = toLocal(theatre, { x, z });
        const r = Math.hypot(p.x, p.z);
        if (p.z > -29 || r >= 110) continue;
        const ramp =
          7.2 *
          smooth((-p.z - 33) / 25) *
          smooth((110 - r) / 46) *
          smooth((62 - Math.abs(p.x)) / 32);
        values[j * stride + i] = Math.max(values[j * stride + i]!, ramp);
      }
  }
  ground(x: number, z: number) {
    const deck = crossingLevel(x, z);
    if (deck !== undefined) return deck;
    const u = (x - xMin) / unit,
      v = (z - zMin) / unit;
    const i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || i >= across || j < 0 || j >= down) return 0;
    const dx = u - i,
      dz = v - j,
      k = i + j * stride,
      a = this.heights;
    return dx + dz <= 1
      ? a[k]! * (1 - dx - dz) + a[k + 1]! * dx + a[k + stride]! * dz
      : a[k + stride + 1]! * (dx + dz - 1) + a[k + 1]! * (1 - dz) + a[k + stride]! * (1 - dx);
  }
  at(x: number, z: number): Surface {
    const ix = Math.floor((x - xMin) / resolution),
      iz = Math.floor((z - zMin) / resolution);
    return ix < 0 || ix >= width || iz < 0 || iz >= height
      ? Surface.Outside
      : this.data[iz * width + ix]!;
  }
  water(x: number, z: number) {
    const code = this.at(x, z);
    return (
      (code === Surface.Water && crossingLevel(x, z) === undefined) ||
      code === Surface.Swimming ||
      (inside(x, z, pool, 0.56) && !inside(x, z, poolDeck))
    );
  }
  contains(p: Point) {
    return this.at(p.x, p.z) !== Surface.Outside;
  }
  elevation(x: number, z: number) {
    if (inside(x, z, poolDeck)) return 0.64;
    if (Math.abs(x) > 7.22 && Math.abs(x) < 26 && z > 143.77 && z < 156.21) return 0.168;
    return plaza(x, z) || this.ground(x, z);
  }
}

// Flat courts contain thousands of coplanar grid cells. Keep their perimeter
// vertices to meet neighbouring tiles without T-junctions. A fan is equivalent
// on a flat surface. Sloped cells retain the exact walking diagonals.
export function terrainIndices(heights: Float32Array) {
  const indices: number[] = [];
  const at = (x: number, z: number) => x + z * stride;
  function tile(x: number, z: number, size: number) {
    let planar = true;
    for (let j = z; planar && j <= z + size; j++) {
      for (let i = x; i <= x + size; i++)
        if (heights[at(i, j)] !== 0) {
          planar = false;
          break;
        }
    }
    if (planar) {
      const c = at(x + size / 2, z + size / 2);
      for (let j = 0; j < size; j++) {
        const lo = at(x + j, z),
          hi = at(x + j, z + size);
        const left = at(x, z + j),
          right = at(x + size, z + j);
        indices.push(
          c,
          lo + 1,
          lo,
          c,
          hi,
          hi + 1,
          c,
          left,
          left + stride,
          c,
          right + stride,
          right,
        );
      }
    } else if (size > 4) {
      const d = size / 2;
      tile(x, z, d);
      tile(x + d, z, d);
      tile(x, z + d, d);
      tile(x + d, z + d, d);
    } else {
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const a = at(x + i, z + j),
            b = a + stride;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }
  }
  for (let j = 0; j < down; j += 16) for (let i = 0; i < across; i += 16) tile(i, j, 16);
  return indices;
}
