import { approach } from "./approaches";
import { origin, places, placeFor, type Place } from "../places";
import { gateZ, local, wings, type Wing, type Point, type Pose, type Kind } from "../survey";
import type { Navigation } from "../navigation";
import { Surface } from "../land";
import { clamp } from "../journey";

export type Viewpoint = Pose & { pitch: number; label: string; aim?: Point };
export type Entry = Point & {
  name: string;
  district: string;
  category: string;
  alias: string;
  note: string;
  wing?: Wing;
  place?: Place;
  owner: number;
};
const names: Record<string, string> = {
  gate: "校门 主校门 正门 gate",
  mirror: "水池 倒影池",
  library: "主楼 图书馆大楼 library",
  arcade: "长廊 步廊 走廊",
  lotus: "荷花 湖泊",
  lake: "音乐舞台 湖滨广场",
  science: "工科楼 理工楼",
  arts: "人文学科楼 文科楼",
  north: "北区操场 跑道 运动场",
  south: "南区操场 跑道 运动场",
  sports: "体育馆 球场",
  dorms: "宿舍 学生公寓",
  teachers: "教工宿舍",
  activity: "学活",
  dining: "餐厅 超市",
};
const anchor: Record<string, string> = {
  library: "library",
  lake: "music",
  science: "technology-1",
  arts: "humanities-2",
  sports: "gym-1",
  activity: "activity-3",
  dining: "south-dining-1",
};
const hall = (id: string) => wings.findIndex((w) => w.id === id) + 1;
const buildings: Partial<Record<Kind, string>> = {
  dorm: "宿舍",
  tower: "宿舍",
  faculty: "住宅",
  market: "生活",
  dining: "生活",
  hall: "生活",
  library: "教学",
  court: "教学",
  rear: "教学",
  gym: "运动",
  stadium: "运动",
  pool: "运动",
  arts: "文体",
  hotel: "生活",
  kiosk: "生活",
  utility: "配套",
};
const category: Record<string, string> = {
  gate: "校门",
  mirror: "景观",
  arcade: "景观",
  lotus: "景观",
  north: "运动",
  south: "运动",
  teachers: "住宅",
  dorms: "宿舍",
};
export const landmarks: Entry[] = places.map((place) => {
  const owner = anchor[place.id] ? hall(anchor[place.id]!) : 0;
  const wing = wings[owner - 1];
  const p = wing ?? (place.id === "gate" ? { x: 0, z: gateZ } : place);
  const extra = ["gate", "arcade", "mirror"].indexOf(place.id);
  return {
    x: p.x,
    z: p.z,
    name: place.name,
    district: place.district,
    note: place.note,
    place,
    wing,
    category: category[place.id] ?? buildings[wing!.kind] ?? "教学",
    alias: names[place.id] ?? "",
    owner: owner || (extra < 0 ? 0 : wings.length + 1 + extra),
  };
});

export const parts: Entry[] = wings.map((wing, i) => ({
  x: wing.x,
  z: wing.z,
  name: wing.name,
  wing,
  owner: i + 1,
  category: buildings[wing.kind] ?? "教学",
  district:
    wing.x > 370
      ? "北区"
      : wing.x < -330
        ? "南区"
        : wing.id === "music"
          ? "湖滨步道"
          : wing.z < -100
            ? "教学区"
            : "主楼群",
  alias: ["dorm", "tower"].includes(wing.kind)
    ? "学生公寓 宿舍"
    : wing.kind === "faculty"
      ? "教工宿舍"
      : "",
  note: "轮廓参考校方斜视地图。楼高按楼层与屋顶形制估算。",
}));
export const directory = [...landmarks, ...parts];
export function byOwner(id: number) {
  return parts[id - 1] ?? landmarks.find((p) => p.owner === id && id > 0);
}
export function byPlace(id: string | null) {
  const place = placeFor(id);
  return place ? landmarks.find((p) => p.place === place) : undefined;
}
export const topics = [
  { id: "axis", name: "主楼中轴", ids: ["gate", "mirror", "library", "arcade"] },
  { id: "lake", name: "湖畔漫步", ids: ["lotus", "lake", "activity"] },
  { id: "study", name: "院楼与书香", ids: ["library", "science", "arts"] },
  { id: "sport", name: "校园运动", ids: ["south", "sports", "north"] },
  { id: "life", name: "校园生活", ids: ["teachers", "dining", "dorms", "activity"] },
];

function open(nav: Navigation, p: Point, yaw: number, steps = 3) {
  let y = nav.land.elevation(p.x, p.z);
  for (let i = 0; i <= steps; i++) {
    const d = i * 0.65;
    const x = p.x + Math.sin(yaw) * d,
      z = p.z - Math.cos(yaw) * d;
    const ground = nav.support(x, z, y);
    if (ground === null) return false;
    y = ground;
  }
  return true;
}

// Look from a free strip facing a real exterior wall. Evaluate support for
// the first steps, too. A courtyard centre or neighbouring roof is unsafe.
export function viewpoints(entry: Entry, nav: Navigation): Viewpoint[] {
  const views: Viewpoint[] = [];
  if (entry.place)
    views.push({ ...entry.place, label: entry.place === origin ? "正门外" : "地标机位" });
  if (entry.place === origin) {
    for (const p of [
      { x: 0, z: 133, yaw: Math.PI, pitch: 0.28, label: "校门内" },
      { x: -25, z: 174, yaw: Math.PI / 4, pitch: 0.18, label: "侧看门柱" },
    ])
      if (open(nav, p, p.yaw)) views.push(p);
    return views;
  }
  const w = entry.wing;
  if (!w) return views;
  const panorama = !entry.place && approach(w);
  if (panorama && open(nav, panorama, panorama.yaw, 5)) views.push(panorama);
  const initialCount = views.length;
  const sides = [
    [0, 1],
    [0, -1],
    [-1, 0],
    [1, 0],
  ] as const;
  for (const [sx, sz] of sides) {
    if (views.length >= (views[0]?.aim ? 4 : 3)) break;
    const half = (sx ? w.w : w.d) * 0.5;
    const span = (sx ? w.d : w.w) * 0.5;
    let found = false;
    for (const d of [20, 14, 10, 7, 5, 26, 32]) {
      for (const off of [0, 0.48, -0.48, 0.8, -0.8]) {
        const p = local(
          w,
          sx * (half + d) + Math.abs(sz) * off * span,
          sz * (half + d) + Math.abs(sx) * off * span,
        );
        const yaw = Math.atan2(w.x - p.x, p.z - w.z);
        if (nav.land.at(p.x, p.z) === Surface.Asphalt || !open(nav, p, yaw)) continue;
        // Reject another block standing between the eye and this facade.
        if (!open(nav, p, yaw, Math.floor((d - 3) / 0.65))) continue;
        if (views.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 5)) continue;
        views.push({
          ...p,
          yaw,
          pitch: clamp(Math.atan2(w.h * 0.39 - 1.68, d), 0.055, 0.72),
          label: "楼前机位 " + (views.length - initialCount + 1),
        });
        found = true;
        break;
      }
      if (found) break;
    }
  }
  return views;
}

export function groundSpot(at: Point): Entry {
  return {
    ...at,
    name: "地图选点",
    district: "自选落点",
    category: "路面",
    alias: "",
    owner: 0,
    note: "从附近可步行的位置出发。",
  };
}
