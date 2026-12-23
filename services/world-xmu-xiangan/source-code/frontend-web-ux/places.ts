import sites from "./sites.json";

export type Point = { x: number; z: number };
export type Place = Point & {
  key: string;
  name: string;
  category: string;
  kind?: string;
  w: number;
  d: number;
  angle?: number;
  landing?: Point;
  framing?: { yaw: number; pitch: number };
  aliases?: string;
};
export const spawn = { x: -50, z: 350, yaw: 0, mode: "walk" as const };
export const saveKey = "xmu-xiangan:route:v1";
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);
export const inside = (x: number, z: number) => x > -1230 && x < 805 && z > -1280 && z < 510;
export const modes = { walk: "步行", bike: "骑行", car: "驾驶", fly: "飞行" };
export type Mode = keyof typeof modes;
export type Pose = Point & { yaw: number; mode: Mode; height?: number; pitch?: number };
export function getSaved(): Pose | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(saveKey) ?? "null");
    if (
      s &&
      [s.x, s.z, s.yaw].every(Number.isFinite) &&
      inside(s.x, s.z) &&
      typeof s.mode === "string" &&
      Object.hasOwn(modes, s.mode)
    ) {
      const pose: Pose = { x: s.x, z: s.z, yaw: s.yaw, mode: s.mode };
      if (s.mode === "fly" && Number.isFinite(s.height))
        pose.height = Math.max(8, Math.min(220, s.height));
      if (Number.isFinite(s.pitch)) pose.pitch = Math.max(-1.42, Math.min(1.22, s.pitch));
      return pose;
    }
  } catch {}
}

export function route(url: URL) {
  const query = url.searchParams;
  const mode = query.get("mode")?.toLowerCase();
  const map = url.pathname === "/campus" || /^\/sky[-_]view\/?$/.test(url.pathname);
  const color =
    mode === "sandbox" ||
    mode === "sandsandbox" ||
    (url.pathname === "/campus" && mode !== "whitebox");
  return {
    map,
    color,
    view: query.get("view"),
    place: query.get("place") ?? query.get("site") ?? query.get("building"),
  };
}
export const options: Place[] = [...sites]
  .sort((a, b) => a.name.localeCompare(b.name, "zh-CN", { numeric: true }) || a.z - b.z)
  .map((site, i, all) => {
    const suffix =
      all[i - 1]?.id === site.id ? "（南）" : all[i + 1]?.id === site.id ? "（北）" : "";
    const name = (site.id === 383144 ? "爱秋体育馆（综合体育馆）" : site.name) + suffix;
    const category =
      site.kind === "hall"
        ? "宿舍"
        : /餐厅|车库|活动中心|俱乐部|幼儿园|广场/.test(name)
          ? "生活"
          : /场$|游泳|体育馆|球场|园$/.test(name)
            ? "运动与休闲"
            : "教学科研";
    return { ...site, name, key: String(site.id) + (suffix === "（南）" ? "s" : ""), category };
  });
function site(name: string, x: number, z: number, aliases = "", framing?: Place["framing"]): Place {
  const p = options.find((o) => o.name.startsWith(name))!;
  p.landing = { x, z };
  p.framing = framing;
  p.aliases = aliases;
  return p;
}
function special(
  key: string,
  name: string,
  x: number,
  z: number,
  w: number,
  d: number,
  aliases: string,
): Place {
  return { key, name, x, z, w, d, aliases, landing: { x, z }, category: "校门与风景" };
}
// Explicit approaches lie on the campus mesh, not on a building centroid.
export const landmarks: Place[] = [
  special("gate", "南门", -50, 310, 62, 14, "south gate 正门"),
  special("steps", "南门台阶", -67, 187, 34, 25, "axis 中轴"),
  site("德旺图书馆", -67 + 16 * Math.tan(0.075), 155, "library dewang", { yaw: -0.075, pitch: 0 }),
  special("shore", "湖岸", -25, -4, 22, 20, "lake lakeside"),
  special("bridge", "湖心桥", 50, -95, 16, 65, "bridge"),
  site("航空航天学院", -142, -198, "aerospace", { yaw: 0.54, pitch: 0.28 }),
  site("学生广场", 147, -188, "plaza"),
  site("林积灿楼", 356, -231, "activity"),
  site("一期运动场", 617, -292, "stadium", { yaw: 1.81, pitch: 0.02 }),
  special("east", "东门", 715, -158, 38, 35, "east gate"),
  site("金泉楼", 330, 6, "jinquan"),
  site("希平楼", 537, 168, "xiping"),
  site("爱秋体育馆", -141, -488, "gym"),
  site("二期运动场", -890, -349, "track", { yaw: -0.6, pitch: 0 }),
  site("国际学术交流中心", -637, 435, "conference", { yaw: 0, pitch: 0.17 }),
];
export const places = [...landmarks, ...options.filter((s) => !landmarks.includes(s))];
export function findPlace(raw: string | null) {
  if (!raw) return;
  const term = raw.trim().toLowerCase();
  return (
    places.find((p) => p.key === term || p.name === term || p.aliases?.split(" ").includes(term)) ??
    places.find((p) => term && p.name.startsWith(term))
  );
}
export function searchPlaces(input: string, category = "") {
  const needle = input.trim().toLowerCase().replace(/\s+/g, "");
  return places.filter(
    (p) =>
      (!category || p.category === category) &&
      (p.name + " " + p.key + " " + (p.aliases ?? ""))
        .toLowerCase()
        .replace(/\s+/g, "")
        .includes(needle),
  );
}
export function nearest(at: Point, list: Place[] = landmarks) {
  let closest = list[0],
    dist = Infinity;
  for (const p of list) {
    const d = distance(p.landing ?? p, at);
    if (d < dist) {
      dist = d;
      closest = p;
    }
  }
  return { place: closest, dist };
}
export type Ground = (x: number, z: number) => number | null;
export function approach(p: Place, valid: (x: number, z: number) => boolean) {
  const a = p.angle ?? 0;
  const door = p.landing ?? {
    x: p.x + Math.sin(a) * (p.d / 2 + 8),
    z: p.z + Math.cos(a) * (p.d / 2 + 8),
  };
  const good = (u: Point) => inside(u.x, u.z) && valid(u.x, u.z);
  if (good(door)) return door;
  // Check the other faces before looking further away. Never put a visitor on a roof.
  for (const k of [1, -1, 2]) {
    const angle = a + (k * Math.PI) / 2,
      d = (Math.abs(k) === 1 ? p.w : p.d) / 2 + 7;
    const point = { x: p.x + Math.sin(angle) * d, z: p.z + Math.cos(angle) * d };
    if (good(point)) return point;
  }
  for (let r = 3; r <= 90; r += 3)
    for (let j = 0; j < 16; j++) {
      const t = (j * Math.PI) / 8,
        point = { x: door.x + Math.sin(t) * r, z: door.z + Math.cos(t) * r };
      if (good(point)) return point;
    }
}
export function formatDistance(m: number) {
  return m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
}
