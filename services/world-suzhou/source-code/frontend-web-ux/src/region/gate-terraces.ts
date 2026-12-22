import { Display, Glass } from "../finishes";
import { lerp } from "../geography";
import type { Batch } from "../mesh";
import { canopy, decks, deckEnd, upperEast } from "./gate-plan";
import type { Position } from "./sculta-parts";

// The Sculta balcony edges also drive their glass balustrades and the
// soffit lights. The east parapets extend towards the road. Those in the
// west forecourt run perpendicular to the facade, behind the curved screens.
export function terraces(b: Batch, at: Position) {
  for (const { side, west, edge, y } of decks) {
    for (let i = 0; i < edge.length - 1; i++) {
      const a = edge[i]!,
        d = edge[i + 1]!;
      const p = (t: number, h: number, off = 0) =>
        at(
          lerp(a[0], d[0], t) + (west ? side * off : 0),
          y + h,
          lerp(a[1], d[1], t) + (west ? 0 : off),
        );
      const panel = (lo: number, hi: number, off: number, color: number) =>
        b.quad(p(0, lo, off), p(1, lo, off), p(1, hi, off), p(0, hi, off), color);
      b.surface = Glass;
      panel(0.74, 1.89, 0.08, west ? 0x72837f : 0x455957);
      b.surface = 0;
      panel(0, 0.147, -0.055, 0x424748);
      panel(0.66, 0.76, -0.041, 0x707979);
      panel(1.85, 1.94, 0.04, 0xccccbe);
      b.quad(
        p(0, 0.72, 0.04),
        p(0.024, 0.72, 0.04),
        p(0.024, 1.87, 0.04),
        p(0, 1.87, 0.04),
        0x8e9795,
      );
      // Seen looking up under the folded returns and the eastern decks.
      const depth = west ? Math.max(1, 23.45 - Math.max(Math.abs(a[0]), Math.abs(d[0]))) : 7;
      b.quad(p(0, -0.05), p(1, -0.05), p(1, -0.05, depth), p(0, -0.05, depth), 0x303036);
      if (i % 4 === 1 || i % 4 === 2) {
        b.surface = Display;
        for (const t of [0.21, 0.5, 0.79]) {
          b.quad(
            p(t, -0.078, depth * 0.31),
            p(t + 0.073, -0.078, depth * 0.31),
            p(t + 0.073, -0.078, depth * 0.66),
            p(t, -0.078, depth * 0.66),
            0xffdda2,
          );
        }
        b.surface = 0;
      }
    }
  }
  // A band of shadow under the east eave separates its folded support
  // trusses from the balcony openings on either side of the glass hall.
  for (const s of [-1, 1]) {
    const point = (i: number, layer: number, back: number) => {
      const u = s * (26 + ((deckEnd - 26) * i) / 12);
      const [, y, v] = canopy(u, 0);
      return at(u, y - 1.58 - layer, v + back);
    };
    for (let j = 0; j < 12; j++) {
      const a = point(j, 0, 0),
        d = point(j + 1, 0, 0);
      b.quad(a, d, point(j + 1, -0.32, 6.6), point(j, -0.32, 6.6), 0x445256);
      const left = point(j, 2.45, 0.4),
        right = point(j + 1, 2.45, 0.4);
      b.beam(left, right, 0.24, 0.23, 0x6c7573);
      b.beam(j % 2 ? left : a, j % 2 ? d : right, 0.24, 0.35, 0x808784);
    }
    // At the meeting line of the glass hall and the terrace the curtain
    // ends in a narrow reveal, so no sky shows between their different depths.
    const u = 26 * s;
    const turn = (v: number, y: number) => at(u, y, v);
    b.quad(
      turn(upperEast(u) - 3.5, 17.9),
      turn(upperEast(u) + 7, 17.9),
      turn(upperEast(u) + 7, 41.0),
      turn(upperEast(u) - 3.5, 41.0),
      0x456264,
    );
    const end = deckEnd * s;
    b.quad(
      at(end, 18, canopy(end, 0)[2]),
      at(end, 18, 100),
      at(end, 43.5, 100),
      at(end, 43.5, canopy(end, 0)[2]),
      0x475e60,
    );
  }
}
