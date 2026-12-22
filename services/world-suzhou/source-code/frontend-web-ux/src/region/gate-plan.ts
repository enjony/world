import plan from "../../../../data/survey/orient.json" with { type: "json" };
import { transform, type Point } from "../geography";
import { hallHalf, westEntry } from "./gate-axis";

// Local u points towards the southern tower. Positive v points inland
// towards the mall. Do not reflect the asymmetric podium between views.
export const gate = { x: plan.origin[0]!, z: plan.origin[1]!, angle: plan.azimuth };
export const localPlan = plan;
export function onSite(u: number, v: number): Point {
  return transform(gate.x, gate.z, gate.angle, u, v);
}
export const worldRing = (ring: number[][]): Point[] => ring.map(([u, v]) => onSite(u!, v!));
// The west entry climbs to an outdoor terrace. The eastern drop-off has
// two splayed canopy supports. All touch the ground outside the centre line.
export const bank = { left: -21.65, right: -15.35, top: westEntry + 4.8, foot: westEntry + 25.8 };
export const posts = [-13.1, 13.1];
export const portico = 85.6;
const rectangle = (l: number, r: number, a: number, d: number) => [
  [l, a],
  [l, d],
  [r, d],
  [r, a],
];
export const solid = [
  rectangle(bank.left, bank.right, bank.top, bank.foot),
  ...posts.map((u) => rectangle(u - 0.41, u + 0.41, portico - 0.4, portico + 0.4)),
  ...plan.podiums,
  ...plan.plaza,
  ...plan.volumes
    .filter((item) => item.kind === "tower" || item.kind === "base" || item.kind === "shore")
    .map((item) => item.outline!),
].map(worldRing);

// A parcel centre is the centre of its projected bounding box. For the C-shaped
// mall it is on the street, outside the occupied floor. Keep the two separate.
export const exclude = plan.volumes.map(({ anchor: [u, v] }) =>
  worldRing([
    [u! - 6, v! - 6],
    [u! - 6, v! + 6],
    [u! + 6, v! + 6],
    [u! + 6, v! - 6],
  ]),
);
export function profile(rows: number[][], height: number) {
  const i = rows.findIndex((e) => e[0]! >= height);
  if (i < 0) return rows.at(-1)![1]!;
  if (i === 0) return rows[0]![1]!;
  const a = rows[i - 1]!,
    b = rows[i]!;
  return a[1]! + ((b[1]! - a[1]!) * (height - a[0]!)) / (b[0]! - a[0]!);
}
export const widthAt = (y: number) => profile(plan.opening, y);
export const bronzeAt = (y: number) => profile(plan.seam, y);

// The OSM roof 540697972 spans the upper entrance with a straight line.
// Benoy's plan and the west aerial show a scoop above the street doors.
// Keep the mapped ground intact. Taper the estimated 18 m upper setback
// to zero before joining the two mapped garden cutaways.
export const roofRecess = (u: number) => 18 * Math.max(0, 1 - (u / 67) ** 4) ** 2;
export function canopyLimits(u: number): Point {
  const q = plan.roof,
    p: number[] = [];
  for (let i = 0; i < q.length; i++) {
    const a = q[i]!,
      b = q[(i + 1) % q.length]!;
    if (a[0]! <= u === b[0]! <= u) continue;
    p.push(a[1]! + ((u - a[0]!) / (b[0]! - a[0]!)) * (b[1]! - a[1]!));
  }
  if (p.length < 2) throw Error("Outside the Suzhou Centre roof at " + u);
  return [Math.min(...p) + roofRecess(u), Math.max(...p)];
}
export const canopyX = [
  -186, -179, -165, -151, -139, -125, -113, -103, -94, -85, -81, -78, -76, -69, -60, -53, -46, -40,
  -34, -27, -19, -10, 0, 10, 19, 27, 34, 40, 46, 53, 60, 66, 70, 72, 76, 82, 88, 97, 107, 117, 128,
  138, 150, 163, 178, 189, 196.1,
];
export const canopyT = [0, 0.15, 0.3, 0.45, 0.55, 0.65, 0.75, 0.825, 0.89, 0.935, 0.97, 1];
// The heights between Benoy's illustrated section and the end bays are
// estimated from the built west elevation. t=1 is the western drip edge.
// Keep the crest at its surveyed-section station and the entire western
// slope in place when changing the edge over the east terrace.
export function crestAt(u: number, a: number, b: number) {
  const east = a - roofRecess(u);
  return east + (b - east) * 0.55;
}
export function canopy(u: number, t: number): [number, number, number] {
  const [a, b] = canopyLimits(u);
  const s = Math.abs(u);
  const dip = (x: number, w: number) => Math.exp(-(((s - x) / w) ** 2));
  // Fit the *lower* coloured edge in DJI 0347, allowing for the depth
  // of the fascia. The north trough is higher than the southern trough.
  const wing =
    u < 0
      ? -4.6 * dip(66, 21) + 3.7 * dip(119, 31)
      : -6.4 * dip(66, 21) + 0.9 * dip(119, 31) - 2.8 * dip(172, 23);
  const lip =
    42.25 +
    4.5 * dip(43, 24) -
    6.1 * dip(0, 24) -
    21.0 * dip(111, 37) -
    5.8 * dip(174, 31) +
    2.3 * dip(32, 17) +
    wing;
  const r = s / 198;
  const crest = 51.23 - 8.5 * r ** 2 + 1.65 * Math.sin(u / 31) * r;
  const east = 45.7 - 7 * r * r - 7.3 * dip(0, 28);
  const height =
    t < 0.55
      ? crest - (crest - east) * (1 - t / 0.55) ** 2
      : crest + (lip - crest) * ((t - 0.55) / 0.45) ** 2.5;
  // The two tips taper almost to points in plan. Let both eaves and
  // the ridge meet there rather than folding the glass back into itself.
  const taper = Math.min(1, (b - a) / 36);
  const ridge = crestAt(u, a, b);
  const v = t < 0.55 ? a + ((ridge - a) * t) / 0.55 : ridge + ((b - ridge) * (t - 0.55)) / 0.45;
  return [u, 32 + (height - 32) * taper, v];
}
// In the built west view the upper galleries are stacked well behind the
// ground-floor doors. The two elevations share a lobby, not a through street.
export const terrace = 12.3;
export const linkLevel = (i: number) => terrace + 6.6 * i;
export const linkEdge = (i: number, u: number) =>
  171.8 - 1.2 * i - 2.6 * Math.cos((Math.PI * u) / (2 * hallHalf));
export const eastFace = (u: number) => 92.85 + (0.35 * u) / hallHalf;
export const upperEast = (u: number) => eastFace(u) + roofRecess(u);
// The open side galleries return around the western entrance. On the
// street side the parapets bow forward under a continuous glass roof.
// Derived from the two built entrances (east.md), in this same local frame.
export const deckEnd = 63;
export const decks = [-1, 1].flatMap((side) =>
  [false, true].flatMap((west) =>
    [0, 1, 2, 3].map((level) => {
      const y = 17.52 + level * 5.46;
      const edge = Array.from({ length: 11 }, (_, k): Point => {
        const t = k / 10;
        if (west) {
          const depth = 1 + 3.1 * Math.sin(Math.PI * t) ** 2 + 0.44 * Math.sin(k + level);
          return [side * (hallHalf - depth), 168 + 30 * t];
        }
        const u = side * (26 + (deckEnd - 26) * t);
        const bow = 1.75 + 1.67 * Math.sin(2 * Math.PI * t - 0.45 + level * 0.29);
        return [u, (level === 0 ? eastFace(u) : upperEast(u)) - bow];
      });
      const rear: Point[] = west
        ? [
            [side * 23.45, 198],
            [side * 23.45, 168],
          ]
        : edge.map(([u]): Point => [u, upperEast(u) + 8.3]).reverse();
      return { side, west, y, edge, outline: [...edge, ...rear] };
    }),
  ),
);
// The tower linkage is at the fourth refuge level. The glass crown and
// the two slender mast tips have separate heights (see not-code/east.md).
export const archHeight = plan.opening.at(-1)![0]!,
  shaftCourses = 54,
  serviceBands = [2, 17, 32, 46];
export const shaftLevel = (i: number) => base + ((barrel - base) * i) / shaftCourses;
export const wingEdge = 78.8,
  base = 46,
  barrel = 261.1,
  roof = 281.1,
  inlayTop = roof - 1.85,
  tip = 301.8;
export const setback = -25.45;
export const vaultDepth = (y: number, inset = false) => {
  const rise = (inset ? inlayTop : roof) - barrel;
  const half = inset ? 20.92 : 22.8;
  return Math.max(0.55, half * Math.sqrt(Math.max(0, 1 - (Math.max(0, y - barrel) / rise) ** 2)));
};

// East of Xinggang Street. The lakefront shops follow the oblique quay,
// independently of the tower grid. Keep the ground rings in the pinned
// survey. Upper floors and skylights are estimates from DJI 0347/0386 and
// SWA's daytime oblique. q points inland, p along the quay to the southeast.
export function quay(q: number, p: number, south = false): Point {
  const slope = south ? 0.595 : 0.539;
  const f = 1 / Math.hypot(1, slope);
  return [(q + p * slope) * f, (q * slope - p) * f];
}
