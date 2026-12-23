import type { Campus } from "./campus";
import { approach, entranceArea } from "./campus-approaches";
import { partition, rail, slab, stairFlight } from "./stairwell";

// Follow the five exposed rakes on the studio façade. Each return occupies
// its own lane. The widths and 12 risers per 2.08 m half-storey are fitted.
export function lianxingStairs(c: Campus) {
  const { ox, oz, axis } = c;
  const left = -10.55,
    right = -4.95,
    start = 0.165;
  const inner = 3.8,
    outer = 5.78;
  entranceArea(c, "联兴楼", "Lianxing Hall", -2, 5, 28, 12);
  approach(c, -11.675, 6.78, 7.73, 2.25, c.base! + start, 2, "#bdafa1");
  // Back the short end below the first return. The pavement reaches the
  // opposite end directly, so leave that opening clear of foundations.
  partition(c, [right, -2.7, 2.74, 6.78], -0.26, start + 2.08 - 0.24, "#bdb3a2");
  for (let i = 0; i <= 5; i++) {
    const level = (1 + Math.floor(i / 2)) as 1 | 2 | 3;
    const h = start + i * 2.08;
    const leftEnd = i % 2 === 0;
    const edge = leftEnd ? -12.8 : -2.7;
    const mid = leftEnd ? -11.675 : -3.825;
    slab(c, level, h, [mid - 1.125, mid + 1.125, 2.74, 6.78], "#d9ccba", i ? 0.24 : 0.64, true);
    rail(c, h, edge + (leftEnd ? 0.06 : -0.06), 4.76, 3.97);
    if (i) rail(c, h, mid, 6.71, 2.25, true);
    if (i === 5) {
      rail(c, h, right + 0.04, outer, 2);
      break;
    }
    // In the rotated frame, positive v points left along the wall.
    c.place(ox, oz, axis - Math.PI / 2);
    stairFlight(
      c,
      level,
      leftEnd ? inner : outer,
      leftEnd ? -left : -right,
      leftEnd ? -right : -left,
      1.9,
      h,
      h + 2.08,
      12,
      i === 0,
    );
    c.place(ox, oz, axis);
  }
}
