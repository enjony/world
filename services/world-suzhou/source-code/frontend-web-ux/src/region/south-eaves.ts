import { Tile, Wood } from "../finishes";
import { lerp, type Point, type Vec } from "../geography";
import type { Batch } from "../mesh";

export const timber = 0x583126,
  tile = 0x45474a,
  ash = 0x777572;
export function hex(x: number, z: number, r: number): Point[] {
  return Array.from({ length: 6 }, (_, i) => [
    x + r * Math.cos((i * Math.PI) / 3),
    z + r * Math.sin((i * Math.PI) / 3),
  ]);
}

// The ribs of an exposed hip end sweep up at the perimeter. Each roof is
// a closed shell, including the visible dark timber underside and verge.
export function eaves(
  b: Batch,
  detail: boolean,
  x: number,
  z: number,
  y: number,
  r: number,
  throat: number,
  rise: number,
  postRadius: number,
) {
  const steps = detail ? 6 : 2,
    rows = detail ? 4 : 2;
  const corners = hex(0, 0, 1);
  function section(side: number, u: number, t: number) {
    const [a, c] = corners[side]!,
      [d, e] = corners[(side + 1) % 6]!;
    const curl = Math.pow(2 * u - 1, 4) * (1 - t) ** 2;
    const width = lerp(r, throat, t) + 0.073 * r * curl;
    const level = y + rise * (0.33 * t + 0.67 * t * t) + 0.185 * r * curl;
    const top: Vec = [x + lerp(a, d, u) * width, level, z + lerp(c, e, u) * width];
    const soffit: Vec = [top[0], level - 0.19, top[2]];
    return { top, soffit };
  }
  // Interpolate against the mesh courses themselves. The lower-detail
  // roof has longer chords than the near mesh and a different soffit.
  let head = y;
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < steps; j++) {
      const u = j / steps,
        v = (j + 1) / steps;
      let a = section(i, u, 0),
        c = section(i, v, 0);
      b.surface = Tile;
      b.quad(c.soffit, a.soffit, a.top, c.top, 0x272426);
      for (let k = 1; k <= rows; k++) {
        const d = section(i, u, k / rows),
          e = section(i, v, k / rows);
        if (i === 0 && j === 0 && a.soffit[0] >= x + postRadius && d.soffit[0] <= x + postRadius) {
          const t = (x + postRadius - a.soffit[0]) / (d.soffit[0] - a.soffit[0]);
          head = lerp(a.soffit[1], d.soffit[1], t) + 0.015;
        }
        b.surface = Tile;
        b.quad(c.top, a.top, d.top, e.top, tile);
        b.surface = Wood;
        b.quad(a.soffit, c.soffit, e.soffit, d.soffit, 0x452e27);
        if (detail && j === 0) {
          b.surface = Tile;
          b.beam(a.top, d.top, 0.22, 0.26, ash);
        }
        a = d;
        c = e;
      }
      b.quad(a.soffit, c.soffit, c.top, a.top, 0x49372a);
    }
  }
  return head;
}
