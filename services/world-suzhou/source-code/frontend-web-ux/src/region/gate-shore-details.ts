import { Display, Glass, Grass } from "../finishes";
import { lerp, sample, type Point } from "../geography";
import { tone, type Batch } from "../mesh";
import { quayBays } from "./gate-retail";
import { course } from "./gate-centre";
import { quay } from "./gate-plan";
import { arcade, promenade, skylight } from "./gate-shore";
import type { Position } from "./sculta-parts";

// All small fittings live in the near-only module. The low-rise silhouette,
// terrace gaps and rooftop lantern are present in the Sculta solids at both LODs.
export function shoreline(b: Batch, at: Position) {
  const start = b.surface;
  for (const { key, ring, lo, top } of promenade) {
    const hall = key === "Hall",
      lawn = key === "Lawn";
    const levels = lawn ? 3 : top - lo > 7 && !hall ? 2 : 1;
    const glazing = key === "Arc" || hall ? 0x45565a : 0x486878;
    const trim = key === "Arc" || hall || lawn ? 0xe4d6bc : 0xb6a289;
    const sod = lawn || key === "Lake" || key === "Link" || hall;
    b.surface = sod ? Grass : 0;
    b.patch(
      ring.map(([u, v]): Point => {
        const p = at(u, top, v);
        return [p[0], p[2]];
      }),
      [],
      top + 0.046,
      sod ? (lawn ? 0x57793f : 0x475f42) : 0x948e7f,
    );
    const sign = Math.sign(
      ring.reduce((a, [x, z], i) => {
        const q = ring[(i + 1) % ring.length]!;
        return a + x * q[1] - z * q[0];
      }, 0),
    );
    for (let j = 1; j <= levels; j++) {
      const y = lerp(lo, top, (j - 1) / levels);
      const h = lerp(lo, top, j / levels);
      course(b, at, ring, h - 0.57, h + 0.077, 0.22, trim);
      if (!hall)
        course(b, at, ring, h - 0.36, h - 0.235, 0.245, lawn ? 0xffe5a1 : 0xf8d6ae, Display);
      // The lakeside facades have broad glazing and narrow mullions.
      // Across the canal only tall inset windows punctuate the stone wall.
      for (let i = 0; i < ring.length; i++) {
        const [u, v] = ring[i]!,
          [x, z] = ring[(i + 1) % ring.length]!;
        const d = Math.hypot(x - u, z - v);
        const n = Math.round(d / (hall ? 5.8 : 3.7));
        if (!n) continue;
        if (!hall && !lo && j === 1 && d > 4.5) {
          if (sign < 0) quayBays(b, at, [u, v], [x, z]);
          else quayBays(b, at, [x, z], [u, v]);
          continue;
        }
        const point = (t: number, level: number, out = 0.055) =>
          at(
            lerp(u, x, t) + (sign * (z - v) * out) / d,
            level,
            lerp(v, z, t) - (sign * (x - u) * out) / d,
          );
        const w = hall ? 0.34 : key === "Arc" ? 0.122 : 0.038;
        for (let k = 0; k < n; k++) {
          const a = (k + w) / n,
            q = (k + 1 - w) / n,
            l = y + (hall ? 0.87 : 0.42),
            r = h - (hall ? 2.5 : 0.73);
          b.surface = Glass;
          const color = tone(glazing, 0.84 + sample(i * 319 + k * 753 + j * 877) * 0.29);
          b.quad(point(a, l), point(q, l), point(q, r), point(a, r), color, tone(color, 0.72));
          b.surface = 0;
          if (hall) continue;
          b.quad(
            point(a, r - 0.77, 0.087),
            point(q, r - 0.77, 0.087),
            point(q, r - 0.66, 0.087),
            point(a, r - 0.66, 0.087),
            0x303b3b,
          );
          const mid = (a + q) / 2,
            wBar = 0.055 / d;
          b.quad(
            point(mid - wBar, l, 0.11),
            point(mid + wBar, l, 0.11),
            point(mid + wBar, r, 0.11),
            point(mid - wBar, r, 0.11),
            0xaab2a5,
          );
          if (y > 0 && (lawn || key === "Lake")) {
            // Slim rail over the setback. Keep the glass readable above it.
            const o = 0.46;
            b.quad(
              point(a, l + 0.49, o),
              point(q, l + 0.49, o),
              point(q, l + 0.578, o),
              point(a, l + 0.578, o),
              0xc9b690,
            );
            b.quad(
              point(a, l - 0.48, 0.12),
              point(q, l - 0.48, 0.12),
              point(q, l - 0.48, o),
              point(a, l - 0.48, o),
              0x939186,
            );
          }
        }
      }
    }
  }
  // Slender ribs along the curved glass roofs over the rear shops.
  for (const row of arcade)
    for (let j = 1; j < row.length; j++)
      b.beam(at(...row[j - 1]!), at(...row[j]!), 0.34, 0.31, 0xbcd0c3);
  const ring = skylight(9.36),
    inner = skylight(3.34),
    top = skylight(0.87);
  for (let i = 0; i < ring.length; i++) {
    const r = (points: Point[], n: number, y: number) => {
      const [u, v] = points[n % points.length]!;
      return at(u, y, v);
    };
    b.beam(r(ring, i, 15.79), r(ring, i + 1, 15.79), 0.23, 0.26, 0xe4e1c9);
    b.surface = Display;
    if (i % 2 === 0) b.beam(r(inner, i, 15.77), r(top, i, 25.29), 0.14, 0.13, 0xb4edd3);
    b.surface = 0;
  }
  // Small rooflights immediately landward of the central opening.
  for (const [q, p, r] of [
    [-2, 437, 4.5],
    [-18, 463, 2.1],
    [-5, 458, 1.9],
  ] as const) {
    const [u, v] = quay(q, p, true);
    const [x, , z] = at(u, 0, v);
    b.pole(x, 15.44, z, r, 0.5, 0xddd4ba, 14, r - 0.2);
    b.pole(x, 15.94, z, r - 0.48, 0.36, 0xb9d8d9, 14, r * 0.41);
  }
  b.surface = start;
}
