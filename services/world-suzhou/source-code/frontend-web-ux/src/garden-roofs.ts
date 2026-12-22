import { type Point, type Vec, lerp, local, sample } from "./geography";
import { frame, tone } from "./mesh";
import type { Building } from "./park-plan";
import { Wood, Tile } from "./finishes";
import type { Work } from "./workshop";

// The same radial sweep produces a point over a polygonal pavilion and
// a horizontal ridge above an elongated hall. The ridges ride the surface
// and then curl clear at the corner tips.
export function flyingRoof(b: Work, plan: Building, fine: boolean) {
  const { h, ting, height: H, radius, walls, major } = plan;
  const { at, box } = frame(b, h.x, h.z, h.angle);
  const span = h.width * 0.5 + 0.938,
    depth = h.depth * 0.5 + 0.98;
  const peak = ting ? 1.68 + radius * 0.38 : Math.min(3.84, 1.66 + 0.267 * depth);
  const ends = ting ? 0 : Math.max(0.16, span - depth * 0.82);
  const flare = ting ? 0.87 : major ? 0.775 : 0.545;
  const eave: Point[] = ting
    ? Array.from({ length: walls }, (_, i) => [
        (radius + 1.046) * Math.cos((2 * Math.PI * i) / walls),
        (radius + 1.046) * Math.sin((2 * Math.PI * i) / walls),
      ])
    : [
        [-span, -depth],
        [span, -depth],
        [span, depth],
        [-span, depth],
      ];
  const rise = (k: number) => H + peak * (0.14 * k + 0.86 * k ** 1.72);
  const tile = tone(0x3c4243, 0.68 + sample(h.id + 3) * 0.43);
  const steps = fine ? 7 : 4;
  const timber = 0x4c2a21;
  const seats: number[] = [];
  for (let side = 0; side < eave.length; side++) {
    const a = eave[side]!,
      d = eave[(side + 1) % eave.length]!;
    const width = Math.hypot(a[0] - d[0], a[1] - d[1]);
    const bays = fine ? Math.max(8, Math.round(width / 0.213)) : 6;
    function pos(s: number, k: number, lift = 0): Vec {
      const u = lerp(a[0], d[0], s),
        v = lerp(a[1], d[1], s);
      const tip = lerp(Math.sign(a[0]), Math.sign(d[0]), s) * ends;
      const y = rise(k) + flare * (2 * s - 1) ** 4 * (1 - k) ** 2.23;
      return at(lerp(u, tip, k), y + lift, lerp(v, 0, k));
    }
    // Seat the posts on the actual faceted soffit. Pavilion posts lie
    // along the hips. Hall posts stand below the two long roof slopes.
    if (ting || side % 2 === 0) {
      const count = ting ? 1 : plan.pillars.length / 2;
      for (let i = 0; i < count; i++) {
        const index = ting ? side : (side / 2) * count + i;
        const [x, z] = local(...plan.pillars[index]!, h, h.angle);
        const k = ting ? 1 - radius / (radius + 1.046) : 1 - Math.abs(z) / depth;
        const row = Math.floor(k * steps);
        const m = row / steps,
          n = (row + 1) / steps,
          f = k * steps - row;
        if (ting) {
          seats[index] = lerp(pos(0, m)[1], pos(0, n)[1], f) - 0.166;
          continue;
        }
        // A horizontal slice of the underside crosses the diagonal from
        // (right, m) to (left, n). The two triangles narrow at different rates.
        const half = lerp(span, ends, k);
        const bay = ((1 + (side === 0 ? x : -x) / half) * bays) / 2;
        const left = Math.floor(bay) / bays,
          right = left + 1 / bays;
        const across = (bay - Math.floor(bay)) * half;
        const lower = Math.min(1 - f, across / lerp(span, ends, m));
        const upper = Math.max(0, f - (half - across) / lerp(span, ends, n));
        seats[index] =
          (1 - f - lower) * pos(left, m)[1] +
          lower * pos(right, m)[1] +
          (f - upper) * pos(left, n)[1] +
          upper * pos(right, n)[1] -
          0.166;
      }
    }
    for (let i = 0; i < bays; i++) {
      const s = i / bays,
        t = (i + 1) / bays;
      const glaze = tone(tile, 0.838 + 0.436 * sample(h.id + i));
      b.surface = Tile;
      for (let j = 0; j < steps; j++) {
        const m = j / steps,
          n = (j + 1) / steps;
        const single = j + 1 === steps && (ting || Math.sign(a[0]) === Math.sign(d[0]));
        if (single) {
          b.tri(pos(s, m), pos(s, n), pos(t, m), glaze);
          b.tri(pos(t, m, -0.166), pos(s, n, -0.166), pos(s, m, -0.166), timber);
        } else {
          b.quad(pos(s, m), pos(s, n), pos(t, n), pos(t, m), glaze);
          b.quad(
            pos(t, m, -0.166),
            pos(t, n, -0.166),
            pos(s, n, -0.166),
            pos(s, m, -0.166),
            timber,
          );
        }
        if (fine && i && (!ting || j <= steps - 2)) {
          const radius = 0.043 * (1 - m * 0.37);
          b.quad(
            pos(s - 0.33 / bays, m, 0.012),
            pos(s - 0.33 / bays, n, 0.012),
            pos(s, n, radius + 0.027),
            pos(s, m, radius + 0.027),
            tone(glaze, 1.35),
          );
          b.quad(
            pos(s, m, radius + 0.027),
            pos(s, n, radius + 0.027),
            pos(s + 0.33 / bays, n, 0.011),
            pos(s + 0.33 / bays, m, 0.011),
            tone(glaze, 0.72),
          );
        }
      }
      b.quad(pos(s, 0), pos(t, 0), pos(t, 0, -0.166), pos(s, 0, -0.166), tile);
      if (fine) {
        const [x, y, z] = pos(s, 0, -0.08);
        b.pole(x, y - 0.067, z, 0.048, 0.098, 0x5c5a4f, 7, 0.073);
        if (i % 2 === 0 && (!ting || i > 0)) {
          b.surface = Wood;
          b.beam(pos(s, 0, -0.147), pos(s, 0.496, -0.218), 0.072, 0.111, 0x603722);
        }
      }
    }
    b.surface = Tile;
    for (let j = 0; j < steps; j++) {
      const m = j / steps,
        n = (j + 1) / steps;
      b.beam(pos(0, m, 0.066), pos(0, n, 0.066), 0.193, 0.168, 0x373b3e);
      if (fine && ting) {
        b.surface = Wood;
        b.beam(pos(0, m, -0.209), pos(0, n, -0.209), 0.165, 0.154, timber);
        b.surface = Tile;
      }
    }
    const corner = pos(0, 0, 0.09);
    const angle = h.angle + Math.atan2(a[1], a[0]);
    b.part("chi", corner, angle, 0x353a3b, ting ? 0.839 : 0.7);
  }
  b.surface = Tile;
  if (ting) {
    const y = rise(1);
    b.pole(h.x, y - 0.165, h.z, 0.299, 0.248, 0x3a3d3b, 12, 0.154);
    b.pole(h.x, y + 0.083, h.z, 0.142, 0.115, 0x393937, 12, 0.239);
    b.pole(h.x, y + 0.198, h.z, 0.239, 0.263, 0x585544, 12, 0.052);
    b.pole(h.x, y + 0.461, h.z, 0.073, 0.086, 0x7b6946, 12, 0.009);
  } else {
    box(0, rise(1) + 0.067, 0, ends * 2 + 0.253, 0.251, 0.314, tile);
    box(0, rise(1) + 0.198, 0, ends * 2 + 0.314, 0.064, 0.365, 0x565954);
    for (const k of [-1, 1])
      b.part(
        "chi",
        at(k * (ends - 0.061), rise(1) + 0.178, 0),
        h.angle + (k < 0 ? Math.PI : 0),
        0x343b3e,
        1.219,
      );
  }
  return seats;
}
