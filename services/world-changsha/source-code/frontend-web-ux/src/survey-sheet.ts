import type { Strip } from "./district-data";
import { type Vec, islandLevel, riverLevel, lerp } from "./geography";
import { Batch } from "./mesh";

// Keep the whole surveyed building set, with 50 m of ground beyond it.
// The walking scene's horizon and the full island extend well past this cut.
export const sheet = { west: -2060, east: 1510, north: -2000, south: 530 };
const { west, east, north, south } = sheet;
const cuts = [
  [0, west, 1],
  [0, east, -1],
  [2, north, 1],
  [2, south, -1],
] as const;
const within = ([x, , z]: Vec) => x >= west && x <= east && z >= north && z <= south;

// Clip triangles after the game's polygon triangulation so the island hole,
// quay and both channels still fit one another exactly along the cut edges.
export class Sheet extends Batch {
  constructor(private readonly white = false) {
    super();
  }
  private cut(points: Vec[], tint: number) {
    for (const [axis, edge, sign] of cuts) {
      const next: Vec[] = [];
      let a = points.at(-1)!;
      for (const b of points) {
        const da = (a[axis] - edge) * sign,
          db = (b[axis] - edge) * sign;
        if (da * db < 0) {
          const t = da / (da - db);
          const p: Vec = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
          p[axis] = edge;
          next.push(p);
        }
        if (db >= 0) next.push(b);
        a = b;
      }
      if (next.length < 3) return;
      points = next;
    }
    for (let i = 2; i < points.length; i++) super.tri(points[0]!, points[i - 1]!, points[i]!, tint);
    const y = points[0]![1];
    if ((y !== 0 && y !== islandLevel) || !points.every((p) => p[1] === y)) return;
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!,
        b = points[(i + 1) % points.length]!;
      if (!cuts.some(([axis, edge]) => a[axis] === edge && b[axis] === edge)) continue;
      super.quad(
        [b[0], riverLevel - 0.3, b[2]],
        [a[0], riverLevel - 0.3, a[2]],
        a,
        b,
        this.white ? 0xd9d6ce : 0xd6bd98,
        this.white ? 0xb6b6ae : 0x8f735b,
      );
    }
  }
  override tri(a: Vec, b: Vec, c: Vec, tint: number) {
    if (within(a) && within(b) && within(c)) super.tri(a, b, c, tint);
    else this.cut([a, b, c], tint);
  }
  override quad(a: Vec, b: Vec, c: Vec, d: Vec, tint: number, bottom = tint) {
    if (within(a) && within(b) && within(c) && within(d)) super.quad(a, b, c, d, tint, bottom);
    else this.cut([a, b, c, d], tint);
  }
}

export function backing(white = false) {
  const rim = new Batch();
  // A narrow brass seam separates the maple edge and the dark backing.
  const layer = (y: number, h: number, extra: number, c: number) =>
    rim.box(
      (west + east) / 2,
      y - h / 2,
      (north + south) / 2,
      east - west + extra,
      h,
      south - north + extra,
      c,
    );
  layer(riverLevel - 0.3, 16, 0, white ? 0xe4e2dc : 0xc5a47c);
  layer(riverLevel - 16.3, 2.4, 2.5, white ? 0xc9c1ad : 0xd4aa5f);
  layer(riverLevel - 18.7, 14, 6, white ? 0x8f9999 : 0x394654);

  return rim;
}

// Both overview modes need the same complete survey. The resource queue
// limits parallel requests and retains verified pieces across retries.
export async function fullSurvey() {
  const { blockData, streetData, westData } = await import("./district-data");
  const [west, streets, ...east] = await Promise.all([
    westData(),
    streetData(),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => blockData(i as Strip)),
  ] as const);
  return { rows: [...west, ...east.flat()], streets };
}
