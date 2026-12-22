import river from "../../../data/survey/river.json" with { type: "json" };
export const survey = river as unknown as {
  [K in keyof typeof river]: K extends "ids" | "factors" | "origin" ? (typeof river)[K] : Point[];
};
export type Point = [number, number];
export type Vec = [number, number, number];
export type Pose = { x: number; z: number; yaw: number; pitch: number; under?: true };
export type Lot = {
  x: number;
  z: number;
  angle: number;
  width: number;
  depth: number;
  height: number;
  id: number;
  name?: string;
};
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + t * (b - a);
export const sample = (id: number) => {
  let n = Math.imul(id ^ 0x58261, 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function transform(x: number, z: number, a: number, u: number, v: number): Point {
  return [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v];
}
export function local(x: number, z: number, at: { x: number; z: number }, angle: number): Point {
  return transform(0, 0, -angle, x - at.x, z - at.z);
}
export function closest(x: number, z: number, a: Point, b: Point) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
export function inside(x: number, z: number, polygon: Point[]) {
  let yes = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i]!,
      [c, d] = polygon[j]!;
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) yes = !yes;
  }
  return yes;
}

export const worldBounds = { minX: -1335, maxX: 619, minZ: -1460, maxZ: 339 } as const;
export const riverLevel = -6.3;
export const islandLevel = -1.8;
export function coordinate(line: Point[], z: number) {
  let last = line[0]!;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!,
      b = line[i]!;
    if (z >= Math.min(a[1], b[1]) && z <= Math.max(a[1], b[1]))
      return lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1] || 1));
    if (Math.abs(b[1] - z) < Math.abs(last[1] - z)) last = b;
  }
  return last[0];
}
export const bank = (z: number) => coordinate(survey.shore, z);
export const avenue = (z: number) => coordinate(survey.avenue, z);
export const places = [
  {
    id: "jiangge",
    name: "杜甫江阁",
    district: "湘江中路",
    x: 43.8,
    z: 9.92,
    yaw: -1.329,
    pitch: 0.257,
    description: "沿白石栏杆登上江阁露台，回望湘江。",
  },
  {
    id: "gallery",
    name: "临江长廊",
    district: "杜甫江阁",
    x: -0.79,
    z: 51.6,
    yaw: -0.055,
    pitch: 0.006,
    description: "循南廊向北，看重檐与乌瓦在江边相接。",
  },
  {
    id: "pavilion",
    name: "六角亭",
    district: "杜甫江阁",
    x: 26.73,
    z: -61.32,
    yaw: -2.458,
    pitch: 0.084,
    description: "从亭中看香樟掩映下的江阁，往西可到江边。",
  },
  {
    id: "pozi",
    name: "坡子街",
    district: "天心区",
    x: 140.5,
    z: -649.24,
    yaw: 1.723,
    pitch: 0.028,
    description: "在老街的店铺与骑楼间，沿着巷口向东走。",
  },
  {
    id: "taiping",
    name: "太平老街",
    district: "天心区",
    x: 318.6,
    z: -1146.65,
    yaw: -Math.PI + 0.035,
    pitch: 0.137,
    description: "从五一大道一侧穿过牌坊，沿石板路向南游览。",
  },
  {
    id: "bridge",
    name: "橘子洲大桥",
    district: "湘江一桥",
    // Follow the southern footway west to the entrance of the island ramp.
    x: -358.25,
    z: -1179.68,
    yaw: -1.5399,
    pitch: -0.106,
    description: "由东向西沿桥面过江，沿弯曲的匝道走下橘子洲。",
  },
  {
    id: "island",
    name: "橘子洲",
    district: "岳麓区",
    x: -637,
    z: -846.15,
    yaw: 0.49,
    pitch: 0.016,
    description: "从洲上林荫道向北看横跨湘江的拱桥。",
  },
];
export type Place = (typeof places)[number];
export const findPlace = (id: string | null) => places.find((p) => p.id === id || p.name === id);
export const poseOf = (p: Pose): Pose => ({ x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch });
export const nearest = ([x, z]: Point) =>
  places.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
export function nearLine(x: number, z: number, line: Point[], margin: number) {
  return line.some((pt, i) => i > 0 && closest(x, z, line[i - 1]!, pt) < margin);
}
export function localName(p: Pose) {
  const { x, z } = p,
    spot = nearest([x, z]);
  if (Math.hypot(x - spot.x, z - spot.z) < 17) return spot;
  if (nearLine(x, z, survey.taiping, 10)) return places[4]!;
  if (nearLine(x, z, survey.pozi, 9)) return places[3]!;
  if (p.under)
    return inside(x, z, survey.island) ? places[6]! : { name: "桥下步道", district: "湘江" };
  if (
    nearLine(x, z, survey.southLanes, 15) ||
    nearLine(x, z, survey.eastRamp, 8) ||
    nearLine(x, z, survey.islandRamp, 5)
  )
    return places[5]!;
  if (inside(x, z, survey.island)) return places[6]!;
  if (x < -1020) return { name: "湘江西岸", district: "岳麓区" };
  if (nearLine(x, z, survey.jiefang, 14)) return { name: "解放西路", district: "天心区" };
  if (z < -1123 && x > 115) return { name: "五一大道", district: "长沙市" };
  if (x < 65 && Math.abs(z) < 84) return places[0]!;
  return { name: x < avenue(z) - 13 ? "湘江风光带" : "湘江中路", district: "长沙市" };
}
