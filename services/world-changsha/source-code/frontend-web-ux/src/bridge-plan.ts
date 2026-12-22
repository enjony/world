import { lerp, survey, islandLevel, type Point } from "./geography";

// Orange Isle Bridge. West to east is +X, south is +Z. OSM records the
// carriageways in opposite directions. Interpolate by easting instead of
// pairing unrelated vertices or averaging the two curves by array index.
const south = survey.southLanes;
const north = survey.northLanes.slice().reverse();
const east = survey.eastRamp;
const island = survey.islandRamp;
const wuyi = survey.wuyi[0]!;
const westEnd = Math.min(south[0]![0], north[0]![0]);
const eastEnd = (south.at(-1)![0] + north.at(-1)![0]) / 2;
const half = 10;
const rampHalf = 3.6;
const between = (a: Point, b: Point, t: number): Point => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function valueAt(line: Point[], x: number) {
  let i = 1;
  while (i < line.length - 1 && x > line[i]![0]) i++;
  const [a, b] = line[i - 1]!,
    [u, v] = line[i]!;
  return lerp(b, v, (x - a) / (u - a));
}
const axis = (x: number) => (valueAt(south, x) + valueAt(north, x)) / 2;
const eastApproach: Point[] = [[eastEnd, axis(eastEnd)], wuyi];
export const bridgeCenter = (x: number) => (x <= eastEnd ? axis(x) : valueAt(eastApproach, x));

// Heights and widths are a reconstruction. The two long channels rise
// above the level island junction, with no step at any of the four feet.
const grades: Point[] = [
  [westEnd, 0],
  [-1180, 1.04],
  [-1090, 6.63],
  [-1000, 10.82],
  [-900, 11.46],
  [-730, 10.12],
  [-639, 10.12],
  [-505, 11.63],
  [-358.25, 12.04],
  [-204, 11.04],
  [-36, 9.21],
  [81, 7.57],
  [142, 6.25],
  [255, 0.89],
  [wuyi[0], 0.02],
];
export const bridgeLevel = (x: number) => valueAt(grades, x);

/** A transverse cut, left then right in the direction of travel. */
export type Cut = { left: Point; right: Point; y: number };
export type Panel = {
  start: Cut;
  end: Cut;
  main: boolean;
  leftRail: boolean;
  rightRail: boolean;
};
export const bridgePanels: Panel[] = [];

function rampLine(line: Point[]) {
  return line.map(([x, z], i): Cut => {
    const [u, v] = line[Math.max(0, i - 1)]!,
      [p, q] = line[Math.min(line.length - 1, i + 1)]!;
    const k = rampHalf / Math.hypot(p - u, q - v);
    return {
      left: [x + (q - v) * k, z - (p - u) * k],
      right: [x - (q - v) * k, z + (p - u) * k],
      y: 0,
    };
  });
}
function gradeRamp(cuts: Cut[], initial: number, final: number) {
  const line = cuts.map((s) => between(s.left, s.right, 0.5));
  const s = [0];
  for (let i = 1; i < line.length; i++) s.push(s[i - 1]! + distance(line[i - 1]!, line[i]!));
  cuts.forEach((cut, i) => {
    const t = s[i]! / s.at(-1)!;
    // Ease into both level landings, keeping the middle grade near constant.
    cut.y = i === cuts.length - 1 ? final : lerp(initial, final, t * (0.6 + t * (1.2 - 0.8 * t)));
  });
}

// The island ramp joins the south edge obliquely. Clip each edge to the
// same line as the main deck, retaining the final lane controls for the map.
const offset = ([x, z]: Point) => z - bridgeCenter(x) - half;
const islandCuts = rampLine(island);
function meet(side: "left" | "right") {
  const i = islandCuts.findIndex((cut) => offset(cut[side]) <= 0);
  const a = islandCuts[i - 1]![side],
    b = islandCuts[i]![side];
  return { i, point: between(a, b, offset(a) / (offset(a) - offset(b))) };
}
const left = meet("left"),
  right = meet("right");
islandCuts.splice(Math.min(left.i, right.i));
islandCuts.push({ left: left.point, right: right.point, y: bridgeLevel(left.point[0]) });
gradeRamp(islandCuts, islandLevel, bridgeLevel(left.point[0]));

// The eastern lane runs parallel to the main deck for ~290 m. Make one
// flared deck until the inside of that lane actually separates, then build
// its curve from the exact same edge vertices. This avoids stacked floors.
const fork = east.findIndex((p) => offset(p) >= rampHalf);
const before = east[fork - 1]!,
  after = east[fork]!;
const split = between(
  before,
  after,
  (rampHalf - offset(before)) / (offset(after) - offset(before)),
);
const turn = split[0];
// The first survey sample is only 1 m past the split. A full normal cut
// there would fold its inside corner back through the joint.
const eastCuts = rampLine([split, ...east.slice(fork + 1)]);
eastCuts[0] = {
  left: [turn, split[1] - rampHalf],
  right: [turn, split[1] + rampHalf],
  y: bridgeLevel(turn),
};
gradeRamp(eastCuts, bridgeLevel(turn), 0.02);
export const rampJoints = [islandCuts.at(-1)!, eastCuts[0]!];
const branch: Point[] = [
  [east[0]![0] - 38, bridgeCenter(east[0]![0] - 38) + half - rampHalf],
  ...east.slice(0, fork),
  split,
];
function mainCut(x: number, flare: boolean): Cut {
  const z = bridgeCenter(x);
  const rightZ =
    flare && x >= branch[0]![0] ? Math.max(z + half, valueAt(branch, x) + rampHalf) : z + half;
  return { left: [x, z - half], right: [x, rightZ], y: bridgeLevel(x) };
}

// 21 arch bays across the 1,250 m structure. The road survey extends past
// its abutments. The individual spans and springing levels are approximate.
export const archStations = [
  -1160, -1111, -1045, -976, -902, -826, -752, -693, -647, -598, -546, -493, -436, -368, -292, -216,
  -147, -81, -26, 12, 51, 90,
];
const stations = new Set([westEnd, eastEnd, left.point[0], right.point[0], ...archStations]);
for (const line of [south, north, branch, grades]) {
  for (const [x] of line) if (x >= westEnd && x <= wuyi[0]) stations.add(x);
}
const ordered = Array.from(stations).sort((a, b) => a - b);
const span: Point[] = ordered.map((x) => [x, bridgeCenter(x)]);
for (let i = 1; i < ordered.length; i++) {
  const a = ordered[i - 1]!,
    b = ordered[i]!,
    flare = b <= turn;
  bridgePanels.push({
    start: mainCut(a, flare),
    end: mainCut(b, flare),
    main: true,
    leftRail: true,
    rightRail: b <= left.point[0] || a >= right.point[0],
  });
}
for (const sections of [islandCuts, eastCuts]) {
  for (let i = 1; i < sections.length; i++) {
    bridgePanels.push({
      start: sections[i - 1]!,
      end: sections[i]!,
      main: false,
      leftRail: true,
      rightRail: true,
    });
  }
}
export const bridgeRoutes: { line: Point[]; width: number }[] = [
  { line: span, width: half * 2 },
  { line: east, width: rampHalf * 2 },
  { line: island, width: rampHalf * 2 },
];

export type Support = { x: number; z: number; angle: number; y: number; main: boolean };
export const bridgePiers: Support[] = [...archStations, 119, 146, 173, 200, 227].map((x) => ({
  x,
  z: bridgeCenter(x),
  y: bridgeLevel(x),
  angle: Math.atan((bridgeCenter(x + 3) - bridgeCenter(x - 3)) / 6),
  main: true,
}));
for (const sections of [islandCuts, eastCuts]) {
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1]!,
      b = sections[i]!;
    const n = Math.ceil(distance(a.left, b.left) / 25);
    for (let k = 0; k < n; k++) {
      const t = k / n,
        y = lerp(a.y, b.y, t);
      if (y < (sections === islandCuts ? -0.45 : 1.32)) continue;
      const l = between(a.left, b.left, t),
        r = between(a.right, b.right, t);
      const [x, z] = between(l, r, 0.5);
      if (bridgePiers.some((p) => Math.hypot(x - p.x, z - p.z) < 14)) continue;
      bridgePiers.push({ x, z, y, angle: Math.atan2(l[0] - r[0], r[1] - l[1]), main: false });
    }
  }
}

// Index the exact deck triangles and outside rails in narrow X bands.
// This module is also used when the detailed bridge mesh is unloaded.
type Triangle = { a: Point; b: Point; c: Point; y: number; dyB: number; dyC: number; det: number };
type Bin = { triangles: Triangle[]; rails: [Point, Point, number, number][]; piers: Support[] };
const bins = new Map<number, Bin>();
const bin = (x: number) => Math.floor(x / 24);
function add(lo: number, hi: number, put: (b: Bin) => void) {
  for (let i = bin(lo); i <= bin(hi); i++) {
    if (!bins.has(i)) bins.set(i, { triangles: [], rails: [], piers: [] });
    put(bins.get(i)!);
  }
}
function triangle(a: Point, b: Point, c: Point, y: number, dyB: number, dyC: number) {
  const det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const tri = { a, b, c, y, dyB, dyC, det };
  add(Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), (s) => s.triangles.push(tri));
}
function rail(a: Point, b: Point, y: number, dy: number) {
  add(Math.min(a[0], b[0]) - 1, Math.max(a[0], b[0]) + 1, (s) => s.rails.push([a, b, y, dy]));
}
for (const { start: a, end: b, leftRail, rightRail } of bridgePanels) {
  const dy = b.y - a.y;
  triangle(a.left, a.right, b.right, a.y, 0, dy);
  triangle(a.left, b.right, b.left, a.y, dy, dy);
  if (leftRail) rail(a.left, b.left, a.y, dy);
  if (rightRail) rail(a.right, b.right, a.y, dy);
}
for (const p of bridgePiers) add(p.x - 10, p.x + 10, (s) => s.piers.push(p));

function barrier(s: Bin, x: number, z: number) {
  for (const [a, b, y, dy] of s.rails) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    if ((a[0] + u * dx - x) ** 2 + (a[1] + u * dz - z) ** 2 < 0.48 ** 2) return y + dy * u;
  }
}
export function bridgeSurface(x: number, z: number, includeRails = false): number | undefined {
  if (z < -1250 || z > -845 || !Number.isFinite(z)) return;
  const s = bins.get(bin(x));
  if (!s) return;
  const rail = barrier(s, x, z);
  if (rail !== undefined) return includeRails ? rail : undefined;
  for (const { a, b, c, y, dyB, dyC, det } of s.triangles) {
    const u = ((x - a[0]) * (c[1] - a[1]) - (z - a[1]) * (c[0] - a[0])) / det;
    const v = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / det;
    if (u >= -1e-7 && v >= -1e-7 && u + v <= 1.0000001) {
      return y + dyB * u + dyC * v;
    }
  }
}
/** Ground-level blockers. Test bridgeSurface first for walkers on the deck. */
export function bridgeBlocked(x: number, z: number, below = false): boolean {
  if (z < -1250 || z > -845) return false;
  const s = bins.get(bin(x));
  if (!s) return false;
  return (
    (!below && barrier(s, x, z) !== undefined) ||
    s.piers.some((p) => {
      const dx = x - p.x,
        dz = z - p.z;
      if (!p.main) return dx * dx + dz * dz < 1.49 ** 2;
      const c = Math.cos(p.angle),
        u = Math.sin(p.angle);
      return Math.abs(dx * c + dz * u) < 2.54 && Math.abs(dz * c - dx * u) < 8.74;
    })
  );
}

// A second walkable level exists only on dry land where the soffit has
// room for a standing person. The conservative arch profile also keeps
// the head below the ribs while moving between them.
export const spring = (x: number) => Math.max(0.27, bridgeLevel(x) - 10.45);
export function clearance(x: number, z: number) {
  const deck = bridgeSurface(x, z, true);
  if (deck === undefined) return undefined;
  const lateral = Math.abs(z - bridgeCenter(x));
  if (lateral > 10.5) return deck - 1.47;
  const i = archStations.findIndex((a) => a >= x);
  if (i <= 0) return deck - 1.83;
  const a = archStations[i - 1]!,
    b = archStations[i]!,
    t = (x - a) / (b - a);
  const crown = bridgeLevel(x) - 1.09;
  return Math.min(
    deck - 1.48,
    crown -
      (crown - lerp(spring(a), spring(b), t)) * (2 * t - 1) ** 2 -
      (b - a > 62 ? 1.31 : 1.08) -
      0.06,
  );
}
