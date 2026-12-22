import { lawYard } from "./law-courts-plan";
import { fieldOutline } from "./haiyun-sports";
import { dongyuan } from "./net-courts";
import { type Campus } from "./campus";
import { yanwuBasketball } from "./yanwu-basket";
import { map, span, isYanwuCourt, inside, edgeDistance, distanceToSegment } from "./geography";
import { GradedPaving } from "./graded-paving";
import { Paving } from "./postcard-paving";

const lots = map.fields
  .filter(([id]) => id === 152570610 || isYanwuCourt(id))
  .map(([, poly]) => ({ poly, ...span(poly) }));
lots.push({ poly: lawYard, ...span(lawYard) });
lots.push({ poly: fieldOutline, ...span(fieldOutline) });
// Include the paved crossing to the track. Its east end is outside the
// playing rectangles and a planted trunk there used to block both lanes.
const crossings = map.roads
  .filter(([way]) => way === 1213243555)
  .map(([, width, , points]) => ({ points, margin: width / 2 + 0.65, ...span(points) }));
export const onCourt = (x: number, z: number) =>
  crossings.some(
    (b) =>
      Math.abs(x - b.x) <= b.w / 2 + b.margin &&
      Math.abs(z - b.z) <= b.d / 2 + b.margin &&
      b.points.some((p, i) => i > 0 && distanceToSegment(x, z, b.points[i - 1]!, p) < b.margin),
  ) ||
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
  yanwuBasketball(c);
  c.place();
  dongyuan(c, paint);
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
