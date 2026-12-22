import canal from "../../../data/survey/canal.json" with { type: "json" };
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
export type Bridge = {
  id: number;
  name: string;
  x: number;
  z: number;
  axis: number;
  length: number;
  rise: number;
  width: number;
  roof: boolean;
};
export const profile = canal.profile as [number, number, number, number][];
export const dongbei = canal.dongbei as Point[];
export const entryWay: Point[] = [
  [-357, -1153],
  [-358, -1169],
  [-360.4, -1183.9],
];
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + t * (b - a);
export const sample = (id: number) => {
  let n = Math.imul(id ^ 0x58261, 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function bank(z: number) {
  let lo = 0,
    hi = profile.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (profile[m]![0] > z) hi = m;
    else lo = m;
  }
  const [u, a, b, c] = profile[lo]!,
    [v, d, e, f] = profile[hi]!,
    t = clamp((z - u) / (v - u), 0, 1);
  const west = lerp(a, d, t),
    east = lerp(b, e, t);
  return { west, east, road: lerp(c, f, t), center: (west + east) / 2 };
}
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

function crossing(
  id: keyof typeof canal.controls,
  name: string,
  rise: number,
  width: number,
): Bridge {
  const [a, b] = canal.controls[id] as [Point, Point];
  const z = (a[1] + b[1]) / 2,
    axis = Math.atan((b[1] - a[1]) / (b[0] - a[0]));
  const { center, west, east } = bank(z),
    roof = id === "485084818";
  return {
    id: +id,
    name,
    z,
    x: roof ? (a[0] + b[0]) / 2 : center,
    axis,
    length: roof
      ? Math.hypot(b[1] - a[1], b[0] - a[0]) + 1.5
      : (east - west) / Math.cos(axis) + (id === "798639454" ? 4.02 : 4.2),
    rise,
    width,
    roof,
  };
}
export const bridges = [
  crossing("838938432", "众安桥", 1.44, 3.2),
  crossing("838900337", "青石桥", 0.9, 2.75),
  crossing("798639454", "大儒巷", 0.85, 3.1),
  crossing("801547014", "钮家巷", 1.06, 3),
  crossing("838940841", "通利桥", 1.04, 2.8),
  crossing("485084818", "小飞虹", 0.38, 2.22),
];
export function deck(b: Bridge, u: number) {
  return b.rise * Math.max(0, 1 - ((2 * u) / b.length) ** 2);
}
export const tea: Lot = {
  id: 1267920593,
  name: "伏羲琴茶馆",
  x: -33.6,
  z: -76.15,
  angle: Math.atan2(-10.6, -2),
  width: 10.76,
  depth: 4.16,
  height: 5.7,
};
export const pagoda = { x: -1389.6, z: -1058.1, height: 76 };
// Gate axis from opposing outer edges of OSM 1498433165. Positive local Z
// faces Dongbei Street. The stop is on the opposite side of the street.
export const museumGate = { x: -601.25, z: -1095.625, angle: -0.25754344689460407 };
export const places = [
  {
    id: "canal",
    name: "平江路",
    district: "平江历史街区",
    x: bank(-206).east + 0.63,
    z: -206,
    yaw: -0.188,
    pitch: -0.018,
    description: "沿平江河向北漫步，穿过垂柳与临水茶铺。",
  },
  {
    id: "bridge",
    name: "众安桥",
    district: "平江历史街区",
    x: bridges[0]!.x,
    z: bridges[0]!.z,
    yaw: bridges[0]!.axis - Math.PI / 2,
    pitch: -0.17,
    description: "沿桥面走到西岸，向左看河埠与临水茶楼。",
  },
  {
    id: "tea",
    name: "伏羲琴茶馆",
    district: "青石桥畔",
    x: bank(-73.6).road + 1.65,
    z: -73.6,
    yaw: -0.97,
    pitch: 0.039,
    description: "穿过青石桥旁的小径，近看木格屏风与茶席。",
  },
  {
    id: "lane",
    name: "大儒巷",
    district: "平江历史街区",
    x: bank(9.6).road,
    z: 9.6,
    // Approach from the road, just south of the bridge centreline.
    yaw: -1.65,
    pitch: -0.025,
    description: "巷口的小桥连接平江路和西岸人家。",
  },
  {
    id: "garden",
    name: "小飞虹",
    district: "拙政园",
    x: -545.3,
    z: -1230.75,
    yaw: 0.864,
    pitch: -0.02,
    description: "朱栏随廊桥跨水，穿廊往东北可到远香堂。",
  },
  {
    id: "hall",
    name: "远香堂",
    district: "拙政园",
    x: -519.4,
    z: -1249.7,
    yaw: -0.13,
    pitch: -0.078,
    description: "在敞厅眺望荷池，隔水可见岛上的亭子。",
  },
  {
    id: "lotus",
    name: "荷风四面亭",
    district: "拙政园",
    x: -554.7,
    z: -1269.9,
    yaw: 1.31,
    pitch: -0.106,
    description: "站在六角攒尖亭中，转身看曲桥和水榭。",
  },
  {
    id: "museum",
    name: "苏州博物馆",
    district: "东北街",
    x: -596.83,
    z: -1078.85,
    yaw: museumGate.angle,
    pitch: 0.126,
    description: "穿过双层门廊，沿前院石径走到中央大厅的玻璃雨棚下。",
  },
];
export type Place = (typeof places)[number];
export const findPlace = (id: string | null) => places.find((p) => p.id === id || p.name === id);
export function nearest(p: Point) {
  return places.reduce((a, b) =>
    Math.hypot(p[0] - a.x, p[1] - a.z) < Math.hypot(p[0] - b.x, p[1] - b.z) ? a : b,
  );
}
export const poseOf = (p: Place): Pose => ({ x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch });
export function planStreet() {
  const houses: Lot[] = [];
  for (const side of [-1, 1]) {
    let i = 0;
    for (let start = -1148; start < 352; ) {
      const id = ++i + (side === 1 ? 1000 : 2000),
        w = 7 + sample(id) * 6;
      const z = start + w / 2;
      start += w + 0.4 + sample(id + 51) * 0.66;
      if (
        bridges.some((b) => !b.roof && Math.abs(b.z - z) < w / 2 + 3.6) ||
        (Math.abs(z + 76) < w / 2 + 6 && side === 1) ||
        Math.abs(z + 488) < w / 2 + 3
      )
        continue;
      const front = (d: number) => {
        const b = bank(d);
        return side === 1
          ? b.road + 3.23 + sample(id + 21) * 0.76
          : b.west - 1.18 - sample(id + 21) * 1.1;
      };
      const gradient = clamp((front(z + w / 2) - front(z - w / 2)) / w, -0.32, 0.4);
      const angle = Math.atan2(side, gradient * side),
        depth = 6.3 + 3 * sample(id + 74);
      const [x, cz] = transform(front(z), z, angle, 0, -depth / 2);
      houses.push({
        id,
        x,
        z: cz,
        angle,
        width: w * Math.hypot(1, gradient),
        depth,
        height: (sample(id + 18) < 0.22 ? 3.3 : 5.85) + sample(id + 54) * 0.8,
      });
    }
  }
  // A two-storey riverside terrace beside the western landing. Its
  // frontage follows the abrupt turn of the west bank here.
  houses.push({
    id: 2087,
    x: -82.33,
    z: -232.17,
    angle: -1.386,
    width: 7.3,
    depth: 7.96,
    height: 6.72,
  });
  return houses;
}
export const houses = planStreet();

export const worldBounds = { minX: -681, maxX: 150, minZ: -1386, maxZ: 339 } as const;
export function localName(p: Pose) {
  const landmark = nearest([p.x, p.z]);
  if (Math.hypot(p.x - landmark.x, p.z - landmark.z) < 18) return landmark;
  if (p.x < -560 && p.z > -1130) {
    const [u, v] = local(p.x, p.z, museumGate, museumGate.angle);
    if (Math.abs(u) < 16 && v > -28.65 && v < 5) return { name: "苏州博物馆", district: "东北街" };
  }
  const near = (a: Point, b: Point, width = 7) => closest(p.x, p.z, a, b) < width;
  if (dongbei.some((point, i) => i > 0 && near(dongbei[i - 1]!, point, 11)))
    return { name: "东北街", district: "姑苏区" };
  if (p.x < -315 && p.z < -1150) {
    if (entryWay.some((point, i) => i > 0 && near(entryWay[i - 1]!, point)))
      return { name: "入园小径", district: "拙政园" };
    return { name: "拙政园", district: "姑苏区" };
  }
  for (const b of bridges)
    if (Math.hypot(b.x - p.x, b.z - p.z) < 9) return { name: b.name, district: "平江历史街区" };
  return places[0]!;
}
