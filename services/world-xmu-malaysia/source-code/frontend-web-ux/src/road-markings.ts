import type { Surface } from "./paving";
import {
  apron,
  arms,
  crossing,
  islands,
  mainCrossing,
  medianEnds,
  nose,
  kerbReturns,
  ring,
} from "./perimeter";
import { inverse, local, pose, smooth } from "./survey";

export const asphalt = "#525e76";
const stripe = "#f5f2e7",
  granite = "#eeeadc",
  turf = "#456f27";

// Build the complete width profile once. Reuse it for the portable map,
// the permanent ground texture and the moving high-resolution tile.
const layers = (
  [
    ["walk", 2.56, 12.73, "#ce9882"],
    ["walk", 0, 10.12, "#3b6521"],
    ["road", 0.19, 7.87, "#d6ddd4"],
    ["road", 0, 7.66, asphalt],
  ] as const
).map(([band, pad, radius, colour]) => ({
  radius,
  colour,
  paths: arms.map(({ path, verge }) => {
    const edge = (side: number) =>
      path.map((q) => local(q, 0, side * (verge(q.at, side)[band] + pad)));
    return [...edge(-1), ...edge(1).reverse()];
  }),
}));

// Draw the union before the next inset. The pavement and verge stay
// outside the asphalt at each roundabout mouth.
export function dividedRoads(p: Surface) {
  const c = p.c;
  for (const { radius, colour, paths } of layers) {
    for (const path of paths) p.path(path, colour);
    for (const [i, side] of ring.entries()) p.circle(side[0]!, islands[i]! + radius, colour);
  }
  for (const [i, side] of ring.entries()) {
    const centre = side[0]!,
      r = islands[i]!;
    p.circle(centre, r, "#4b7a1b");
    p.circle(centre, r, granite, 0.29);
    c.setLineDash([2.54, 2.24]);
    p.circle(centre, r + 3.56, stripe, 0.19);
    c.setLineDash([]);
  }
  for (const { sections, half, from, to, flare, crossing: at } of arms) {
    for (const line of sections) {
      // Widen the noses at the roundabouts, leaving flush openings at the gates.
      const edge = (sign: number) =>
        line.map((q) => {
          const spread = Math.max(0, 1 - Math.min(q.at - from, to - q.at) / 7.4);
          return local(q, 0, sign * (half(q.at) + spread * spread * 0.64));
        });
      const outline = [...edge(-1), ...edge(1).reverse()];
      p.path(outline, turf);
      p.path([...outline, outline[0]!], granite, 0.28);
      c.lineCap = "butt";
      c.setLineDash([3.33, 2.2]);
      for (const sign of [-1, 1]) {
        // Approaching the main plaza the inside carriageway gains a turn lane.
        const split = (s: number) =>
          at === mainCrossing && sign < 0 ? 1 - smooth(51, 78, Math.abs(s - at)) : 0;
        const lane = at === mainCrossing ? line.filter((q) => Math.abs(q.at - at) > 15.54) : line;
        const dashes = lane.map((q) =>
          local(
            q,
            0,
            sign *
              (half(q.at) + 3.25 - (sign < 0 ? 0.57 : 0.04) * flare(q.at) - 0.86 * split(q.at)),
          ),
        );
        p.path(dashes, stripe, 0.204);
        if (at === mainCrossing && sign < 0) {
          const turn = lane
            .filter((q) => split(q.at) > 0.09)
            .map((q) => local(q, 0, -7.94 + 2.41 * split(q.at)));
          p.path(turn, stripe, 0.18);
        }
        if (sign > 0) {
          const turn = line
            .filter((q) => flare(q.at) > 0.35)
            .map((q) => local(q, 0, 5.16 + 1.98 * flare(q.at)));
          if (turn.length > 1) p.path(turn, stripe, 0.2);
        }
      }
      c.setLineDash([]);
      c.lineCap = "round";
    }
  }
}

// Strips and arrows as seen from the aerial tour. Traffic keeps left.
// Clip each rumble bar to the carriageway instead of crossing the kerb.
function markings(p: Surface) {
  const road = arms[0]!;
  const paint = (s: number, x: number, d: number) =>
    p.frame(road.pointAt(mainCrossing + s * x), () => {
      const centre = d * s;
      p.rect(0.3 * s, centre, 2.06, 0.15, stripe);
      p.path(
        [pose(-1.54 * s, centre), pose(-0.28 * s, centre - 0.45), pose(-0.28 * s, centre + 0.45)],
        stripe,
      );
    });
  for (const s of [-1, 1]) {
    for (const offset of [24.5, 38.3, 52.1])
      for (let j = 0; j < 5; j++) {
        p.frame(road.pointAt(mainCrossing + (offset + j * 2.04) * s), () => {
          p.rect(0, 4.36 * s, 0.41, 6.9, "#efdd8c");
        });
      }
    for (const x of [19.7, 35.4]) {
      for (const d of s < 0 ? [1.97, 4.35, 6.72] : [2.41, 5.95]) paint(s, x, d);
    }
    p.frame(road.pointAt(mainCrossing + 14.62 * s), () => p.rect(0, 4.36 * s, 0.37, 6.98, stripe));
  }
}

export function gateApproach(p: Surface) {
  // Return the brick footways along the verges and tuck the asphalt
  // beneath the stone threshold. Both arc ends are tangential to the ring.
  const [left, right] = kerbReturns;
  for (const line of kerbReturns) {
    const t = inverse(crossing, line.at(-1)!);
    const v = line[0]!,
      side = Math.sign(v.x);
    const x = v.x + side * 2.56,
      outer = local(crossing, 0, -13.54);
    const corner = pose(x, outer.z - (x - outer.x) * Math.tan(crossing.yaw));
    p.path([...line, local(crossing, t.x, -13.54), corner, pose(x, v.z)], "#ce9882");
  }
  // Cover the old painted edge, including the interpolation error
  // between the tangent and the curved centreline at the mouth.
  const overlap = kerbReturns.map((line) =>
    local(crossing, inverse(crossing, line.at(-1)!).x, -7.58),
  );
  p.path([...left!, ...overlap, ...right!.slice().reverse()], asphalt);
  for (const line of kerbReturns) p.path(line, granite, 0.23);
  p.path(nose, "#d3d1d4");
  p.path(nose, granite, 0.27);
  // Round the tips of both medians around the opening in the road.
  for (const { line, base, side } of medianEnds) {
    p.frame(base, () => p.rect(-0.34 * side, 0, 1.42, 2.13, asphalt));
    p.path(line, turf);
    p.path(line, granite, 0.28);
  }
  p.frame(crossing, () => {
    // The crossing goes over the full carriageway AND its planting strip.
    const x = 7.54;
    const start = (apron.end - crossing.z + x * Math.sin(crossing.yaw)) / Math.cos(crossing.yaw);
    p.rect(x, 9.54, 3.71, 3.46, granite);
    for (let z = 7.47; z > start + 0.25; z -= 0.96) p.rect(x, z, 3.44, 0.47, stripe);
    for (const sign of [-1, 1])
      p.rect(x + sign * 1.79, (start + 7.98) / 2, 0.13, 7.98 - start, stripe);
  });
  markings(p);
}
