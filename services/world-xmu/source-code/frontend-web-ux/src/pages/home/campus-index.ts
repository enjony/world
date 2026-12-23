import { arcadeVisit } from "./furong-plan";
import { shopEntrance, lessonEntrance } from "./public-places";
import { stairVisit } from "./stair-starts";
import records from "../../../../../data/survey/xmu-map/places.json" with { type: "json" };
import { eastKey, eastSlope, eastWalk } from "./east-slope";
import { atDining, gardenVisit } from "./dining-tour";
import { atStation } from "./station-tour";
import { museumStops, museumVisit } from "./museum-tour";
import { teachingAliases } from "./zengcuoan-plan";
import { haibinHomes, homeEntrance, homeName } from "./haibin-lots";
import { housingScene, housingWalk } from "./haiyun-housing";
import { staffPlan } from "./east-plan";
import { lawVisit } from "./law-courts-plan";
import { yanwuVisit } from "./yanwu-plan";
import { fieldVisits } from "./field-trip";
import { sportScenes } from "./sport-scenes";
import { dockHeading, dockOrigin } from "./training-dock";
import type { Point } from "./game";
import { chenWalk, songenWalk } from "./atlas";

export type Place = Point & {
  key: string;
  name: string;
  kind: string;
  walk: number[];
  // Face an entrance when the official pin is over another part of the complex.
  look?: number[];
  pitch?: number;
  aliases?: string[];
  access?: { label: string; hint: string };
  origin?: { label: string; url: string };
  view?: string;
  order?: number;
};
// IAEC identifies these as the overseas education centre and residences.
// Keep the map's own names, IDs and coordinates intact.
const localNames: Record<string, string[]> = {
  ...Object.fromEntries(sportScenes.map((p) => [p.site, p.aliases])),
  b382415: ["科艺中心", "恩明楼"],
  b389962: ["芙蓉小吃城"],
  b390034: teachingAliases,
  p390036: ["勤业餐厅公厕"],
  p390038: ["芙蓉餐厅公厕"],
  b382452: ["南光五号楼", "国际学生公寓五号楼", "外国留学生宿舍五号楼", "留学生公寓五号楼"],
  b382454: ["南光四号楼", "国际学生公寓四号楼", "外国留学生宿舍四号楼", "留学生公寓四号楼"],
};
const haibinNames = new Map(haibinHomes.map((home) => [homeName(home[0]), home]));
// Keep the school's original pin in the survey file. For the playable
// directory use the roof and uphill approach registered against the aerial.
function playable(p: Place): Place {
  // The survey walk point is inside the closed courtyard. Use the same
  // lakeside forecourt as the numbered stop, retaining the original pin.
  if (p.key === "b377588") {
    const [x, z, yaw, pitch] = songenWalk;
    return { ...p, walk: [x, z], pitch, look: [x + Math.sin(yaw), z - Math.cos(yaw)] };
  }
  // The Haibin East perimeter runs along the north side of this block.
  // Approach its south façade from the residential lane inside the wall.
  if (p.key === "b510670") return { ...p, walk: [642, 201], look: [642, 187], pitch: -0.24 };
  if (p.key === "s389684")
    return {
      ...p,
      walk: [chenWalk.x, chenWalk.z],
      pitch: chenWalk.pitch,
      look: [chenWalk.x + Math.sin(chenWalk.yaw), chenWalk.z - Math.cos(chenWalk.yaw)],
      view: "?place=陈嘉庚铜像&angle=6",
    };
  const entry = shopEntrance(p.key) ?? lessonEntrance(p.key) ?? arcadeVisit(p.key);
  if (entry)
    return { ...p, ...entry, aliases: [...new Set([...(p.aliases ?? []), ...entry.aliases])] };
  if (p.kind === "交通") return atStation(p);
  const stair = stairVisit(p.key);
  if (stair) p = { ...p, ...stair };
  if (p.key === eastKey)
    return {
      ...p,
      walk: [eastWalk.x, eastWalk.z],
      look: [458, 280],
      aliases: eastSlope.aliases!.filter((n) => n !== p.name),
      view: "?scene=" + eastSlope.id,
    };
  const home = haibinNames.get(p.name);
  if (home) {
    const [n, x, z] = home;
    const aliases =
      n > 100
        ? ["博后公寓" + (n - 100)]
        : ["海滨小区" + n + "号楼", ...(n === 16 ? ["海滨小区", "海滨教工住宅"] : [])];
    return {
      ...p,
      x,
      z,
      walk: homeEntrance(home),
      aliases: [...(p.aliases ?? []), ...aliases],
      view: "?scene=haibin-residences",
    };
  }
  const museum = museumStops.find((m) => m.site === p.key);
  if (museum) {
    const [x, , z, u, , v] = museum.views[0];
    return {
      ...p,
      aliases: [...new Set([...(p.aliases ?? []), ...museum.aliases])],
      view: p.view ?? museumVisit(p.key),
      ...(!p.view ? { walk: [x, z], look: [u, v] } : {}),
    };
  }
  return localNames[p.key] ? { ...p, aliases: [...(p.aliases ?? []), ...localNames[p.key]!] } : p;
}

// The Furong Road entrance is separate from the recorded AED on the west side.
const sideStairs = stairVisit("science-side")!;
export const campusPlaces: Place[] = [
  ...records.map(playable).map(atDining),
  gardenVisit,
  {
    key: "science-side",
    name: "科艺中心侧梯",
    kind: "文化",
    x: sideStairs.look[0]!,
    z: sideStairs.look[1]!,
    ...sideStairs,
    aliases: ["科艺中心南梯", "芙蓉路侧梯"],
    origin: { label: "校图楼宇", url: "https://map.xmu.edu.cn/#/detail/fireBound/382415" },
    view: "?place=科学艺术中心 · 二楼侧梯",
  },
  ...fieldVisits,
  yanwuVisit,
  lawVisit,
  {
    key: "haiyun-housing",
    name: housingScene.name,
    kind: "居住",
    aliases: housingScene.aliases!,
    x: staffPlan[2]![0],
    z: staffPlan[2]![1],
    walk: housingWalk,
    origin: { label: "OSM", url: "https://www.openstreetmap.org/way/1587334090" },
    view: "?scene=" + housingScene.id,
  },
  {
    key: "climbing",
    name: "攀岩基地",
    kind: "运动",
    x: -260,
    z: -766,
    walk: [-243.5, -761.1],
    aliases: ["思源谷攀岩场", "攀岩墙", "攀岩中心", "攀岩场", "厦大攀岩基地"],
    origin: { label: "体育教学部", url: "https://tyjxb.xmu.edu.cn/info/1050/1520.htm" },
    view: "?scene=climbing",
  },
  {
    key: "watersports",
    name: "水上运动中心",
    aliases: ["水上训练基地", "情人谷水上训练基地", "水上运动基地"],
    kind: "运动",
    x: dockOrigin.x + Math.sin(dockHeading) * 8,
    z: dockOrigin.z - Math.cos(dockHeading) * 8,
    walk: [dockOrigin.x, dockOrigin.z],
    order: 4,
    view: "?place=情人谷水上训练基地",
  },
];

export function walkStart(p: Place) {
  const x = p.walk[0]!,
    z = p.walk[1]!,
    [u, v] = p.look ?? [p.x, p.z];
  return { x, z, yaw: Math.atan2(u! - x, z - v!) };
}

export function publicMap(p: Place) {
  const route = p.key.startsWith("b")
    ? "detail/fireBound"
    : p.key.startsWith("s")
      ? "detail/scenery"
      : "poi/detail/poi";
  const id = p.key.match(/^[bsp](\d+)/)?.[1];
  return id ? "https://map.xmu.edu.cn/#/" + route + "/" + id : undefined;
}
const digits = "〇一二三四五六七八九";
function normalized(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/厦门大学|厦大/g, "")
    .replace(/号楼|[、·()\s\-]/g, "")
    .replace(/(一|二)?十([一二三四五六七八九])?/g, (_, decade, unit) =>
      String((decade === "二" ? 20 : 10) + (unit ? digits.indexOf(unit) : 0)),
    )
    .replace(/[〇一二三四五六七八九]/g, (c) => String(digits.indexOf(c)))
    .replace(/0+(?=\d)/g, (m, i, v) => (i && /\d/.test(v[i - 1]) ? m : ""));
}
// Index route descriptions separately from the alternative names shown on
// place cards. Include sites with custom arrival points (e.g. 颂恩楼) too.
function artStairs(side: "西" | "南", ...extra: string[]) {
  const suffixes = [side + "梯", side + "阶", ...extra];
  for (const at of [side, side + "侧", side + "面"])
    suffixes.push(at + "楼梯", at + "的楼梯", at + "台阶");
  return suffixes.flatMap((s) => ["科艺中心" + s, "科学艺术中心" + s]);
}
function diningStairs(name: string, floors: string[]) {
  return [
    name + "楼梯",
    name + "室内楼梯",
    name + "内部楼梯",
    ...floors.flatMap((floor) => [name + floor, name + floor + "楼梯"]),
  ];
}
const stairQueries: Record<string, string[]> = {
  b382415: artStairs("西", "楼梯", "西门", "西广场大阶", "西广场楼梯"),
  "science-side": [...artStairs("南", "侧梯", "侧楼梯", "二楼侧梯", "二楼入口"), "芙蓉路南梯"],
  b389962: [...diningStairs("芙蓉餐厅", ["一楼", "二楼", "三楼"]), "芙蓉餐厅三楼连廊"],
  b382450: diningStairs("南光餐厅", ["一楼", "二楼"]),
  b382436: ["联兴楼楼梯", "联兴楼外梯"],
  b382413: ["图书馆楼梯"],
  b377588: ["颂恩楼楼梯"],
  b382489: ["勤业餐厅楼梯"],
  b380564: ["明培体育馆楼梯"],
  b380561: ["王清明游泳馆楼梯"],
  b390022: ["海韵实验楼楼梯"],
  b382472: ["自钦楼楼梯"],
};
const keys = new Map(
  campusPlaces.map((p) => [
    p,
    [p.name, ...(p.aliases ?? []), ...(stairQueries[p.key] ?? [])].map(normalized),
  ]),
);
// In the stair directory, keep both sides of the hall together. Places
// mentioning a stair in their address (including AEDs) still follow.
const stairOrder = new Map(Object.keys(stairQueries).map((key, i) => [key, i]));
export function searchPlaces(query: string, category: string) {
  const q = normalized(query);
  const list = campusPlaces.filter((p) => !category || p.kind === category);
  if (!q) return list;
  const score = (p: Place) =>
    Math.min(
      ...keys.get(p)!.map((v) => (v === q ? 0 : v.startsWith(q) ? 1 : v.includes(q) ? 2 : 3)),
    );
  const matches = list.filter((p) => score(p) < 3);
  const rank = q === "楼梯" ? (p: Place) => stairOrder.get(p.key) ?? stairOrder.size : score;
  return matches.sort((a, b) => rank(a) - rank(b));
}
