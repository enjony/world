import { Glass } from "../finishes";
import { lerp, sample, type Point, type Vec } from "../geography";
import { tone, type Batch } from "../mesh";

export const silver = 0xb3c6cc,
  graphite = 0x384955;
export const up = ([x, z]: Point, y: number): Vec => [x, y, z];
export const between = (a: Point, b: Point, t: number): Point => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
];

// A horizontal stack of curtain-wall courses with a real horizontal roof.
// A glazed storey has narrow vertical returns, interrupted at the slab bands.
export function podium(
  b: Batch,
  ring: Point[],
  detail: boolean,
  courses: [height: number, tint: number, glazed?: boolean][],
) {
  const top = courses.at(-1)![0];
  let low = 0;
  for (const [high, color, glazed] of detail ? courses : [courses.at(-1)!]) {
    b.surface = glazed ? Glass : 0;
    for (const [i, l] of ring.entries()) {
      const r = ring[(i + 1) % ring.length]!;
      const count = glazed
        ? Math.max(1, Math.round(Math.hypot(l[0] - r[0], l[1] - r[1]) / 3.48))
        : 1;
      for (let j = 0; j < count; j++) {
        const left = between(l, r, j / count),
          right = between(l, r, (j + 1) / count);
        const tint = glazed
          ? tone(color, 0.8 + 0.35 * sample(i * 301 + j + Math.round(high)))
          : color;
        b.quad(
          up(left, low),
          up(right, low),
          up(right, high),
          up(left, high),
          tint,
          tone(tint, glazed ? 0.58 : 0.86),
        );
        if (glazed) {
          b.surface = 0;
          b.box(left[0], (low + high) * 0.5, left[1], 0.14, high - low, 0.14, graphite);
          b.surface = Glass;
        }
      }
    }
    low = high;
  }
  b.surface = 0;
  b.patch(ring, [], top, 0x9ca9a7);
}

// Interpolated endpoints keep panels, trim and soffits on the same profile
// even where the curtain wall curves or recedes near the crown.
export function panel(
  b: Batch,
  a: Vec,
  d: Vec,
  c: Vec,
  f: Vec,
  color: number,
  bays: number,
  seed: number,
  trim: boolean,
  finish = Glass,
) {
  const at = (p: Vec, q: Vec, t: number): Vec => [
    lerp(p[0], q[0], t),
    lerp(p[1], q[1], t),
    lerp(p[2], q[2], t),
  ];
  b.surface = trim ? 0 : finish;
  for (let i = 0; i < bays; i++) {
    const l = i / bays,
      r = (i + 1) / bays;
    const tint = tone(color, 0.84 + 0.32 * sample(seed + i));
    b.quad(at(a, d, l), at(a, d, r), at(f, c, r), at(f, c, l), tint, tone(tint, 0.81));
  }
}
