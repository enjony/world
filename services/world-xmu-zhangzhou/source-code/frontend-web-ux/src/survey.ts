import { districts } from "./districts";
// Map pixels are measured from tile 434636,251248 in the official z=19 layer.
// X runs towards the north sports fields, +Z points out through the main gates.
export const px = 4;
export const u0 = 5110,
  v0 = 5150;
const lateral = px / Math.sqrt(2);
const vertical = px / Math.sqrt(6);
export type Point = { x: number; z: number };
export type Pose = Point & { yaw: number };
export function project(x: number, z: number, y = 0) {
  return { u: u0 + (x + z) * lateral, v: v0 + (z - x - 2 * y) * vertical };
}
export function ground(u: number, v: number, y = 0): Point {
  const a = (u - u0) / (2 * lateral),
    b = (v - v0) / (2 * vertical) + y;
  return { x: a - b, z: a + b };
}
export function local(p: Pose, x: number, z: number): Point {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return { x: p.x + x * c + z * s, z: p.z + z * c - x * s };
}
export function toLocal(p: Pose, at: Point): Point {
  const dx = at.x - p.x,
    dz = at.z - p.z,
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return { x: dx * c - dz * s, z: dz * c + dx * s };
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
export function noise(seed: number) {
  let t = seed | 0;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let a = Math.imul(t ^ (t >>> 15), 1 | t);
    a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}
export type Kind =
  | "library"
  | "rear"
  | "court"
  | "teaching"
  | "entry"
  | "dorm"
  | "tower"
  | "academic"
  | "research"
  | "hall"
  | "market"
  | "dining"
  | "pool"
  | "stadium"
  | "gym"
  | "arts"
  | "hotel"
  | "nursery"
  | "faculty"
  | "kiosk"
  | "utility";
export type Wing = Pose & {
  id: string;
  name: string;
  kind: Kind;
  w: number;
  d: number;
  h: number;
  rise: number;
  levels: number;
};
export const wings: Wing[] = [];
export function wing(
  id: string,
  name: string,
  kind: Kind,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rise: number,
  levels: number,
  yaw = 0,
) {
  const part = { id, name, kind, x, z, w, d, h, rise, levels, yaw };
  wings.push(part);
  return part;
}
// A surveyed ridge is above its footprint. Undo the vertical part of the
// axonometric projection before measuring length or applying an orientation.
export function measured(
  id: string,
  name: string,
  kind: Kind,
  u1: number,
  v1: number,
  u2: number,
  v2: number,
  d: number,
  h: number,
  rise: number,
  floors: number,
) {
  const a = ground(u1, v1, h + rise),
    b = ground(u2, v2, h + rise);
  return wing(
    id,
    name,
    kind,
    (a.x + b.x) / 2,
    (a.z + b.z) / 2,
    distance(a, b),
    d,
    h,
    rise,
    floors,
    Math.atan2(a.z - b.z, b.x - a.x),
  );
}

wing("library", "图书馆", "library", 0, -9.75, 62, 19.5, 35.2, 15.5, 9);
wing("library-west", "图书馆西楼", "rear", 0, -83, 67, 19, 16.8, 11.24, 4);
for (const side of [-1, 1]) {
  const id = side === -1 ? "s" : "n";
  wing(
    "library-" + id,
    "图书馆侧翼",
    "court",
    side * 22.05,
    -46.5,
    54,
    12.4,
    15.7,
    3.0,
    4,
    -Math.PI / 2,
  );
}
const main = [
  // Two long wings linked by a tall, pierced gable at each courtyard entrance.
  [1, -165.7, -135.25, -58.8, 39.45, 15.85, 4],
  [2, -99.66, -68.7, -76.51, 22.4, 19.54, 5],
  [4, 68.25, 97.1, -78.12, 19.44, 19.54, 5],
  [5, 139.9, 167.87, -62, 34.94, 15.85, 4],
] as const;
for (const [n, x1, x2, back, front, h, floors] of main) {
  const name = "主楼群" + n + "号楼",
    id = "main-" + n;
  for (const x of [x1, x2]) {
    wing(
      id + (x === x1 ? "-a" : "-b"),
      name,
      "teaching",
      x,
      (front + back) / 2,
      front - back,
      14.7,
      h,
      3.55,
      floors,
      -Math.PI / 2,
    );
  }
  wing(
    id + "-gate",
    name,
    "entry",
    (x1 + x2) / 2,
    front - 5,
    x2 - x1 - 14.7,
    18.5,
    h + 0.25,
    5.1,
    floors,
  );
  wing(
    id + "-stair",
    name,
    "utility",
    (x1 + x2) / 2,
    back + 7.5,
    x2 - x1 - 14.7,
    8.18,
    h + 1.05,
    0,
    floors,
  );
}

export const colonnades = [
  [-127.8, -107.1, 3.1],
  [-61.3, -31.1, -8.48],
  [31.1, 60.9, -8.48],
  [104.45, 132.52, 3.1],
] as const;
export function nearArcade(p: Point) {
  return colonnades.some(([a, b, z]) => p.x > a - 31 && p.x < b + 31 && Math.abs(p.z - z) < 35);
}
export const gateZ = 149,
  monumentZ = 117.9;
export const pool = { x: -1.95, z: 87.3, w: 32.5, d: 46.4, yaw: 0 };
export const poolDeck = { x: -1.6, z: 69.1, w: 13.8, d: 10.5, yaw: 0 };
export const mobileQuery = "(pointer: coarse)";
export const rad = Math.PI / 180;

export const stairHeight = 3.06,
  steps = 18,
  tread = 0.6;
export const firstTread = 25.9;

export function stairWidth(z: number) {
  return Math.min(78, 63 + 1.4 * (z - 15));
}
districts(wing);

// The low walls leave cross passages between column pairs. Rendering and
// navigation consume the same bays, including the break at the main path.
export function arcadeBays(a: number, end: number) {
  const count = Math.floor((end - a) / 3.6);
  const pitch = (end - a) / count;
  return Array.from({ length: count }, (_, i) => {
    const x = a + (i + 0.5) * pitch;
    const center = x + 0.5 * pitch;
    const closed = i < count - 1 && i % 3 !== 2 && Math.abs(Math.abs(center) - 43) > pitch * 0.64;
    return { x, center, pitch, closed };
  });
}

// Glass stairs rise through the ordinary eave height. Share their bounds
// with flight clearance, including the projecting edge of the upper cap.
export function stairTower(p: Wing) {
  const detail: Record<string, readonly [number, number, number, number, number]> = {
    "technology-glass-2": [1, 9.6, 8.4, 30.5, 1],
    "humanities-2": [1, 7.3, 8.1, 29.3, -1],
    "biochem-tower-1": [1, 13.5, 8.6, 38, 0],
    "biochem-2": [1, 11, 9.7, 28.6, 0],
    "biochem-3": [1, 11, 9.7, 28.6, 0],
    "biochem-4": [-1, 11, 9.7, 28.6, 0],
  };
  const shape = detail[p.id];
  if (!shape) return;
  const [end, w, d, h, side] = shape;
  const center = local(p, end * (p.w - d) * 0.5, side * (p.d - w) * 0.5);
  return { ...center, w, d, h, yaw: p.yaw + (end * Math.PI) / 2 };
}
