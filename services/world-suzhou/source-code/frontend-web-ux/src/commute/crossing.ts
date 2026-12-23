import { clamp, lerp, type Point } from "../geography";

// Metres east and south in the city survey. This is the median of the Yinan
// approaches, their merge and the main tubes, simplified from the OSM ways
// listed in commute.md. Keep the two open cuts straight for the portal walls.
export const alignment: Point[] = [
  [5738, 6584],
  [5872, 6514],
  [5960, 6461],
  [6044, 6407],
  [6098, 6375],
  [6143, 6352],
  [6182, 6336],
  [6231, 6322],
  [6302, 6306],
  [6439, 6274],
  [6585, 6244],
  [7520, 6089],
  [7955, 6018],
  [8084, 5994],
  [8271, 5960],
  [8436, 5933],
];
const sections = alignment.slice(1).map(([x, z], i) => {
  const [a, b] = alignment[i]!;
  const length = Math.hypot(x - a, z - b);
  return { a, b, length, dx: (x - a) / length, dz: (z - b) / length, start: 0 };
});
let length = 0;
for (const section of sections) {
  section.start = length;
  length += section.length;
}
export const bends = sections.map((r) => r.start);
export const total = length;
export const west = sections[0]!.length,
  east = total - sections.at(-1)!.length;
export const median = 0.82;
// A third lane opens along the outer wall. Keep the two through lanes
// aligned with their markings as the new lane widens.
const merge = (s: number) => clamp((s - 412) / 235, 0, 1);
export function width(s: number) {
  return 9.62 + 3.35 * merge(s);
}
export function laneWidth(s: number) {
  return (width(s) - median) / (2 + merge(s));
}
export function laneCount(s: number) {
  return merge(s) > 0.84 ? 3 : 2;
}
// Approximate vertical profile. Smooth both tangent changes. A continuous
// floor sits under the independent park, lake and road meshes above it.
export function height(s: number) {
  const d = clamp(Math.min(s, total - s), 0, 400);
  const run = d < 24 ? (d * d) / 48 : d > 376 ? 376 - (400 - d) ** 2 / 48 : d - 12;
  return 0.102 - 0.053 * run;
}
export function station(s: number) {
  s = clamp(s, 0, total);
  const r = sections.find((q) => q.start + q.length >= s) ?? sections.at(-1)!;
  const d = s - r.start;
  return { x: r.a + d * r.dx, z: r.b + d * r.dz, yaw: Math.atan2(r.dx, -r.dz), s };
}
export function lane(s: number, side = 1): Point {
  const p = station(s),
    offset = side * (median + laneWidth(s) * 1.5);
  return [p.x + offset * Math.cos(p.yaw), p.z + offset * Math.sin(p.yaw)];
}

export function project(x: number, z: number) {
  if (x < 5724 || x > 8454 || z < 5916 || z > 6603) return;
  let best = 17 * 17,
    result;
  for (let i = 0; i < sections.length; i++) {
    const { a, b, length, dx, dz, start } = sections[i]!;
    const u = x - a,
      v = z - b;
    if (u < -17 || u > length + 17) continue;
    const t = dx * u + dz * v;
    if (t < -2 || t > length + 2 || (!i && t < 0) || (i === sections.length - 1 && t > length))
      continue;
    const m = clamp(t, 0, length),
      distance = (u - m * dx) ** 2 + (v - m * dz) ** 2;
    if (distance >= best) continue;
    best = distance;
    result = { s: start + m, side: v * dx - u * dz };
  }
  return result;
}

export function passage(x: number, z: number) {
  const q = project(x, z);
  if (!q) return;
  const { s, side } = q,
    a = Math.abs(side);
  const w = width(s);
  if (a > w + 0.42) return;
  return {
    height: height(s),
    covered: s >= west && s <= east,
    clear: a >= median + 0.31 && a <= w - 0.62,
  };
}

// Right and left traffic use distinct centre lines. Include all bend stations
// so that steering, the mini-map and the lane mesh use the very same survey.
export function line(direction: 1 | -1) {
  const points: Point[] = [];
  for (const seg of sections) {
    const n = Math.ceil(seg.length / 45);
    for (let i = 0; i < n; i++)
      points.push(lane(lerp(seg.start, seg.start + seg.length, i / n), direction));
  }
  points.push(lane(total, direction));
  return direction === 1 ? points : points.reverse();
}
