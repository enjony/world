// Axonometric survey. A3's front centre is the origin. +Z faces the main gate,
// +X follows the teaching blocks towards the track. One unit is a metre.
export const DEG = Math.PI / 180;
export const tilt = Math.asin(1 / Math.sqrt(3)),
  azimuth = 39 * DEG,
  px = 4;
export type Point = { x: number; z: number };
export type Pose = Point & { yaw: number };
export type UV = [number, number];
export type XYZ = [number, number, number];
export const origin: Pose = { x: 0, z: 0, yaw: 0 };
export const sheet = [1024, 2048] as const; // pixel offset from survey/grid.json origin
// Orthographic screen axes in chart pixels. Ground survey coordinates stay
// fixed, while the interactive atlas can orbit its own centre independently.
export function projection(turn = 0, elevation = 0) {
  const c = Math.cos(azimuth + turn),
    s = Math.sin(azimuth + turn);
  const ct = Math.cos(tilt + elevation),
    st = Math.sin(tilt + elevation);
  function project(x: number, z: number, y = 0): UV {
    return [1865 + px * (c * x - s * z), 1789 + px * (st * (x * s + z * c) - ct * y)];
  }
  function ground(u: number, v: number, y = 0): Point {
    const a = (u - 1865) / px,
      b = ((v - 1789) / px + y * ct) / st;
    return { x: c * a + s * b, z: c * b - s * a };
  }
  function heading(yaw: number) {
    const a = azimuth + turn - yaw;
    return Math.atan2(Math.sin(a), st * Math.cos(a));
  }
  return { project, ground, heading };
}
export const { project, ground } = projection();
export function local(p: Pose, x: number, z: number): Point {
  const C = Math.cos(p.yaw),
    S = Math.sin(p.yaw);
  return { x: p.x + x * C + z * S, z: p.z + z * C - x * S };
}
export function inverse(p: Pose, q: Point): Point {
  const C = Math.cos(p.yaw),
    S = Math.sin(p.yaw),
    x = q.x - p.x,
    z = q.z - p.z;
  return { x: x * C - z * S, z: z * C + x * S };
}
export function pose(x: number, z: number, yaw = 0): Pose {
  return { x, z, yaw };
}
export function offset(p: Pose, x: number, z: number, yaw = 0): Pose {
  return { ...local(p, x, z), yaw: p.yaw + yaw };
}
export function surveyed(u: number, v: number, angle = 0, y = 0): Pose {
  return { ...ground(u, v, y), yaw: angle * DEG };
}
export function along(a: Point, b: Point): Pose {
  return pose((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(a.z - b.z, b.x - a.x));
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
export function clamp(n: number, low: number, high: number) {
  return Math.min(high, Math.max(low, n));
}
export function smooth(a: number, b: number, n: number) {
  const u = clamp((n - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function arc(x: number) {
  return x * x * 0.00139;
}
export const upper = 43.2,
  lower = 52.4,
  rise = 3.15;
// Both granite walks use the same centre lines on the chart, in the
// vegetation clearance mask and in the instanced foreground stones.
export const flags = {
  x: 7.45,
  z: 53,
  rows: 51,
  pitch: 0.748,
  interval: 0.918,
  width: 0.91,
  depth: 0.588,
};
// The central stair is straight. Each side has wider seating steps
// constructed from straight chords around the lawn.
export const frontSteps = { half: 10.5, bay: 2.15, bays: 58, apron: 0.91 };
// Paired stone walls framing the central stair in tour views 5 and 6.
// The same outer footprint excludes the recessed space between them.
export const stairReturn = {
  inner: 9.8,
  width: 2.34,
  wall: 0.45,
  head: upper,
  tip: lower + 0.39,
  height: 1.1,
};
export const stairEdge = frontSteps.half + frontSteps.bays * frontSteps.bay;
const pitch = (lower - upper) / 20;
export const centerStairs = Array.from({ length: 20 }, (_, i) => ({
  depth: pitch,
  top: upper + i * pitch,
  end: upper + (i + 1) * pitch,
  height: 0.022 - (rise * i) / 20,
}));

// In the university chart the seventh of nine broad seating tiers
// includes a landing. The two short end steps complete the same
// twenty rises and 9.2 m run as the straight flight.
const seatingEdges = [
  upper,
  upper + pitch,
  ...Array.from({ length: 9 }, (_, i) => upper + pitch + (i + 1) * 0.82 + (i >= 6 ? 0.9 : 0)),
  lower,
];
export const lawnSteps = seatingEdges.slice(1).map((end, i) => ({
  top: seatingEdges[i]!,
  end,
  height: 0.026 - (rise * Math.max(0, 2 * i - 1)) / 20,
}));

// Fit the upper and lower courses to concentric arcs on the chart.
// Over the first and last few bays ease back to the original paving
// at the stone returns and side paths. Each bay spans a straight chord.
const seating = [-1, 1].map((side) =>
  Array.from({ length: frontSteps.bays + 1 }, (_, i) => {
    // The aprons meet the straight flight on the same edge.
    if (!i) return { start: upper, scale: 1 };
    const r = frontSteps.half + i * frontSteps.bay;
    const x = r * side;
    const blend = smooth(12.2, 22, r) * (1 - smooth(120, stairEdge, r));
    const edge = (q: number) => {
      const target = 41.07 + 336.5 - Math.sqrt((336.5 - (q - upper)) ** 2 - (x + 2.25) ** 2);
      const original = q + arc(x);
      return original + (target - original) * blend;
    };
    const start = edge(upper);
    return { start, scale: (edge(lower) - start) / (lower - upper) };
  }),
);

function chord(x: number) {
  const strip = seating[x < 0 ? 0 : 1]!;
  const k = clamp((Math.abs(x) - frontSteps.half) / frontSteps.bay, 0, frontSteps.bays);
  const i = Math.min(Math.floor(k), frontSteps.bays - 1),
    f = k - i;
  const a = strip[i]!,
    b = strip[i + 1]!;
  return { start: a.start + f * (b.start - a.start), scale: a.scale + f * (b.scale - a.scale) };
}

export function stairZ(x: number, station: number) {
  if (Math.abs(x) < frontSteps.half) return station;
  const { start, scale } = chord(x);
  return start + (station - upper) * scale;
}

// Invert the rendered chords for the terrain, tyres and feet.
export function stairStation(x: number, z: number) {
  const r = Math.abs(x);
  if (r < frontSteps.half) return z;
  if (r >= stairEdge) return z - arc(Math.min(149, r));
  const { start, scale } = chord(x);
  return upper + (z - start) / scale;
}

export const stairDividers = [-65, 65].map((x) => ({
  x,
  head: stairZ(x, upper),
  foot: stairZ(x, lower),
  width: 1.24,
  end: 0.625,
  height: 1.33,
}));

const firstStone = Math.min(
  ...seating.flat().map(({ start, scale }) => start - frontSteps.apron * scale),
);
const lastStone = Math.max(
  ...seating.flat().map(({ start, scale }) => start + (lower - upper + frontSteps.apron) * scale),
);
// A round trip through a chord can move a shared edge by a few ulps.
// The downhill tread owns that boundary.
const jointTolerance = 1e-9;
// Include both paved aprons. Plants need a little extra space for
// bending blades, while tyre and foot contact use the exact edge.
export function pavedStation(x: number, z: number, margin = 0) {
  margin += jointTolerance;
  if (Math.abs(x) > stairEdge + margin || z < firstStone - margin || z > lastStone + margin) return;
  const q = stairStation(x, z);
  if (q >= upper - frontSteps.apron - margin && q <= lower + frontSteps.apron + margin) return q;
}
export function stairFloor(x: number, z: number) {
  const q = pavedStation(x, z);
  if (q === undefined) return;
  if (q < upper - jointTolerance) return 0.017;
  const rows = Math.abs(x) < frontSteps.half ? centerStairs : lawnSteps;
  for (const row of rows) if (q < row.end - jointTolerance) return row.height;
  return -rise + 0.017;
}
export const statue = pose(0, 93.8),
  gate = pose(0, 120.4);
// Dimensions in metres inferred from the stone shoulders, bronze feet
// and paving edge in panorama 5, relative to the lower court.
export const plinth = { width: 1.89, depth: 1.86, stone: 4.43, base: 0.044, apron: 5.38 };
// The road passes between the two gatehouses. The inner rail leaves
// fold towards the road, leaving a clear opening on the central axis.
export const checkpoint = {
  house: 14.38,
  base: 9.32,
  depth: 6.12,
  port: 6.1,
  leaf: 5.52,
  reach: 4.2,
  wallEnd: 20.84,
  post: 20.3,
};
export const nameStone = pose(0, 131.37);
export function slope(x: number, z: number, q = stairStation(x, z)) {
  // Concentric front terraces. Blend into the side access lanes beyond the steps.
  const edge = smooth(stairEdge, 168, Math.abs(x));
  return (
    -rise *
    clamp((q - upper + edge * 24) / (lower - upper + edge * 46), 0, 1) *
    (1 - smooth(145, 190, Math.abs(x)))
  );
}

export const library = pose(0, -30.9);
// The stone face, panel pitch and cast lettering share one setting-out line.
export const hallBand = { y: 9.58, face: 0.732, pitch: 1.19 };
// Eight lights across the glazed recess, four per storey. The enamel
// panels over the slab edges run between the same rails as the clear glass.
export const hallCurtain = { bay: 1.1575, sill: 10.88, face: -4.39 };
export const canopy = {
  halfWidth: 10.8,
  depth: 6.18,
  curve: 0.012,
  underside: 12.5,
  lamp: { x: 1.5, y: 12.45, z: 2.16 },
};
export const porticoColumns = [3, 5.76, 8.47].map((x) => ({ x, z: 4.72 - 0.013 * x * x }));
export const vestibuleJamb = { x: 4.14, z: -1.66, w: 2.17, d: 2.41, h: 7.26 };
// A3's public entrance hall, in the same frame as the front steps.
export const foyer = {
  door: -3.06,
  halfDoor: 1.62,
  wall: 6.4,
  lobby: -8.26,
  setback: 1.32,
  ceiling: 4.31,
};
// The V-shaped glass screen and the back of the public hall enclose
// a sliver with no exit. It must not be a destination on the map.
export const receptionLine = (x: number) =>
  foyer.lobby - (foyer.setback * Math.abs(x)) / foyer.wall;
export const behindReception = (x: number, z: number) =>
  z < foyer.lobby &&
  z >= foyer.lobby - foyer.setback &&
  Math.abs(x) < foyer.wall &&
  z < receptionLine(x);

// The inner three side bays front the glazed galleries. Beyond them
// two more arches open into the return arcade, on the second side bay.
export const gallery = {
  end: 4.44 * 4.5,
  front: -3.19,
  back: (-2 * 61.8) / 14,
  axis: (-1.5 * 61.8) / 14,
  jamb: 0.46,
  // A wide stone drum marks the start of each gallery in panorama 7.
  // Keep it just beyond the former foyer wall so old saves still fit.
  columns: [
    { x: 7.37, z: -4.14, radius: 0.91 },
    { x: 15.54, z: -4.18, radius: 0.41 },
  ],
};
// Use one range for streaming and rendering. The portrait of A3 at z=41
// must see the glass leaves, not the unlit end of the entrance shell.
export function nearEntrance(eye: Point & { y: number }) {
  return eye.x * eye.x + (eye.z + 6) ** 2 + eye.y * eye.y < 54 * 54;
}
export const insideHall = (p: Point) =>
  Math.abs(p.x) < gallery.end &&
  p.z < foyer.door &&
  p.z > (Math.abs(p.x) < foyer.wall ? foyer.lobby - foyer.setback : gallery.back);
// The front axes follow the exterior window ranks, rectified in the campus
// projection. A1 and A5 diverge by about forty degrees across the fan.
function teaching(id: string, u: number, v: number, u1: number, v1: number, d: number) {
  const a = ground(u, v),
    b = ground(u1, v1),
    width = distance(a, b);
  const front = along(a, b);
  return { id, front, width, d, base: offset(front, 0, -d / 2) };
}
export const blocks = [
  teaching("A1", 1346.44, 1607.13, 1526.34, 1644.69, 46.7),
  teaching("A2", 1567.64, 1655.5, 1736.57, 1708.7, 46.7),
  teaching("A4", 2023.18, 1846.05, 2145.72, 1933.93, 46.7),
  teaching("A5", 2172.57, 1956.12, 2272.19, 2053.7, 46.7),
];

// The first approach follows the gap to the right of the flower bed.
export const start = { x: 4.9, z: 115, pitch: 0.112, yaw: 0.034 };

// Local floor datum, radii and column bays for the elliptical D6 dining hall.
// The same ellipse describes the visible stair treads and foot support.
export const ly3 = pose(-13.55, -336.7, -2.4 * DEG);
// In panorama 166 the two flights bow back towards the columns in the
// middle, meeting the planted returns at the sides. Interpolate along
// the same stone joints for the treads and the walking surface.
export const lyStair = { half: 20.805, bays: 20 };
export function lyBow(x: number) {
  const bay = (2 * lyStair.half) / lyStair.bays;
  const u = x / bay,
    i = Math.floor(u);
  return 0.005 * bay * bay * (i * i + (u - i) * (2 * i + 1));
}
export const lySteps = Array.from({ length: 12 }, (_, i) => {
  const lower = 0.505,
    landing = 2.16,
    upper = 0.38;
  const depth = i < 5 ? lower : i === 5 ? landing : upper;
  const front = 27.88 + (i < 6 ? landing + (5 - i) * lower : (6 - i) * upper);
  return { z: front - depth / 2, depth, height: 0.135 * (i + 1) };
});
export const lyLanding = lySteps[lySteps.length - 1]!.height;
export const lyBeds = [-1, 1].map((sign) => offset(ly3, sign * 19.45, 31.66));
export const d6 = surveyed(3397, 1633, 45, 13.5);
// The glazed entry is on the long axis of the ellipse. The pair of red
// roof structures in panorama 162 faces the drive on this side.
export const d6Entrance = offset(d6, 0, 0, Math.PI / 2);

export const d6Apron = { inlay: 26.54, radius: 29.6, lip: 0.16, height: 0.115, sides: 80 };

// Local +Z points out of each entrance. The glass, steelwork, reflection
// planes and the two dining rooms all meet at these same survey stations.
export const d6Dining = {
  code: "D6",
  base: d6Entrance,
  front: 15.11,
  floor: d6Apron.height,
} as const;
export const ly3Dining = { code: "LY3", base: ly3, front: 20.81, floor: lyLanding } as const;
export const canteens = [d6Dining, ly3Dining] as const;
export type Canteen = (typeof canteens)[number];
export function doorStation(hall: Canteen, i: number) {
  if (hall.code === "LY3") return { x: i * 1.55, z: hall.front };
  const a = (i * Math.PI) / 36;
  return { x: hall.front * 0.93 * Math.sin(a), z: hall.front * Math.cos(a) };
}
// One flush striped landing and a pale verge inside the circular drive
// in panorama 162. The kerb height is estimated. Share the outer chords
// with navigation, including the small flats between radial joints.
export const d6Columns = Array.from({ length: 48 }, (_, i) => ((i + 0.5) * Math.PI) / 24)
  .filter((a) => Math.abs(Math.sin(a)) > 0.19)
  .map((a) => {
    const narrow = Math.abs(Math.sin(a)) < 0.24;
    const r = narrow ? 24.7 : 25.44;
    const frame = offset(
      d6Entrance,
      0.93 * r * Math.sin(a),
      r * Math.cos(a),
      Math.atan2(0.93 * Math.sin(a), Math.cos(a)),
    );
    return { ...frame, w: narrow ? 0.57 : 0.86, d: narrow ? 0.57 : 1.81 };
  });
// The entrance falls between two pilasters. Use the same half-bay
// offset in the structural model and the collision volumes.
export const d6Inner = Array.from({ length: 12 }, (_, i) => {
  const a = ((i + 0.5) * Math.PI) / 6;
  return offset(d6, 19.6 * Math.sin(a), 18.228 * Math.cos(a), a);
});
export function diningFloor(q: Point) {
  if (Math.abs(q.x - ly3.x) < 24 && Math.abs(q.z - ly3.z) < 37) {
    const p = inverse(ly3, q);
    if (p.z < 20.35 || Math.abs(p.x) > lyStair.half) return 0;
    const z = p.z - lyBow(p.x);
    for (let i = lySteps.length - 1; i >= 0; i--) {
      const step = lySteps[i]!;
      if (z <= step.z + step.depth / 2) return step.height;
    }
    return 0;
  }
  if (Math.abs(q.x - d6.x) > 30 || Math.abs(q.z - d6.z) > 30) return 0;
  const p = inverse(d6, q);
  const { sides, radius, height } = d6Apron;
  const arc = (2 * Math.PI) / sides;
  const normal = (Math.floor(Math.atan2(p.x, p.z) / arc) + 0.5) * arc;
  return p.x * Math.sin(normal) + p.z * Math.cos(normal) <= radius * Math.cos(arc / 2) ? height : 0;
}
