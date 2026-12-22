import { Flags, Rock } from "./finishes";
import { lerp, type Vec } from "./geography";
import {
  bend,
  east,
  end,
  entry,
  ground,
  half,
  head,
  hip,
  outer,
  riser,
  run,
  side,
  steps,
  terrace,
  west,
  wingEnd,
  wingHalf,
} from "./site";
import type { Work } from "./workshop";

const limestone = 0xe3d8c6,
  stone = 0xd0c5b5,
  dark = 0x615c56;
const overhang = 0.0365,
  deckEast = east + overhang,
  deckSide = side + 0.044;
export function rail(b: Work, a: Vec, c: Vec, upper = false, open = false) {
  const length = Math.hypot(a[0] - c[0], a[2] - c[2]),
    angle = Math.atan2(c[2] - a[2], c[0] - a[0]);
  const n = Math.max(1, Math.round(length / (upper ? 2.48 : 2.09)));
  const p = (t: number, h: number): Vec => [
    lerp(a[0], c[0], t),
    lerp(a[1], c[1], t) + h,
    lerp(a[2], c[2], t),
  ];
  b.surface = 0;
  for (const [h, w, d] of [
    [0.07, 0.271, 0.151],
    [0.855, 0.136, 0.116],
    [0.58, 0.137, 0.084],
  ] as const)
    b.beam(p(0, h), p(1, h), w, d, limestone);
  if (!open) b.beam(p(0, 0.338), p(1, 0.338), 0.112, 0.398, stone);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (upper) {
      const [x, y, z] = p(t, 0);
      b.box(x, y + 0.491, z, 0.17, 0.99, 0.17, limestone, angle);
    } else {
      b.part("shaft", p(t, 0), angle, limestone);
      b.part("bud", p(t, 0), angle, limestone);
    }
    if (i === n) break;
    const mid = (i + 0.5) / n;
    for (const d of [-1, 1])
      b.beam(
        p(mid + (0.274 * d) / n, 0.565),
        p(mid + (0.274 * d) / n, 0.83),
        0.119,
        0.119,
        limestone,
      );
    if (!upper) {
      b.part("coin", p(mid, 0.345), angle, 0xe3dece, 1.04);
      if (!open)
        for (const s of [-1, 1]) {
          const m = mid + (0.27 * s) / n;
          b.beam(p(m - 0.084 / n, 0.352), p(m, 0.441), 0.182, 0.059, limestone);
          b.beam(p(m + 0.084 / n, 0.352), p(m, 0.441), 0.182, 0.059, limestone);
        }
    }
  }
}

function stoneSteps(
  b: Work,
  x: number,
  width: number,
  z: number,
  dir: number,
  bottom: number,
  n: number,
  landing?: "east" | "side",
) {
  for (let i = 0; i < n; i++) {
    const y = bottom + (i + 1) * riser,
      at = z + dir * (i + 0.5) * run;
    b.surface = Rock;
    b.box(x, (y - 0.092) / 2, at, width, y - 0.092, run + 0.001, dark);
    b.surface = Flags;
    // End the top tread at the deck lip, without a coplanar strip of stone.
    const last = i === n - 1,
      left = last && landing === "east" ? deckEast : x - width / 2 - 0.02,
      right = x + width / 2 + 0.02,
      center = at - dir * 0.012,
      reach = (run + 0.023) / 2,
      front = center - dir * reach,
      back = last && landing === "side" ? -dir * deckSide : center + dir * reach;
    b.box(
      (left + right) / 2,
      y - 0.048,
      (front + back) / 2,
      right - left,
      0.096,
      Math.abs(back - front),
      limestone,
    );
  }
}
export function podium(b: Work) {
  b.surface = Rock;
  const u = (east + west) / 2,
    w = east - west,
    cap = 0.186,
    landingCap = 0.184;
  b.box(u, (terrace - 0.39) / 2, 0, w, terrace - 0.39, side * 2, dark);
  // The masonry stops under each cap. Only the limestone faces the street.
  b.box((hip + east) / 2, (terrace - cap) / 2, 0, hip - east, terrace - cap, entry * 2, dark);
  b.surface = Flags;
  b.box(u, terrace - 0.202, 0, w + 2 * overhang, 0.404, deckSide * 2, stone);
  b.box((hip + deckEast) / 2, terrace - cap / 2, 0, hip - deckEast, cap, entry * 2, limestone);
  // Stone tablet relief on the central spandrel.
  b.surface = 0;
  b.box(hip + 0.031, 1.53, 0, 0.081, 2.141, 5.67, stone);
  for (const s of [-1, 1]) {
    b.box(hip + 0.09, 1.53, s * 2.799, 0.145, 2.21, 0.113, limestone);
    b.box(hip + 0.09, 1.53 + s * 1.067, 0, 0.149, 0.125, 5.67, limestone);
  }
  for (let i = -3; i <= 3; i++)
    for (let k = 0; k < 16; k++) {
      const point = (j: number): Vec => {
        const z = (j * 5.45) / 16 - 2.725;
        return [
          hip + 0.106,
          1.53 + i * 0.206 + 0.116 * Math.sin(3.82 * z + i * 0.7) + 0.063 * Math.sin(z * 5.46),
          z,
        ];
      };
      b.beam(point(k), point(k + 1), 0.083, 0.066, i % 2 ? 0xdbcdb8 : limestone);
    }
  rail(b, [hip, terrace, -entry], [hip, terrace, entry]);
  rail(b, [west + 0.11, terrace, -side + 0.12], [west + 0.11, terrace, side - 0.12]);
  for (const sign of [-1, 1]) {
    stoneSteps(b, (hip + outer) / 2, outer - hip, sign * entry, sign, ground, steps);
    stoneSteps(b, (hip + east) / 2, hip - east, sign * bend, -sign, half, steps, "east");
    b.surface = Rock;
    b.box(
      (outer + east) / 2,
      (half - landingCap) / 2,
      (sign * (bend + end)) / 2,
      outer - east,
      half - landingCap,
      end - bend,
      dark,
    );
    b.surface = Flags;
    b.box(
      (outer + east) / 2,
      half - landingCap / 2,
      (sign * (bend + end)) / 2,
      outer - east + 0.058,
      landingCap,
      end - bend,
      limestone,
    );
    const s = (x: number, y: number, z: number): Vec => [x, y, sign * z];
    rail(b, s(outer - 0.085, 0.07, entry), s(outer - 0.085, half + 0.054, bend));
    rail(b, s(outer - 0.085, half, bend), s(outer - 0.085, half, end - 0.103));
    rail(b, s(outer - 0.085, half, end - 0.103), s(east, half, end - 0.103));
    rail(b, s(hip - 0.064, terrace, entry), s(hip - 0.064, half + 0.045, bend));
    rail(b, s(hip + 0.064, 0.07, entry), s(hip + 0.064, half + 0.045, bend));
    rail(b, s(east - 0.092, terrace, entry), s(east - 0.092, terrace, side - 0.12));
    const x = head(sign);
    rail(b, s(west + 0.11, terrace, side - 0.12), s(x - wingHalf + 0.06, terrace, side - 0.12));
    rail(b, s(east - 0.092, terrace, side - 0.12), s(x + wingHalf - 0.06, terrace, side - 0.12));
    stoneSteps(b, x, wingHalf * 2, sign * wingEnd, -sign, ground, steps * 2, "side");
    for (const k of [-1, 1])
      rail(
        b,
        s(x + k * (wingHalf - 0.09), terrace, side),
        s(x + k * (wingHalf - 0.09), ground + 0.07, wingEnd),
      );
  }
}
