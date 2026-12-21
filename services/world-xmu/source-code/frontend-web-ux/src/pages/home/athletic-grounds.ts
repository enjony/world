import { type Campus, post } from "./campus";
import { map, span, inside, edgeDistance } from "./geography";
import { GradedPaving } from "./graded-paving";
import { Paving } from "./postcard-paving";

const lots = map.fields
  .filter(([id]) => id === 152570610 || (id >= 1116456166 && id <= 1116456184))
  .map(([, poly]) => ({ poly, ...span(poly) }));
export const onCourt = (x: number, z: number) =>
  lots.some(
    (b) =>
      Math.abs(x - b.x) <= b.w / 2 + 5.5 &&
      Math.abs(z - b.z) <= b.d / 2 + 5.5 &&
      (inside(b.poly, x, z) || edgeDistance(b.poly, x, z) < 5.5),
  );

// OSM 152570610 defines the L-shaped east court. The western bank of
// small courts has individual outlines. The colours and linework are
// illustrative, draped onto the same triangles used by the player.
export function athleticGrounds(c: Campus) {
  const { ox, oz, axis, base, lot } = c;
  c.base = undefined;
  c.lot = "";
  const paint = new GradedPaving(c);
  const surface = (x: number, z: number, w: number, d: number, tint: string, y = 0.014) =>
    paint.box(x, y - 0.003, z, w, 0.006, d, tint);
  const chalk = "#eeeedd";
  const rule = (x: number, z: number, w: number, d: number) => surface(x, z, w, d, chalk, 0.041);
  const centre = new Paving();
  for (const [id, poly] of map.fields) {
    if (id < 1116456166 || id > 1116456184) continue;
    const { x, z } = span(poly);
    c.place(x, z, -0.454);
    // All nineteen small courts follow the long side of their source lot.
    surface(0, 0, 15.4, 29.34, id % 2 ? "#3a8665" : "#377259");
    for (let i = 0; i < 6; i++)
      surface(0, i * 4.5 - 11.25, 13.5, 4.5, i % 2 ? "#437d4b" : "#4e8954", 0.025);
    for (const sign of [-1, 1]) {
      rule(sign * 6.75, 0, 0.128, 27.14);
      rule(0, sign * 13.5, 13.5, 0.128);
      rule(0, sign * 9.7, 7.36, 0.128);
      for (const s of [-1, 1]) rule(s * 3.68, sign * 11.6, 0.128, 3.8);
      if (c.high) {
        for (const s of [-1, 1])
          c.add(post, s * 1.51, 1.035, sign * 13.71, 0.06, 2.07, 0.06, "#dadeda");
        c.box(0, 2.047, sign * 13.71, 3.1, 0.079, 0.084, "#e2e6df");
      }
    }
    rule(0, 0, 13.5, 0.144);
    centre.ring(x, z, 2.31, 2.443, 0.045, chalk);
  }
  c.place();
  centre.finish(c);
  c.place(-407.7, -178, 0.183);
  surface(38.48, -32.69, 76.91, 65.32, "#51816b");
  surface(20, -88.76, 39.96, 46.82, "#527f68");
  for (const [u, v] of [
    [13, -16.6],
    [38.5, -16.6],
    [64, -16.6],
    [13, -49],
    [38.5, -49],
    [64, -49],
    [10, -88.4],
    [30, -88.4],
  ] as const) {
    surface(u, v, 16, 30, v < -40 ? "#35587e" : "#31517c", 0.025);
    for (const s of [-1, 1]) {
      rule(u + 5.486 * s, v, 0.136, 23.89);
      rule(u + 4.115 * s, v, 0.112, 23.89);
      rule(u, v + 11.881 * s, 10.98, 0.142);
      rule(u, v + 6.4 * s, 8.21, 0.115);
      c.add(post, u + s * 6.41, 0.548, v, 0.069, 1.103, 0.069, "#353c3f");
    }
    rule(u, v, 0.125, 12.8);
    c.solid(u, v, 12.86, 0.12, 1.08);
    for (let k = 0; k < (c.high ? 7 : 3); k++)
      c.box(u, ((k + 0.5) * 0.945) / (c.high ? 7 : 3), v, 12.82, 0.026, 0.044, "#2e4245");
    c.box(u, 0.981, v, 12.82, 0.078, 0.061, "#dfdfd5");
  }
  // The football pitches have different long axes and midfield markings.
  for (const [id, poly] of map.fields) {
    if (id !== 1485932619 && id !== 1485989280) continue;
    const { x, z } = span(poly);
    const north = id === 1485989280;
    c.place(x, z, north ? 1.12 : -0.19);
    const w = north ? 80 : 102,
      d = north ? 60.8 : 63;
    for (let i = 0; i < 16; i++)
      surface(((i - 7.5) * w) / 16, 0, w / 16, d, i % 2 ? "#478340" : "#5b944e", 0.04);
    const line = (x: number, z: number, sx: number, sz: number) =>
      surface(x, z, sx, sz, "#f1f1d7", 0.087);
    for (const s of [-1, 1]) {
      line((s * w) / 2, 0, 0.18, d + 0.18);
      line(0, (s * d) / 2, w, 0.18);
      for (const [length, width] of [
        [5.5, 18.3],
        [16.5, 40.3],
      ] as const) {
        line(s * (w / 2 - length), 0, 0.16, width);
        for (const a of [-1, 1]) line((s * (w - length)) / 2, (a * width) / 2, length, 0.16);
      }
      line(s * (w / 2 - 11), 0, 0.39, 0.39);
    }
    line(0, 0, 0.22, d);
    const p = new Paving();
    p.ring(0, 0, 8.9, 9.13, 0.085, chalk);
    p.ring(0, 0, 0.01, 0.29, 0.085, chalk);
    p.finish(c);
  }
  paint.finish();
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
}
