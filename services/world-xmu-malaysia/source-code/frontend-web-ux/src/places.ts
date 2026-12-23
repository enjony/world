import stops from "../../../data/sepang/directory.json" with { type: "json" };
import { Vector3, type PerspectiveCamera } from "three";
import { redTower, hillView } from "./hill";
import inventory from "../../../data/survey/places.json" with { type: "json" };
import {
  blocks,
  library,
  DEG,
  local,
  offset,
  pose,
  statue,
  start,
  distance,
  d6Entrance,
  d6Apron,
  inverse,
  type Point,
  type Pose,
} from "./survey";
import {
  towers,
  hostels,
  hostelArms,
  ly3,
  d6,
  exchange,
  concert,
  activity,
  track,
  stand,
  courts,
  promenade,
} from "./districts";
import { bridge, bridgeLength, bridgeWidth, island, support } from "./landform";

export type Viewpoint = Pose & { pitch: number };
type Destination = {
  category?: string;
  host?: string;
  code: string;
  name: string;
  en: string;
  id: number;
  target: Point;
  marker: Point;
  height: number;
  spawn: Viewpoint;
  aliases: string[];
};
export type Place = Readonly<Destination>;
export const places: Place[] = [];
export const bearing = (p: Point, q: Point) => Math.atan2(p.x - q.x, p.z - q.z);
export const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function add(
  code: string,
  where: Point,
  target: Point,
  height: number,
  pitch: number,
  aliases: string[] = [],
  extra?: { name: string; en: string },
) {
  const info = inventory.find((item) => item.code === code);
  if (!info && !extra) throw new Error("Missing official place " + code);
  const spawn = { ...where, yaw: bearing(where, target), pitch };
  places.push({
    ...(info ?? { ...extra!, id: 0 }),
    code,
    target,
    marker: code === "gate" || code === "bridge" || code === "field" ? spawn : target,
    height,
    spawn,
    aliases,
  });
}

add("gate", start, pose(1, 0), 7, 0.109, ["正门", "门口", "main gate", "校门"], {
  name: "校门广场",
  en: "Main Entrance",
});
add("statue", pose(0, 102.65), statue, 2, 0.093, ["铜像", "陈嘉庚先生"], {
  name: "陈嘉庚像",
  en: "Tan Kah Kee Statue",
});
add("A3", pose(0, 41), library, 40, 0.36, [
  "图书馆",
  "主楼",
  "library",
  "行政楼",
  "门厅",
  "侧廊",
  "百姓大楼侧廊",
  "百姓大楼门厅",
  "A3 Gallery",
  "A3 Foyer",
  "foyer",
  "gallery",
  "grand hall",
]);
add("bridge", bridge, offset(island, 0, 5), 3, 0.01, ["双湖", "湖边", "天鹅湖", "lake", "bridge"], {
  name: "双湖步桥",
  en: "Lake Bridge",
});
add("island", local(island, 0, -29), island, 9, 0.031, ["音乐岛", "音乐广场", "musical island"]);
add("LY3", local(ly3, 0, 56.18), ly3, 19, 0.196, ["凌云食堂", "ly餐厅"]);
add("D6", local(d6Entrance, 0, 46.5), d6, 15, 0.202, ["芙蓉食堂", "d餐厅"]);
add("field", track, stand, 7, 0.045, ["操场", "跑道", "足球场", "track", "stadium"]);
// Eye-level stops are measured from the local courtyard axis. Frame the
// whole roof when space permits and use a clear oblique if a tree or another
// wing occupies the centreline.
function view(base: Pose, degrees: number, metres: number) {
  const angle = degrees * DEG;
  return local(base, metres * Math.sin(angle), metres * Math.cos(angle));
}
add("activity", local(activity, 6.62, 64), activity, 16, 0.174, ["体育馆", "游泳池", "gym"]);
add("courts", local(courts[0]!, 0, 4.95), courts[0]!, 2, 0.053, ["网球场", "basketball"], {
  name: "篮球场",
  en: "Outdoor Courts",
});
add("B", view(exchange[3]!.base, 10, 32), exchange[3]!.base, 20, 0.27, ["交流中心", "B1"]);
add("tower", hillView, redTower, 36, 0.413, ["山林", "红塔", "林间小径"], {
  name: "林间红塔",
  en: "Red Tower Trail",
});
add("concert", view(concert, 10, 38), concert, 17, 0.182, ["音乐厅", "礼堂"]);
const perspectives: Record<string, [number, number, number]> = {
  A1: [0, 72, 0.278],
  A2: [10, 52, 0.343],
  A4: [30, 52, 0.337],
  A5: [0, 62, 0.318],
  // Stand clear of the neighbouring overhang and face the signed porch.
  LY1: [72, 55, 0.47],
  LY2: [20, 55, 0.51],
  LY4: [-130, 50, 0.535],
  LY5: [40, 55, 0.52],
  LY6: [-40, 55, 0.526],
  LY7: [50, 65, 0.472],
  LY8: [50, 55, 0.528],
  LY9: [-140, 55, 0.532],
  // The activity centre's rear canopy blocks the ascent further back.
  D1: [-44, 45, 0.342],
  D2: [40, 48, 0.322],
  D3: [130, 38, 0.381],
  D4: [130, 48, 0.32],
  D5: [150, 43, 0.35],
};
function courtyard(id: string, base: Pose, h: number, aliases: string[]) {
  const [degrees, metres, pitch] = perspectives[id]!;
  add(id, view(base, degrees, metres), base, h, pitch, aliases);
}
for (const { id, base } of blocks) courtyard(id, base, 24, ["教学楼"]);
for (const { id, base } of towers)
  courtyard(id, base, 47, ["凌云宿舍", "宿舍", id.slice(2) + "号楼"]);
for (const { id, base } of hostels) courtyard(id, base, 21, ["芙蓉宿舍", "宿舍"]);
// Keep the campus register stable for official IDs, routes and postcards.
// The outer register contains the two block depths, the ten structures,
// and entrances to named venues (sometimes on the same building).
type Stop = [
  string,
  string,
  string,
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  string[],
  number?,
];
export const surroundings: Place[] = (stops as Stop[]).map(
  ([code, name, en, category, host, x, z, u, v, height, pitch, alias, streetBearing]) => {
    const target = { x: u, z: v };
    const spawn = { x, z, yaw: streetBearing ?? bearing({ x, z }, target), pitch };
    return {
      code,
      name,
      en,
      category,
      host,
      spawn,
      target,
      marker: target,
      height,
      aliases: [...alias, category, "校外", "周边"],
      id: 0,
    };
  },
);
export const destinations = [...places, ...surroundings];

export const groups = { campus: "校园", blocks: "街区", buildings: "建筑", life: "生活" } as const;
export type Area = keyof typeof groups;
export function areaOf(place?: Place): Area {
  return !place?.category
    ? "campus"
    : place.category === "建筑"
      ? "buildings"
      : place.category === "街区"
        ? "blocks"
        : "life";
}
export function readArea(name: string | null): Area | undefined {
  return name && Object.hasOwn(groups, name) ? (name as Area) : undefined;
}
function norm(s: string) {
  return s
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s·’'\-]/g, "");
}
const lookup = new Map<string, Place>();
const labels = new Map<Place, string[]>();
for (const p of destinations) {
  const names = [p.code, p.name, p.en, ...p.aliases];
  if (p.id) names.push(String(p.id));
  if (/^(D|LY)\d$/.test(p.code)) names.push(p.name + "号楼", p.name + "舍");
  labels.set(p, names.map(norm));
  for (const name of names) if (!lookup.has(norm(name))) lookup.set(norm(name), p);
}
for (const p of destinations) {
  lookup.set(norm(p.code), p);
  lookup.set(norm(p.name), p);
}
export function findPlace(key: string | null) {
  return key ? lookup.get(norm(key)) : undefined;
}
export function search(text: string) {
  const q = norm(text);
  if (!q) return places;
  // Enter travels to the first row. A full building code such as B must
  // take priority over a substring in an unrelated English name.
  const exact = lookup.get(q);
  const rest = destinations.filter(
    (p) => p !== exact && labels.get(p)!.some((word) => word.includes(q)),
  );
  return exact ? [exact, ...rest] : rest;
}
// An entrance at one end of a long building can be closer to a different
// building's camera stop than to its own centre. Measure horizontal distance
// to the occupied wings, keeping photo positions as precise landmarks.
export const frontages: { place: Place; base: Pose; halfWidth: number; halfDepth: number }[] = [];
function area(code: string, base: Pose, width: number, depth: number) {
  frontages.push({ place: findPlace(code)!, base, halfWidth: width * 0.5, halfDepth: depth * 0.5 });
}
area("activity", activity, 97.6, 41.17);
area("concert", concert, 43, 29);
area("A3", library, 67, 63);
area("LY3", offset(ly3, 0, 3.35), 43.2, 62.8);
area("bridge", bridge, bridgeLength, bridgeWidth);
area("field", track, 95, 62);
area("field", stand, 71, 13);
for (const p of courts) area("courts", p, p.width, p.depth);
for (const p of exchange) area("B", p.base, p.width, 16.91);
for (const p of blocks) area(p.id, p.base, p.width, p.d);
for (const p of towers) {
  area(p.id, p.base, p.width, p.length * 2);
  area(p.id, p.base, p.length * 2, p.width);
}
for (const p of hostels)
  for (const arm of hostelArms(p.base)) {
    area(p.id, offset(p.base, arm.x, arm.z), arm.w, arm.d);
  }
const furong = findPlace("D6")!,
  centre = findPlace("B")!;
export function nearby(q: Point) {
  let nearest = places[0]!,
    best = Infinity;
  function consider(p: Place, d: number) {
    if (d < best) {
      nearest = p;
      best = d;
    }
  }
  for (const p of destinations) {
    const r = distance(q, p.spawn);
    if (r < 2) return p;
    consider(p, Math.min(r, distance(q, p.marker)));
  }
  for (const { place, base, halfWidth, halfDepth } of frontages) {
    const { x, z } = inverse(base, q);
    consider(
      place,
      Math.hypot(Math.max(0, Math.abs(x) - halfWidth), Math.max(0, Math.abs(z) - halfDepth)),
    );
  }
  const { x, z } = inverse(d6, q);
  consider(furong, Math.max(0, Math.hypot(x, z) - d6Apron.radius));
  for (const p of promenade) consider(centre, distance(p, q));
  return nearest;
}
export const route = ["statue", "A3", "bridge", "island", "LY3", "D6", "field"].map(
  (id) => findPlace(id)!,
);
const focus = new Vector3();
export function composition(p: Place, at: Viewpoint, camera?: PerspectiveCamera) {
  const reach = p.code === "statue" ? 7 : p.code === "bridge" ? 18 : p.code === "field" ? 25 : 14;
  const remaining = Math.max(0, distance(at, p.spawn) - reach);
  const look = angleDelta(bearing(at, p.target), at.yaw);
  // The statue's map pin is on the plinth. Aim at the bronze above it.
  const y = support(p.target.x, p.target.z) + (p.code === "statue" ? 5 : p.height * 0.69);
  const eye = camera?.position.y ?? support(at.x, at.z) + 1.69;
  const vertical = Math.atan2(y - eye, distance(at, p.target)) - at.pitch;
  let turn = Math.abs(look) >= 0.52,
    tilt = Math.abs(vertical) >= 0.52;
  // Narrow portrait cameras can crop a landmark well inside the usual
  // turning tolerance. Keep its focal point 5% inside the actual photo.
  if (camera && !remaining && !turn) {
    focus.set(p.target.x, y, p.target.z).project(camera);
    turn = Math.abs(focus.x) > 0.9;
    tilt = tilt || Math.abs(focus.y) > 0.9 || Math.abs(focus.z) > 1;
  }
  return { remaining, look, vertical, turn, ready: !remaining && !turn && !tilt };
}
